(function (clipSelf) {
  "use strict";
  if (clipSelf && clipSelf.project) {
    window.project = clipSelf.project;
    clipSelf.x = -99999; clipSelf.y = -99999; clipSelf.opacity = 0;
  }
  if (window.__waCleanAddon || (document.title && document.title.includes("Wick Dreams"))) return;
  window.__waCleanAddon = true;

  const st = {
    scaleMode: localStorage.getItem("wa_scale_mode") || "freeform", hideBorders: localStorage.getItem("wa_hide_borders") === "true",
    filterClips: false,
    layout: "Desktop",
    pickerOpen: false,
    desktopTab: "properties"
  };

  function getProject() {
    if (window.project && window.project.activeTimeline) return window.project;
    if (window.Wick && Wick.ObjectCache && Wick.ObjectCache.getAllObjects) {
      const allP = Wick.ObjectCache.getAllObjects().filter(o => o && o.classname === "Project"); const p = allP[allP.length - 1];
      if (p) { window.project = p; return p; }
    }
    return null;
  }

  function showToast(msg) {
    let t = document.getElementById("wa-toast");
    if (!t) {
      t = document.createElement("div"); t.id = "wa-toast";
      t.style.cssText = "position:fixed;top:46px;right:12px;z-index:99999;background:#323232;color:#FFFFFF;padding:12px 36px 14px 14px;border-radius:4px;font-family:'Nunito Sans',sans-serif;font-size:18px;font-weight:400;line-height:1.4;box-shadow:0 3px 12px rgba(0,0,0,0.55);transition:opacity 0.2s;width:320px;min-height:68px;box-sizing:border-box;display:flex;align-items:center;";
      const x = document.createElement("span"); x.textContent = "×";
      x.style.cssText = "position:absolute;top:8px;right:10px;color:#999999;font-size:18px;line-height:1;cursor:pointer;font-weight:700;";
      x.onclick = () => { t.style.opacity = "0"; t.style.pointerEvents = "none"; };
      const txt = document.createElement("div"); txt.id = "wa-toast-txt";
      t.appendChild(x); t.appendChild(txt); document.body.appendChild(t);
    }
    t.querySelector("#wa-toast-txt").textContent = msg;
    t.style.opacity = "1"; t.style.pointerEvents = "auto";
    clearTimeout(t._tid); t._tid = setTimeout(() => { t.style.opacity = "0"; t.style.pointerEvents = "none"; }, 3000);
  }

  function getClipFrameSVGs(clip) {
    if (!clip || !clip.timeline || !clip.timeline.layers) return [];
    const layers = clip.timeline.layers.filter(l => !l.hidden).reverse();
    const marks = [];
    layers.forEach(l => (l.frames || []).forEach(f => { marks[f.start] = true; marks[f.end + 1] = true; }));
    marks.pop();
    const ns = ["http:/", "/www.w3.org", "/2000/svg"].join(""), out = [];
    marks.forEach((ok, idx) => {
      if (!ok) return;
      let svg = "", bounds = null, name = idx;
      layers.forEach(l => {
        const f = l.getFrameAtPlayheadPosition(idx);
        if (f && f.contentful && f.view && f.view.objectsLayer) {
          const lay = f.view.objectsLayer;
          svg += lay.exportSVG({ asString: true });
          if (lay.strokeBounds && lay.strokeBounds.width > 0) bounds = bounds ? bounds.unite(lay.strokeBounds) : lay.strokeBounds.clone();
          if (f.identifier) name = f.identifier;
        }
      });
      const pad = 4, vb = bounds ? (bounds.x - pad) + " " + (bounds.y - pad) + " " + (bounds.width + pad * 2) + " " + (bounds.height + pad * 2) : "-50 -50 100 100";
      const raw = "<svg version=\"1.1\" xmlns=\"" + ns + "\" viewBox=\"" + vb + "\">" + svg + "</svg>";
      out.push({ image: "data:image/svg+xml;base64," + window.btoa(unescape(encodeURIComponent(raw))), name, index: idx });
    });
    return out;
  }

  
  window._waSetOutsideStyle = function(val) {
    st.outsideClipStyle = val;
    localStorage.setItem("wa_outside_clip_style", val);
    const p = getProject(); if (p && p.view) p.view.render();
  };
  window._waSetOutsideOpacity = function(val) {
    const num = Math.max(0, Math.min(1, parseFloat(val) || 0));
    st.outsideClipOpacity = num;
    localStorage.setItem("wa_outside_clip_opacity", String(num));
    document.querySelectorAll("#wa-outside-op-range, #wa-outside-op-num").forEach(el => { el.value = num; });
    const p = getProject(); if (p && p.view) p.view.render();
  };
  window._waSetOutsideBorders = function(checked) {
    st.outsideShowBorders = !!checked;
    localStorage.setItem("wa_outside_borders", st.outsideShowBorders ? "true" : "false");
    const p = getProject(); if (p && p.view) p.view.render();
  };

  
  window._waSetScaleMode = function(val) {
    st.scaleMode = val || "freeform";
    localStorage.setItem("wa_scale_mode", st.scaleMode);
  };

  function startEngine() {

    if (window.Wick && Wick.Project && Wick.Project.prototype && !Wick.Project.prototype.__waUndoRedoHooked) {
      Wick.Project.prototype.__waUndoRedoHooked = true;
      ["undo", "redo"].forEach(fn => {
        if (typeof Wick.Project.prototype[fn] === "function") {
          const orig = Wick.Project.prototype[fn];
          Wick.Project.prototype[fn] = function () {
            this._waHistoryLock = Date.now() + 350;
            if (this.activeTimeline && this.activeTimeline.layers) {
              this.activeTimeline.layers.forEach(l => { l._waLastT = null; });
            }
            const res = orig.apply(this, arguments);
            if (this.activeTimeline && this.activeTimeline.layers) {
              this.activeTimeline.layers.forEach(l => { l._waLastT = null; });
            }
            return res;
          };
        }
      });
    }


    if (window.Wick && Wick.History && Wick.History.prototype && !Wick.History.prototype.__waProtoHooked) {
      Wick.History.prototype.__waProtoHooked = true;
      ["undo", "redo"].forEach(fn => {
        if (typeof Wick.History.prototype[fn] === "function") {
          const orig = Wick.History.prototype[fn];
          Wick.History.prototype[fn] = function () {
            const p = getProject();
            if (p) p._waHistoryLock = Date.now() + 250;
            if (p && p.activeTimeline && p.activeTimeline.layers) {
              p.activeTimeline.layers.forEach(l => { l._waLastT = null; });
            }
            const res = orig.apply(this, arguments);
            if (p && p.activeTimeline && p.activeTimeline.layers) {
              p.activeTimeline.layers.forEach(l => { l._waLastT = null; });
            }
            return res;
          };
        }
      });
    }

    window.addEventListener("beforeunload", e => { e.preventDefault(); e.returnValue = ""; });
    setInterval(() => { const p = getProject(); if (st.autoRAM && p && !p.playing) cleanRAM(false); }, 60000);

    if (window.Wick && Wick.Frame && Wick.Frame.prototype.cut) {
      const origCut = Wick.Frame.prototype.cut;
      Wick.Frame.prototype.cut = function () {
        const pLayer = this.parent, tl = this.parentTimeline, pos = tl && tl.playheadPosition;
        const res = origCut.apply(this, arguments);
        if (!this._waCutting && pLayer && tl && tl.layers && pos) {
          tl.layers.forEach(cl => {
            const pid = cl.parentLayerUUID || localStorage.getItem("wa_parent_" + cl.uuid);
            if (pid === pLayer.uuid) {
              cl.parentLayerUUID = pid;
              const cf = cl.activeFrame;
              if (cf && cf.length > 1 && cf.inPosition(pos)) { cf._waCutting = true; try { cf.cut(); } finally { cf._waCutting = false; } }
            }
          });
        }
        return res;
      };
    }

    if (window.Wick && Wick.Project && Wick.Project.prototype.playAudioScrubSounds) {
      const origScrub = Wick.Project.prototype.playAudioScrubSounds;
      Wick.Project.prototype.playAudioScrubSounds = function () {
        window.project = this; origScrub.apply(this, arguments);
        if (!this.playing && this.focus && !this.focus.isRoot && this.root && this.root.timeline) {
          const baseStart = (this.focus.parentFrame && this.focus.parentFrame.projectFrameStart) || 1;
          const synced = Math.max(1, baseStart + this.activeTimeline.playheadPosition - 1);
          if (this.root.timeline.playheadPosition !== synced) this.root.timeline.playheadPosition = synced;
          (this.root.timeline.layers || []).forEach(l => { if (l.activeFrame && l.activeFrame.hasSound && l.activeFrame.playSound) l.activeFrame.playSound(); });
        }
      };
    }

    const tick = () => {
      try {
        const proj = getProject();
        if (proj && proj.activeTimeline && proj.activeTimeline.layers) {
          const tl = proj.activeTimeline, pProj = proj.view && proj.view.paper && proj.view.paper.project;

          tl.layers.forEach(l => {
            const saved = localStorage.getItem("wa_parent_" + l.uuid);
            if (saved && saved !== "none") {
              l.parentLayerUUID = saved;
            } else if (saved === "none") {
              l.parentLayerUUID = null;
            }
          });

          if (st.hideBorders && pProj && pProj.layers) {
            pProj.layers.forEach(lay => (lay.children || []).forEach(it => {
              if (it && it.data && typeof it.data.wickType === "string" && it.data.wickType.startsWith("clip_border_")) it.visible = false;
            }));
          }

          if (pProj && pProj.layers) {
            pProj.layers.forEach(lay => {
              if (!lay || !lay.data) return;
              if (lay.data.wickType === "inactive_layer" || lay.name === "inactive_layer") {
                lay.visible = !!(st.outsideClip && proj.focus && !proj.focus.isRoot);
                lay.opacity = 0.28;
              }
            });
          }

          const sw = proj.view && proj.view._selectionWidget;
          if (sw && !sw.__waFinishHooked && sw.finishTransformation) {
            sw.__waFinishHooked = true;
            const origFinish = sw.finishTransformation.bind(sw);
            sw.finishTransformation = function () {
              const wasEdge = this.currentTransformation === "scale-edge";
              const delta = this._ghost && this._ghost.data && this._ghost.data.scale
                ? { x: this._ghost.data.scale.x || 1, y: this._ghost.data.scale.y || 1 }
                : null;
              origFinish.apply(this, arguments);
              if (mode && mode.includes("pivot") && proj.selection && proj.selection.numObjects === 1) {
                const o = proj.selection.getSelectedObjects()[0];
                const postPivot = this._truePivot || this._pivot || prePivot;
                if (o && postPivot) {
                  const rel = { dx: postPivot.x - (o.x || 0), dy: postPivot.y - (o.y || 0) };
                  o._waSavedPivot = rel;
                  try { localStorage.setItem("wa_pivot_" + o.uuid, JSON.stringify(rel)); } catch (e) {}
                }
              }
              if (st.skew && wasEdge && delta && proj.selection && proj.selection.numObjects > 0) {
                const skewX = Math.round((delta.x - 1) * 45);
                const skewY = Math.round((delta.y - 1) * 45);
                const skewAmt = skewX || skewY;
                if (skewAmt !== 0) {
                  proj.selection.getSelectedObjects().forEach(o => {
                    if (!o) return;
                    if (o.shear !== undefined) o.shear = (o.shear || 0) + skewAmt;
                    const vItem = o.view && o.view.item;
                    if (vItem && vItem.skew) vItem.skew(skewX, skewY);
                  });
                  if (proj.view) proj.view.render();
                }
              }
            };
          }

          if (sw && sw.currentTransformation) { requestAnimationFrame(tick); return; }

          if (sw && !sw.currentTransformation && proj.selection && proj.selection.numObjects === 1 && window.paper) {
            const selObj = proj.selection.getSelectedObjects()[0];
            if (selObj) {
              if (!selObj._waSavedPivot) {
                try {
                  const raw = localStorage.getItem("wa_pivot_" + selObj.uuid);
                  if (raw) selObj._waSavedPivot = JSON.parse(raw);
                } catch (e) {}
              }
              if (selObj._waSavedPivot) {
                const px = (selObj.x || 0) + selObj._waSavedPivot.dx;
                const py = (selObj.y || 0) + selObj._waSavedPivot.dy;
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
                let rx = ((ci.x || 0) - prev.x) * dsx, ry = ((ci.y || 0) - prev.y) * dsy;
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
              if (proj.history && proj.history.pushState && !proj._waPushingHistory) {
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
  function applyLayout(mode) {
    st.layout = mode; localStorage.setItem("wa_layout", mode);
    const waitEl = document.getElementById("wait-overlay");
    if (waitEl) { waitEl.innerHTML = "Please wait..."; waitEl.style.display = "block"; setTimeout(() => { waitEl.style.display = "none"; }, 450); }
    setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
  }

  function startUI() {
    if (!document.getElementById("wa-clean-css")) {
      const s = document.createElement("style"); s.id = "wa-clean-css";
      s.textContent = ".editor-settings-body,.editor-settings-modal-body,.settings-modal-body{overflow-y:auto!important;max-height:330px!important;padding-bottom:12px!important;}.editor-settings-group{height:auto!important;min-height:0!important;margin-bottom:12px!important;position:relative!important;}.wa-green-btn{width:100%;height:32px;background-color:#4CA64C!important;color:#FFFFFF!important;border:none!important;border-radius:4px;font-family:'Nunito Sans',sans-serif;font-size:14px;font-weight:400;cursor:pointer;margin-bottom:6px;}.wa-green-btn:hover{background-color:#5BB85B!important;}.wa-light-select{width:100%;height:28px;background-color:#FFFFFF;color:#111111;border:none;border-radius:3px;padding:0 8px;font-family:'Nunito Sans',sans-serif;font-size:14px;margin-top:4px;cursor:pointer;}.wa-dark-select{width:100%;height:26px;background-color:#232323;color:#FFFFFF;border:1px solid #3C3C3C;border-radius:3px;padding:0 8px;font-family:'Nunito Sans',sans-serif;font-size:13px;margin-top:4px;cursor:pointer;}.wa-fp-list{display:flex;flex-direction:column;gap:2px;max-height:240px;overflow-y:auto;margin-top:6px;margin-bottom:6px;background:#1E1E1E;border-radius:3px;}.wa-fp-row{display:flex;align-items:center;gap:12px;width:100%;background:#262626;border:none;border-bottom:1px solid #1C1C1C;padding:6px 10px;cursor:pointer;color:#FFFFFF;font-family:'Nunito Sans',sans-serif;font-size:14px;text-align:left;}.wa-fp-row:hover{background:#303030;}.wa-fp-row.active{background:#3A5878;}.wa-desktop-tabs{display:flex;flex-direction:row;background:#181818;border-bottom:2px solid #141414;height:34px;flex-shrink:0;position:relative;z-index:50;pointer-events:auto;}.wa-desktop-tab{flex:1;background:transparent;border:none;border-right:1px solid #2B2B2B;color:#AAAAAA;font-family:'Nunito Sans',sans-serif;font-size:14px;cursor:pointer;white-space:nowrap;padding:0 6px;}.wa-desktop-tab.active{background:#232323;color:#1EE39A;border-bottom:2px solid #1EE39A;}.wa-clip-hidden,.inspector:not(:has(input)) .wa-inspector-group{display:none!important;}";
      document.head.appendChild(s);
    }

    const renderThumbsInto = (clip, listEl, onPicked) => {
      listEl.innerHTML = "";
      if (clip.animationType !== "single") { listEl.innerHTML = "<div style=\"color:#aaa;text-align:center;padding:14px 8px;font-size:13px;\">Requires Animation set to \"Single Frame\"</div>"; return; } const list = getClipFrameSVGs(clip);
      if (!list.length) { listEl.innerHTML = "<div style=\"color:#aaa;text-align:center;padding:8px;\">No frames inside Clip</div>"; return; }
      list.forEach(item => {
        const row = document.createElement("button"); row.type = "button";
        const activeIdx = clip.animationType === "single" ? clip.singleFrameNumber : 1;
        row.className = "wa-fp-row" + (activeIdx === item.index ? " active" : "");
        row.innerHTML = "<img src=\"" + item.image + "\" style=\"width:54px;height:54px;object-fit:contain;background:#FFF;border-radius:3px;flex-shrink:0;\"/><span style=\"font-size:14px;font-weight:600;\">" + (item.name || item.index) + "</span>";
        row.onclick = () => {
          const p = getProject(), frame = clip.parentFrame, layer = clip.parentLayer || (frame && frame.parent), pos = p && p.activeTimeline && p.activeTimeline.playheadPosition;
          const idx = frame && frame.clips ? frame.clips.indexOf(clip) : 0; let target = clip;
          if (frame && frame.cut && pos && frame.start < pos) {
            frame.cut();
            const rf = (layer && layer.frames && layer.frames.find(f => f.start === pos)) || (layer && layer.activeFrame);
            target = (rf && rf.clips && (rf.clips[idx] || rf.clips[0])) || clip;
            p.selection.clear(); p.selection.select(target);
          }
          target.animationType = "single"; target.singleFrameNumber = item.index;
          if (p && p.view) p.view.render(); if (p && p.guiElement) p.guiElement.draw();
          if (onPicked) onPicked(target);
        };
        listEl.appendChild(row);
      });
    };

    const syncDOM = () => {
      const proj = getProject(), groups = document.querySelectorAll(".editor-settings-group");
      if (groups.length > 0) {
        const firstGroup = groups[0], parent = firstGroup.parentElement;
        if (parent && !parent.querySelector(".wa-settings-top")) {
          const topG = document.createElement("div"); topG.className = "editor-settings-group wa-settings-top";
          topG.innerHTML = "<div class=\"editor-settings-group-title\">Layout</div><div style=\"color:#aaa;font-size:13px;\">Desktop Layout Active</div>"; parent.insertBefore(topG, firstGroup);
          

          const botG = document.createElement("div"); botG.className = "editor-settings-group wa-settings-bot";
          botG.innerHTML = "<div class=\"editor-settings-row\" style=\"display:flex;align-items:center;justify-content:space-between;margin-top:8px;\"><span>Hide Clip Blue Borders</span><input type=\"checkbox\" class=\"wick-checkbox\" id=\"wa-borders-chk\" " + (st.hideBorders ? "checked" : "") + "/></div><div class=\"wa-outside-viewer-box\" style=\"margin-top:14px;\"><div style=\"font-size:13px;color:#ccc;margin-bottom:4px;\">Style:</div><select id=\"wa-outside-style\" onchange=\"window._waSetOutsideStyle(this.value)\" style=\"width:100%;height:28px;background:#fff;color:#222;border:none;border-radius:3px;padding:0 8px;font-size:13px;cursor:pointer;\"><option value=\"none\" " + (st.outsideClipStyle === "none" ? "selected" : "") + ">none</option><option value=\"standard\" " + (st.outsideClipStyle === "standard" ? "selected" : "") + ">standard</option><option value=\"tint\" " + (st.outsideClipStyle === "tint" ? "selected" : "") + ">tint</option></select><div style=\"font-size:13px;color:#ccc;margin-top:10px;margin-bottom:4px;\">Object Opacity:</div><div style=\"display:flex;align-items:center;gap:8px;\"><input id=\"wa-outside-op-range\" type=\"range\" min=\"0\" max=\"1\" step=\"0.05\" value=\"" + st.outsideClipOpacity + "\" oninput=\"window._waSetOutsideOpacity(this.value)\" style=\"flex:1;accent-color:#1e90ff;cursor:pointer;\"/><input id=\"wa-outside-op-num\" type=\"number\" min=\"0\" max=\"1\" step=\"0.05\" value=\"" + st.outsideClipOpacity + "\" onchange=\"window._waSetOutsideOpacity(this.value)\" style=\"width:48px;height:24px;background:#fff;color:#222;border:none;border-radius:3px;padding:0 4px;font-size:12px;text-align:center;\"/></div><label style=\"display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:#ccc;cursor:pointer;\">Show Main Borders <input id=\"wa-outside-borders\" type=\"checkbox\" onchange=\"window._waSetOutsideBorders(this.checked)\" " + (st.outsideShowBorders ? "checked" : "") + " style=\"width:16px;height:16px;accent-color:#1e90ff;cursor:pointer;\"/></label></div>";
          parent.appendChild(botG);
          botG.querySelector("#wa-borders-chk").onchange = (e) => { st.hideBorders = e.target.checked; localStorage.setItem("wa_hide_borders", String(st.hideBorders)); const p = getProject(); if (p && p.view) p.view.render(); };
        }
      }

      const assetLib = document.querySelector(".asset-library");
      if (assetLib && !assetLib.querySelector(".wa-filter-clips-btn")) {
        const fb = document.createElement("button"); fb.type = "button"; fb.className = "wa-filter-clips-btn";
        fb.style.cssText = "width:calc(100% - 12px);margin:4px 6px 6px;height:24px;background:#3a3a3a;color:#fff;border:1px solid #555;border-radius:3px;font-size:12px;font-weight:700;cursor:pointer;";
        fb.textContent = "Filter: Clips Library";
        fb.onclick = () => {
          st.filterClips = !st.filterClips;
          fb.style.background = st.filterClips ? "#4CA64C" : "#3a3a3a";
          assetLib.querySelectorAll(".asset-item").forEach(el => {
            el.classList.toggle("wa-clip-hidden", st.filterClips && !(el.textContent || "").includes(".wickobj"));
          });
        };
        assetLib.appendChild(fb);
      }

      const rightPanel = document.querySelector(".right-reflex-container") || (document.querySelector(".inspector") && document.querySelector(".inspector").closest(".reflex-container"));
      if (rightPanel) {
        let tabs = rightPanel.parentElement.querySelector(".wa-desktop-tabs");
        const fpPane = rightPanel.parentElement.querySelector(".wa-desktop-fp-pane");
        if (false) {
          if (tabs) tabs.remove(); if (fpPane) fpPane.remove();
          rightPanel.style.height = "100%"; rightPanel.style.display = "flex";
          const els = rightPanel.querySelectorAll(":scope > .reflex-element"), split = rightPanel.querySelector(":scope > .reflex-splitter");
          if (split) split.style.display = "block";
          if (els[0]) { els[0].style.display = "block"; els[0].style.height = ""; els[0].style.flex = ""; }
          if (els[1]) { els[1].style.display = "block"; els[1].style.height = ""; els[1].style.flex = ""; }
        } else if (!tabs) {
          tabs = document.createElement("div"); tabs.className = "wa-desktop-tabs";
          tabs.innerHTML = "<button type=\"button\" class=\"wa-desktop-tab active\" data-tab=\"properties\">Properties</button><button type=\"button\" class=\"wa-desktop-tab\" data-tab=\"framepicker\">Frame Picker</button><button type=\"button\" class=\"wa-desktop-tab\" data-tab=\"library\">Library</button>";
          rightPanel.parentElement.insertBefore(tabs, rightPanel);
          rightPanel.style.height = "calc(100% - 34px)";
          const pane = document.createElement("div"); pane.className = "wa-desktop-fp-pane";
          pane.style.cssText = "display:none;height:calc(100% - 34px);overflow-y:auto;padding:10px;background:#232323;color:#fff;";
          rightPanel.parentElement.appendChild(pane);
          const refreshDesktopFP = () => {
            const p = getProject(), s = p && p.selection && p.selection.getSelectedObjects();
            const c = Array.isArray(s) && s.length === 1 && s[0].classname === "Clip" ? s[0] : null;
            if (!c) { pane.innerHTML = "<div style=\"color:#aaa;text-align:center;padding:24px 8px;\">Select a Clip on the stage to pick frames.</div>"; return; }
            pane.innerHTML = "<div class=\"wa-fp-list\" style=\"max-height:none;\"></div>";
            renderThumbsInto(c, pane.querySelector(".wa-fp-list"), () => refreshDesktopFP());
          };
          tabs.querySelectorAll(".wa-desktop-tab").forEach(btn => {
            btn.onmousedown = (e) => e.stopPropagation();
            btn.onclick = (e) => {
              e.stopPropagation();
              tabs.querySelectorAll(".wa-desktop-tab").forEach(b => b.classList.remove("active")); btn.classList.add("active"); st.desktopTab = btn.dataset.tab;
              const els = rightPanel.querySelectorAll(":scope > .reflex-element"), split = rightPanel.querySelector(":scope > .reflex-splitter");
              if (st.desktopTab === "framepicker") { rightPanel.style.display = "none"; pane.style.display = "block"; refreshDesktopFP(); }
              else {
                pane.style.display = "none"; rightPanel.style.display = "flex"; if (split) split.style.display = "none";
                if (els[0]) { els[0].style.display = st.desktopTab === "properties" ? "block" : "none"; els[0].style.height = "100%"; els[0].style.flex = "1 1 100%"; }
                if (els[1]) { els[1].style.display = st.desktopTab === "library" ? "block" : "none"; els[1].style.height = "100%"; els[1].style.flex = "1 1 100%"; }
                window.dispatchEvent(new Event("resize"));
              }
            };
          });
          const els = rightPanel.querySelectorAll(":scope > .reflex-element"), split = rightPanel.querySelector(":scope > .reflex-splitter");
          if (split) split.style.display = "none";
          if (els[0]) { els[0].style.display = "block"; els[0].style.height = "100%"; els[0].style.flex = "1 1 100%"; }
          if (els[1]) { els[1].style.display = "none"; }
        }
      }

      const insp = document.querySelector(".inspector .inspector-content");
      const sel = proj && proj.selection && proj.selection.getSelectedObjects();
      const clip = Array.isArray(sel) && sel.length === 1 && sel[0].classname === "Clip" ? sel[0] : null;
      const existing = insp && insp.querySelector(".wa-inspector-group");
      const inspPanel = document.querySelector(".inspector"); const isClipPanel = inspPanel && /^Inspector\s+Clip\b/i.test((inspPanel.innerText || "").trim()); if (!insp || !clip || !isClipPanel) { if (existing) existing.remove(); return; }
      if (existing && existing.dataset.clipUuid !== clip.uuid) existing.remove();

      if (!insp.querySelector(".wa-inspector-group")) {
        const box = document.createElement("div"); box.className = "inspector-item wa-inspector-group"; box.dataset.clipUuid = clip.uuid;
        box.style.cssText = "padding:8px 10px;border-bottom:3px solid #141414;";
        const layers = (proj.activeTimeline && proj.activeTimeline.layers) || [], curLayer = clip.parentLayer;
        const opts = "<option value=\"\">None</option>" + layers.filter(l => l !== curLayer).map(l => "<option value=\"" + l.uuid + "\" " + (curLayer && curLayer.parentLayerUUID === l.uuid ? "selected" : "") + ">" + (l.name || "Layer") + "</option>").join("");
        const showFPBtn = st.layout !== "Desktop" && !(insp.textContent || "").includes("Toggle Frame Picker");
        box.innerHTML = "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-save-clip-btn\">Save to Clip Library</button>" + (showFPBtn ? "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-toggle-fp-btn\">Toggle Frame Picker</button><div class=\"wa-fp-list\" id=\"wa-fp-list\" style=\"display:" + (st.pickerOpen ? "flex" : "none") + ";\"></div>" : "") + "<div style=\"text-align:center;font-size:12px;color:#CCC;margin-top:4px;font-weight:700;\">Layer Parent:</div><select class=\"wa-dark-select\" id=\"wa-parent-sel\">" + opts + "</select>";
        insp.insertBefore(box, insp.firstChild);
        box.querySelector("#wa-parent-sel").onchange = (e) => { if (curLayer) { curLayer.parentLayerUUID = e.target.value || null; curLayer._waLastT = null; } };
        box.querySelector("#wa-save-clip-btn").onclick = () => {
          if (window.Wick && Wick.ClipAsset && Wick.ClipAsset.fromClip) {
            Wick.ClipAsset.fromClip(clip, proj, (asset) => { proj.addAsset(asset); if (proj.projectDidChange) proj.projectDidChange(); showToast('Saved "' + (clip.identifier || "Clip") + '" to Clip Library!'); });
          }
        };
        const listEl = box.querySelector("#wa-fp-list"), fpBtn = box.querySelector("#wa-toggle-fp-btn");
        if (listEl && st.pickerOpen) renderThumbsInto(clip, listEl, (t) => renderThumbsInto(t, listEl));
        if (fpBtn && listEl) fpBtn.onclick = () => { st.pickerOpen = !st.pickerOpen; listEl.style.display = st.pickerOpen ? "flex" : "none"; if (st.pickerOpen) renderThumbsInto(clip, listEl, (t) => renderThumbsInto(t, listEl)); };
      }
    };
    new MutationObserver(syncDOM).observe(document.body, { childList: true, subtree: true });
    setInterval(syncDOM, 300);
    }

  const boot = setInterval(() => { if (window.Wick && getProject()) { clearInterval(boot); startEngine(); startUI(); } }, 250);
})(typeof this !== "undefined" ? this : null);
