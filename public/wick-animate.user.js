(function () {
  if (window.__WICK_DREAMS_LOADED__) return;
  window.__WICK_DREAMS_LOADED__ = true;

  const st = {
    hideBorders: localStorage.getItem("wa_hide_borders") === "true",
    autoRAM: localStorage.getItem("wa_auto_ram") === "true",
    scaleMode: localStorage.getItem("wa_scale_mode") || "freeform"
  };

  window._waSetScaleMode = function (val) {
    st.scaleMode = val || "freeform";
    localStorage.setItem("wa_scale_mode", st.scaleMode);
  };

  function getProject() {
    if (window.project && window.project.activeTimeline) return window.project;
    if (window.Wick && Wick.Project && Wick.Project.current) return Wick.Project.current;
    return null;
  }

  function showToast(msg) {
    let t = document.getElementById("wa-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "wa-toast";
      t.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#1e1e1e;color:#fff;border:1px solid #3b82f6;padding:6px 14px;border-radius:6px;font-size:12px;z-index:999999;pointer-events:none;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = "0"; }, 2200);
  }

  function cleanRAM(notify) {
    const p = getProject();
    if (!p) return;
    try {
      if (p.history && Array.isArray(p.history._undoStack) && p.history._undoStack.length > 25) {
        p.history._undoStack.splice(0, p.history._undoStack.length - 25);
      }
      if (p.view && p.view.render) p.view.render();
      if (notify) showToast("RAM Cleaned!");
    } catch (e) {}
  }

  function startEngine() {
    window.addEventListener("beforeunload", e => { e.preventDefault(); e.returnValue = ""; });
    setInterval(() => { const p = getProject(); if (st.autoRAM && p && !p.playing) cleanRAM(false); }, 60000);

    if (window.Wick && Wick.Frame && Wick.Frame.prototype.cut && !Wick.Frame.prototype.__waCutHooked) {
      Wick.Frame.prototype.__waCutHooked = true;
      const origCut = Wick.Frame.prototype.cut;
      Wick.Frame.prototype.cut = function () {
        const pLayer = this.parent, tl = this.parentTimeline, pos = tl && tl.playheadPosition;
        const res = origCut.apply(this, arguments);
        if (!this._waCutting && pLayer && tl && tl.layers && pos) {
          tl.layers.forEach(cl => {
            const pid = localStorage.getItem("wa_parent_" + cl.uuid) || cl.parentLayerUUID;
            if (pid && pid !== "none" && pid === pLayer.uuid) {
              cl.parentLayerUUID = pid;
              const cf = cl.activeFrame;
              if (cf && cf.length > 1 && cf.inPosition(pos)) {
                cf._waCutting = true;
                try { cf.cut(); } finally { cf._waCutting = false; }
              }
            }
          });
        }
        return res;
      };
    }

    const tick = () => {
      try {
        const proj = getProject();
        if (proj && proj.activeTimeline && proj.activeTimeline.layers) {
          const tl = proj.activeTimeline;
          const pProj = proj.view && proj.view.paper && proj.view.paper.project;

          tl.layers.forEach(l => {
            const saved = localStorage.getItem("wa_parent_" + l.uuid);
            if (saved && saved !== "none") l.parentLayerUUID = saved;
            else if (saved === "none") l.parentLayerUUID = null;
          });

          const hUndoLen = proj.history && proj.history._undoStack ? proj.history._undoStack.length : -1;
          const hRedoLen = proj.history && proj.history._redoStack ? proj.history._redoStack.length : -1;
          const stackChanged = (proj._waLastUndoLen !== undefined && (proj._waLastUndoLen !== hUndoLen || proj._waLastRedoLen !== hRedoLen));
          proj._waLastUndoLen = hUndoLen;
          proj._waLastRedoLen = hRedoLen;
          if (stackChanged) {
            proj._waHistoryLock = Date.now() + 250;
            tl.layers.forEach(l => { l._waLastT = null; });
          }

          if (st.hideBorders && pProj && pProj.layers) {
            pProj.layers.forEach(lay => (lay.children || []).forEach(it => {
              if (it && it.data && typeof it.data.wickType === "string" && it.data.wickType.startsWith("clip_border_")) it.visible = false;
            }));
          }

          const sw = proj.view && proj.view._selectionWidget;
          if (sw && !sw.__waFinishHooked && sw.finishTransformation) {
            sw.__waFinishHooked = true;
            const origFinish = sw.finishTransformation.bind(sw);
            sw.finishTransformation = function () {
              const mode = this.currentTransformation;
              const prePivot = this._truePivot ? { x: this._truePivot.x, y: this._truePivot.y } : (this._pivot ? { x: this._pivot.x, y: this._pivot.y } : null);
              const delta = this._ghost && this._ghost.data && this._ghost.data.scale
                ? { x: this._ghost.data.scale.x || 1, y: this._ghost.data.scale.y || 1 } : null;
              origFinish.apply(this, arguments);
              if (!proj.selection || proj.selection.numObjects === 0) return;

              if (mode && mode.includes("pivot") && proj.selection.numObjects === 1) {
                const o = proj.selection.getSelectedObjects()[0];
                const postPivot = this._truePivot || this._pivot || prePivot;
                if (o && postPivot) {
                  const rel = { dx: postPivot.x - (o.x || 0), dy: postPivot.y - (o.y || 0) };
                  o._waSavedPivot = rel;
                  try { localStorage.setItem("wa_pivot_" + o.uuid, JSON.stringify(rel)); } catch (e) {}
                }
              }

              if (delta && st.scaleMode === "uniform" && (mode === "scale-corner" || mode === "scale-edge")) {
                proj.selection.getSelectedObjects().forEach(o => {
                  if (!o || o.scaleX === undefined || o.scaleY === undefined) return;
                  const s = Math.max(Math.abs(o.scaleX), Math.abs(o.scaleY));
                  o.scaleX = (o.scaleX < 0 ? -1 : 1) * s;
                  o.scaleY = (o.scaleY < 0 ? -1 : 1) * s;
                });
                if (proj.view) proj.view.render();
              }

              if (delta && st.scaleMode === "skew" && mode === "scale-edge") {
                const skewX = Math.abs(delta.x - 1) > 0.005 ? Math.round((delta.x - 1) * 45) : 0;
                const skewY = Math.abs(delta.y - 1) > 0.005 ? Math.round((delta.y - 1) * 45) : 0;
                if (skewX !== 0 || skewY !== 0) {
                  proj.selection.getSelectedObjects().forEach(o => {
                    if (!o) return;
                    if (skewX !== 0 && o.scaleX !== undefined && delta.x) o.scaleX = o.scaleX / delta.x;
                    if (skewY !== 0 && o.scaleY !== undefined && delta.y) o.scaleY = o.scaleY / delta.y;
                    if (o.shear !== undefined) o.shear = (o.shear || 0) + (skewX || skewY);
                    const vItem = o.view && o.view.item;
                    if (vItem && vItem.skew) vItem.skew(skewX, skewY);
                  });
                  if (proj.view) proj.view.render();
                }
              }
            };
          }

          if ((proj._waHistoryLock && Date.now() < proj._waHistoryLock) || (sw && sw.currentTransformation)) {
            tl.layers.forEach(l => { l._waLastT = null; });
            requestAnimationFrame(tick);
            return;
          }

          if (sw && proj.selection && proj.selection.numObjects === 1 && window.paper) {
            const selObj = proj.selection.getSelectedObjects()[0];
            if (selObj) {
              if (!selObj._waSavedPivot) {
                try { const raw = localStorage.getItem("wa_pivot_" + selObj.uuid); if (raw) selObj._waSavedPivot = JSON.parse(raw); } catch (e) {}
              }
              if (selObj._waSavedPivot) {
                const px = (selObj.x || 0) + selObj._waSavedPivot.dx, py = (selObj.y || 0) + selObj._waSavedPivot.dy;
                const cur = sw._truePivot || sw._pivot;
                if (!cur || Math.abs(cur.x - px) > 0.1 || Math.abs(cur.y - py) > 0.1) {
                  const pt = new paper.Point(px, py);
                  if (sw._truePivot) sw._truePivot = pt.clone();
                  if (sw._pivot) sw._pivot = pt.clone();
                  if (sw._pivotItem && sw._pivotItem.position) sw._pivotItem.position = pt.clone();
                }
              }
            }
          }

          const syncChildren = (parentLayer) => {
            const f = parentLayer.activeFrame;
            const obj = f && ((f.clips && f.clips[0]) || (f.paths && f.paths[0]) || (f.images && f.images[0]));
            if (!obj) { parentLayer._waLastT = null; return; }
            const curr = { x: obj.x || 0, y: obj.y || 0, r: obj.rotation || 0, sx: obj.scaleX || 1, sy: obj.scaleY || 1, fUUID: f.uuid };
            const prev = parentLayer._waLastT; parentLayer._waLastT = curr;
            if (!prev || prev.fUUID !== curr.fUUID) return;
            const dx = curr.x - prev.x, dy = curr.y - prev.y, dr = curr.r - prev.r;
            const dsx = prev.sx ? curr.sx / prev.sx : 1, dsy = prev.sy ? curr.sy / prev.sy : 1;
            if (Math.abs(dx) + Math.abs(dy) + Math.abs(dr) + Math.abs(dsx - 1) + Math.abs(dsy - 1) < 0.0001) return;
            const rad = (dr * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
            let moved = false;
            tl.layers.forEach(cl => {
              if (cl.parentLayerUUID !== parentLayer.uuid || !cl.activeFrame) return;
              [].concat(cl.activeFrame.clips || [], cl.activeFrame.paths || [], cl.activeFrame.images || []).forEach(ci => {
                const rx = ((ci.x || 0) - prev.x) * dsx, ry = ((ci.y || 0) - prev.y) * dsy;
                ci.x = curr.x + (rx * cos - ry * sin);
                ci.y = curr.y + (rx * sin + ry * cos);
                if (ci.rotation !== undefined) ci.rotation = (ci.rotation || 0) + dr;
                if (ci.scaleX !== undefined) ci.scaleX = (ci.scaleX || 1) * dsx;
                if (ci.scaleY !== undefined) ci.scaleY = (ci.scaleY || 1) * dsy;
                moved = true;
              });
              syncChildren(cl);
            });
            if (moved) {
              if (proj.view) proj.view.render();
              if (proj.history && proj.history.pushState && !proj._waPushingHistory && !proj.playing) {
                proj._waPushingHistory = true;
                try { proj.history.pushState(); } catch (e) {}
                proj._waPushingHistory = false;
              }
            }
          };
          tl.layers.forEach(l => { if (!l.parentLayerUUID) syncChildren(l); });
        }
      } catch (e) {}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function startUI() {
    const syncDOM = () => {
      const proj = getProject();
      if (!proj) return;

      const insp = document.querySelector(".inspector");
      if (insp) {
        const titleEl = insp.querySelector(".inspector-title, .inspector-header");
        const titleTxt = titleEl ? titleEl.textContent.replace(/\s+/g, " ").trim() : "";
        if (titleTxt === "Inspector Clip") {
          let grp = insp.querySelector(".wa-inspector-group");
          const activeLayer = proj.activeLayer;
          const layers = (proj.activeTimeline && proj.activeTimeline.layers) || [];
          const curParent = activeLayer ? (localStorage.getItem("wa_parent_" + activeLayer.uuid) || activeLayer.parentLayerUUID || "") : "";
          const sig = (activeLayer ? activeLayer.uuid : "") + "|" + curParent + "|" + st.scaleMode + "|" + layers.map(l => l.uuid + ":" + l.name).join(",");

          if (!grp || grp._waSig !== sig) {
            if (!grp) {
              grp = document.createElement("div");
              grp.className = "wa-inspector-group";
              grp.style.cssText = "padding:8px 10px;border-bottom:1px solid #333;display:flex;flex-direction:column;gap:8px;";
              insp.insertBefore(grp, titleEl.nextElementSibling || insp.firstChild);
            }
            grp._waSig = sig;

            const opts = ['<option value="">None</option>'].concat(
              layers.filter(l => activeLayer && l.uuid !== activeLayer.uuid)
                .map(l => '<option value="' + l.uuid + '"' + (curParent === l.uuid ? " selected" : "") + '>' + (l.name || "Layer") + "</option>")
            ).join("");

            grp.innerHTML =
              '<button class="wa-save-clip-btn" style="width:100%;padding:6px;background:#22c55e;color:#fff;border:none;border-radius:4px;font-weight:600;font-size:12px;cursor:pointer;">Save to Clip Library</button>' +
              '<div style="text-align:center;">' +
                '<div style="font-size:12px;color:#ccc;margin-bottom:4px;">Layer Parent:</div>' +
                '<select class="wa-parent-sel" style="width:100%;height:26px;background:#1e1e1e;color:#fff;border:1px solid #444;border-radius:4px;padding:0 6px;font-size:12px;cursor:pointer;">' + opts + "</select>" +
              "</div>" +
              '<div class="wa-scale-mode-wrap" style="text-align:center;">' +
                '<div style="font-size:12px;color:#ccc;margin-bottom:4px;">Scale Mode:</div>' +
                '<select class="wa-scale-mode-sel" onchange="window._waSetScaleMode(this.value)" style="width:100%;height:26px;background:#1e1e1e;color:#fff;border:1px solid #444;border-radius:4px;padding:0 6px;font-size:12px;cursor:pointer;">' +
                  '<option value="freeform"' + (st.scaleMode === "freeform" ? " selected" : "") + ">Freeform</option>" +
                  '<option value="uniform"' + (st.scaleMode === "uniform" ? " selected" : "") + ">Uniform</option>" +
                  '<option value="skew"' + (st.scaleMode === "skew" ? " selected" : "") + ">Skew</option>" +
                "</select>" +
              "</div>";

            grp.querySelector(".wa-save-clip-btn").onclick = () => {
              const sel = proj.selection && proj.selection.getSelectedObjects && proj.selection.getSelectedObjects()[0];
              if (!sel || !sel.export) return showToast("Select a Clip first!");
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob([JSON.stringify(sel.export())], { type: "application/json" }));
              a.download = (sel.identifier || sel.name || "Clip") + ".wickobj";
              a.click();
              showToast("Saved " + a.download);
            };

            const pSel = grp.querySelector(".wa-parent-sel");
            if (pSel && activeLayer) {
              pSel.onchange = e => {
                const val = e.target.value || "";
                activeLayer.parentLayerUUID = val || null;
                localStorage.setItem("wa_parent_" + activeLayer.uuid, val || "none");
                grp._waSig = "";
              };
            }
          }
        } else {
          const oldGrp = insp.querySelector(".wa-inspector-group");
          if (oldGrp) oldGrp.remove();
        }
      }

      const modal = document.querySelector(".settings-modal, .wick-modal");
      if (modal && modal.textContent.includes("Onion Skinning") && !modal.querySelector("#wa-settings-extra")) {
        const box = document.createElement("div");
        box.id = "wa-settings-extra";
        box.style.cssText = "margin-top:14px;display:flex;flex-direction:column;gap:10px;";
        box.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#ccc;"><span>Hide Clip Blue Borders</span><input type="checkbox" id="wa-borders-chk" ' + (st.hideBorders ? "checked" : "") + ' style="width:16px;height:16px;accent-color:#1e90ff;cursor:pointer;"/></div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#ccc;"><span>Auto-Clean RAM (60s)</span><input type="checkbox" id="wa-ram-chk" ' + (st.autoRAM ? "checked" : "") + ' style="width:16px;height:16px;accent-color:#1e90ff;cursor:pointer;"/></div>' +
          '<button id="wa-clean-ram-btn" style="padding:6px;background:#3b82f6;color:#fff;border:none;border-radius:4px;font-size:12px;font-weight:600;cursor:pointer;">Clean RAM Now</button>';
        (modal.querySelector(".settings-modal-body, .modal-body") || modal).appendChild(box);
        box.querySelector("#wa-borders-chk").onchange = e => { st.hideBorders = !!e.target.checked; localStorage.setItem("wa_hide_borders", st.hideBorders ? "true" : "false"); const p = getProject(); if (p && p.view) p.view.render(); };
        box.querySelector("#wa-ram-chk").onchange = e => { st.autoRAM = !!e.target.checked; localStorage.setItem("wa_auto_ram", st.autoRAM ? "true" : "false"); };
        box.querySelector("#wa-clean-ram-btn").onclick = () => cleanRAM(true);
      }
    };

    new MutationObserver(syncDOM).observe(document.body, { childList: true, subtree: true });
    setInterval(syncDOM, 300);
  }

  const boot = setInterval(() => {
    if (window.Wick && getProject()) {
      clearInterval(boot);
      startEngine();
      startUI();
    }
  }, 250);
})();
