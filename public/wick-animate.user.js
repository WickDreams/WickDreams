(function (clipSelf) {
  "use strict";
  if (clipSelf && clipSelf.project) {
    window.project = clipSelf.project;
    clipSelf.x = -99999; clipSelf.y = -99999; clipSelf.opacity = 0;
  }
  if (window.__waCleanAddon || (document.title && document.title.includes("Wick Dreams"))) return;
  window.__waCleanAddon = true;

  const st = {
    hideBorders: localStorage.getItem("wa_hide_borders") === "true",  autoRAM: localStorage.getItem("wa_auto_ram") !== "false",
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

  function showToast(msg){let t=document.getElementById("wa-toast");if(!t){t=document.createElement("div");t.id="wa-toast";t.className="Toastify__toast info-toast-background";t.style.cssText="position:fixed;top:44px;right:12px;z-index:99999;background-color:#323232;color:#FFFFFF;padding:12px 38px 12px 14px;border-radius:3px;font-family:'Nunito Sans',sans-serif;font-size:24px;font-weight:800;line-height:1.25;box-shadow:0 1px 10px 0 rgba(0,0,0,0.1),0 2px 15px 0 rgba(0,0,0,0.05);width:320px;min-height:64px;box-sizing:border-box;transform:translateX(120%);opacity:0;transition:transform 0.32s cubic-bezier(0.22,1,0.36,1),opacity 0.25s ease;";const x=document.createElement("button");x.type="button";x.textContent="×";x.style.cssText="position:absolute;top:4px;right:10px;background:transparent;border:none;color:#FFFFFF;font-family:'Nunito Sans',sans-serif;font-size:24px;font-weight:800;line-height:1;cursor:pointer;opacity:0.7;";x.onclick=()=>{t.style.transform="translateX(120%)";t.style.opacity="0";t.style.pointerEvents="none";};const txt=document.createElement("div");txt.id="wa-toast-txt";t.appendChild(x);t.appendChild(txt);document.body.appendChild(t);}t.querySelector("#wa-toast-txt").textContent=msg;t.style.pointerEvents="auto";requestAnimationFrame(()=>{t.style.transform="translateX(0)";t.style.opacity="1";});clearTimeout(t._tid);t._tid=setTimeout(()=>{t.style.transform="translateX(120%)";t.style.opacity="0";t.style.pointerEvents="none";},3000);}function cleanRAM(m){let f=0;const p=getProject();if(p&&p.history){if(m){p.history._redoStack=[];if(Array.isArray(p.history._undoStack)&&p.history._undoStack.length>4)p.history._undoStack=p.history._undoStack.slice(-4);p.history._snapshots={};}else if(Array.isArray(p.history._undoStack)&&p.history._undoStack.length>16)p.history._undoStack=p.history._undoStack.slice(-16);}if(window.Wick&&Wick.ObjectCache){const b=Wick.ObjectCache.getAllObjects().length;Wick.ObjectCache.removeTemporaryObjects();if(p)Wick.ObjectCache.removeUnusedObjects(p);f=Math.max(0,b-Wick.ObjectCache.getAllObjects().length);}if(m)showToast("Cleared RAM & Cache ("+f+" unused objects freed)");}function getClipFrameSVGs(clip) {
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

  function startEngine() { if (window.Wick && Wick.Project && Wick.Project.prototype.playAudioScrubSounds) { Wick.Project.prototype.playAudioScrubSounds = function() { window.project = this; }; }  setInterval(()=>{const p=getProject();if(st.autoRAM&&p&&!p.playing)cleanRAM(false);},60000);

  window.addEventListener("keydown", e => { if (e.key === "Shift") localStorage.setItem("wickAnimateUniformTransform", "true"); }, true);
  window.addEventListener("keyup", e => { if (e.key === "Shift") localStorage.setItem("wickAnimateUniformTransform", st.scaleMode === "uniform" ? "true" : "false"); }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "q" || e.key === "Q" || e.key === "Alt" || e.key === "Control" || e.key === "Meta") {
      window.__waSkewShortcut = false;
    }
    if (e.key === "Shift") localStorage.setItem("wickAnimateUniformTransform", st.scaleMode === "uniform" ? "true" : "false");
  }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "Control" || e.key === "Meta" || e.key === "Alt") {
      window.__waSkewShortcut = false;
    }
    if (e.key === "Shift") {
      localStorage.setItem("wickAnimateUniformTransform", st.scaleMode === "uniform" ? "true" : "false");
    }
  }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "Control" || e.key === "Meta" || e.key === "Alt") window.__waSkewShortcut = false;
  }, true);


  if (!window.__waKeySyncBound) {
    window.__waKeySyncBound = true;
    const fireMod = (type, mode) => {
      if (mode === "uniform") {
        window.dispatchEvent(new KeyboardEvent(type, { key: "Shift", code: "ShiftLeft", shiftKey: type === "keydown", bubbles: true }));
        document.dispatchEvent(new KeyboardEvent(type, { key: "Shift", code: "ShiftLeft", shiftKey: type === "keydown", bubbles: true }));
      } else if (mode === "skew") {
        window.dispatchEvent(new KeyboardEvent(type, { key: "Meta", code: "MetaLeft", metaKey: type === "keydown", ctrlKey: type === "keydown", bubbles: true }));
        document.dispatchEvent(new KeyboardEvent(type, { key: "Meta", code: "MetaLeft", metaKey: type === "keydown", ctrlKey: type === "keydown", bubbles: true }));
      }
    };
    window.addEventListener("pointerdown", e => {
      if (e.target && e.target.tagName === "CANVAS" && (st.scaleMode === "uniform" || st.scaleMode === "skew")) {
        window.__waActiveMod = st.scaleMode;
        fireMod("keydown", st.scaleMode);
      }
    }, true);
    window.addEventListener("pointerup", () => {
      if (window.__waActiveMod) {
        fireMod("keyup", window.__waActiveMod);
        window.__waActiveMod = null;
      }
    }, true);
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
          const tl = proj.activeTimeline;
          const pProj = proj.view && proj.view.paper && proj.view.paper.project;

          tl.layers.forEach(l => {
            const saved = localStorage.getItem("wa_parent_" + l.uuid);
            if (saved && saved !== "none") l.parentLayerUUID = saved;
            else if (saved === "none") l.parentLayerUUID = null;
          });

          if (st.hideBorders && pProj && pProj.layers) {
            pProj.layers.forEach(lay => (lay.children || []).forEach(it => {
              if (it && it.data && typeof it.data.wickType === "string" && it.data.wickType.startsWith("clip_border_")) it.visible = false;
            }));
          }

          // Direct Paper.js view event hook: holding Q / Alt / Ctrl (or Scale Mode: Skew) skews selected object live on vanilla Wick 1.19.3!
          let needRender = false;
          const isSelected = (item) => selObjs.some(s => s && s.uuid === item.uuid);

          tl.layers.forEach(cl => {
            const pUUID = localStorage.getItem("wa_parent_" + cl.uuid) || cl.parentLayerUUID;
            if (!pUUID || pUUID === "none" || !cl.activeFrame) return;
            const pl = tl.layers.find(x => x.uuid === pUUID);
            const pf = pl && pl.activeFrame;
            const po = pf && ((pf.clips && pf.clips[0]) || (pf.paths && pf.paths[0]) || (pf.images && pf.images[0]));
            const children = [].concat(cl.activeFrame.clips || [], cl.activeFrame.paths || [], cl.activeFrame.images || []);
            if (!po || children.length === 0) return;

            const c0 = children[0];
            if (!cl._waRelOffset) {
              try { const r = localStorage.getItem("wa_rel_" + cl.uuid); if (r) cl._waRelOffset = JSON.parse(r); } catch (e) {}
            }

            if ((isSelected(c0) && !isSelected(po)) || !cl._waRelOffset) {
              const rel = { dx: (c0.x || 0) - (po.x || 0), dy: (c0.y || 0) - (po.y || 0), pr: po.rotation || 0, psx: po.scaleX || 1, psy: po.scaleY || 1, cr: c0.rotation || 0, csx: c0.scaleX || 1, csy: c0.scaleY || 1 };
              cl._waRelOffset = rel;
              try { localStorage.setItem("wa_rel_" + cl.uuid, JSON.stringify(rel)); } catch (e) {}
              return;
            }

            const r = cl._waRelOffset;
            const dRot = (po.rotation || 0) - r.pr;
            const rad = dRot * Math.PI / 180;
            const cos = Math.cos(rad), sin = Math.sin(rad);
            const dsx = r.psx ? (po.scaleX || 1) / r.psx : 1;
            const dsy = r.psy ? (po.scaleY || 1) / r.psy : 1;
            const rx = r.dx * dsx, ry = r.dy * dsy;
            const targetX = (po.x || 0) + (rx * cos - ry * sin);
            const targetY = (po.y || 0) + (rx * sin + ry * cos);
            const targetRot = r.cr + dRot;
            const targetSX = r.csx * dsx;
            const targetSY = r.csy * dsy;

            if (Math.abs((c0.x || 0) - targetX) > 0.05 || Math.abs((c0.y || 0) - targetY) > 0.05 || Math.abs((c0.rotation || 0) - targetRot) > 0.05 || Math.abs((c0.scaleX || 1) - targetSX) > 0.002 || Math.abs((c0.scaleY || 1) - targetSY) > 0.002) {
              c0.x = targetX;
              c0.y = targetY;
              if (c0.rotation !== undefined) c0.rotation = targetRot;
              if (c0.scaleX !== undefined) c0.scaleX = targetSX;
              if (c0.scaleY !== undefined) c0.scaleY = targetSY;
              needRender = true;
            }
          });

          if (needRender && proj.view) proj.view.render();
        }
      } catch (e) {}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }


  function startUI() {
    if (!document.getElementById("wa-clean-css")) {
      const s = document.createElement("style"); s.id = "wa-clean-css";
      s.textContent = ".editor-settings-body,.editor-settings-modal-body,.settings-modal-body{overflow-y:auto!important;max-height:330px!important;padding-bottom:16px!important;}.editor-settings-group{margin-top:8px!important;display:flex!important;flex-flow:column!important;width:100%!important;height:auto!important;min-height:0!important;color:#FFFFFF!important;font-family:'Nunito Sans',sans-serif!important;}.editor-settings-group-title{font-size:20px!important;color:#CCCCCC!important;font-family:'Nunito Sans',sans-serif!important;}.editor-settings-row{height:40px!important;color:#FFFFFF!important;margin-top:15px!important;display:flex!important;align-items:center!important;justify-content:space-between!important;font-size:16px!important;font-family:'Nunito Sans',sans-serif!important;}.editor-settings-row span{color:#FFFFFF!important;font-size:16px!important;}.editor-settings-checkbox{min-width:20px!important;min-height:20px!important;width:20px!important;height:20px!important;}.wa-green-btn{width:100%!important;height:36px!important;background-color:#54B948!important;color:#FFFFFF!important;border:none!important;border-radius:4px!important;font-family:'Nunito Sans',sans-serif!important;font-size:16px!important;font-weight:400!important;cursor:pointer;margin-bottom:8px;}.wa-green-btn:hover{background-color:#65CC58!important;}.wa-dark-select{width:100%!important;height:34px!important;background-color:#262626!important;color:#FFFFFF!important;border:1px solid #3C3C3C!important;border-radius:4px!important;padding:0 10px!important;font-family:'Nunito Sans',sans-serif!important;font-size:15px!important;margin-top:4px;cursor:pointer;}.wa-fp-list{display:flex;flex-direction:column;gap:2px;max-height:240px;overflow-y:auto;margin-top:6px;margin-bottom:6px;background:transparent;}.wa-fp-row{display:flex;flex-direction:row;justify-content:flex-start;align-items:center;width:100%;background-color:transparent;border:none;padding:2px 4px;cursor:pointer;color:#FFFFFF!important;font-family:'Nunito Sans',sans-serif!important;font-size:15px!important;text-align:left;}.wa-fp-row:hover{background-color:rgba(0,0,0,0.1);}.wa-fp-row.active{background-color:#426180;}.wa-fp-row.active:hover{background-color:rgba(66,97,128,0.8);}.wa-desktop-tabs{display:flex;flex-direction:row;background:#181818;border-bottom:2px solid #141414;height:34px;flex-shrink:0;position:relative;z-index:50;pointer-events:auto;}.wa-desktop-tab{flex:1;background:transparent;border:none;border-right:1px solid #2B2B2B;color:#AAAAAA;font-family:'Nunito Sans',sans-serif;font-size:14px;cursor:pointer;white-space:nowrap;padding:0 6px;}.wa-desktop-tab.active{background:#232323;color:#1EE39A;border-bottom:2px solid #1EE39A;}.wa-clip-hidden{display:none!important;}.wick-frame-picker-button-container{width:100%;min-height:180px;height:100%;position:relative;}.wick-frame-picker-disabled{position:absolute;top:0;left:0;width:100%;height:100%;padding:12px 8px;display:flex;align-items:flex-start;justify-content:center;text-align:center;background-color:rgba(48,48,48,0.55);color:#FFFFFF!important;font-family:'Nunito Sans',sans-serif!important;font-size:16px!important;line-height:1.35;box-sizing:border-box;z-index:10;}.inspector button[id*='frame-picker' i],.inspector [class*='frame-picker' i]:not(.wa-fp-list):not(.wa-fp-row){display:none!important;}";
      document.head.appendChild(s);
    }

    const renderThumbsInto = (clip, listEl, onPicked) => {
      listEl.innerHTML = "";
      const list = getClipFrameSVGs(clip);
      listEl.classList.add("wick-frame-picker-button-container");
      if (clip.animationType !== "single") {
        const ov = document.createElement("div");
        ov.className = "wick-frame-picker-disabled";
        ov.textContent = 'Requires Animation set to "Single Frame"';
        listEl.appendChild(ov);
      }
      if (!list.length) { listEl.innerHTML = "<div style=\"color:#aaa;text-align:center;padding:8px;\">No frames inside Clip</div>"; return; }
      list.forEach(item => {
        const row = document.createElement("button"); row.type = "button";
        const activeIdx = clip.animationType === "single" ? clip.singleFrameNumber : 1;
        row.className = "wa-fp-row" + (activeIdx === item.index ? " active" : "");
        row.innerHTML = "<img src=\"" + item.image + "\" style=\"width:60px;height:60px;margin:3px;object-fit:contain;background:#FFF;border-radius:3px;flex-shrink:0;\"/><span style=\"font-size:15px;margin-left:5px;color:#FFFFFF;\">" + (item.name || item.index) + "</span>";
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
      const proj = getProject(), onionEl = Array.from(document.querySelectorAll("div, span, h1, h2, h3, h4, label, p")).find(el => el.children.length === 0 && (el.textContent || "").trim() === "Onion Skinning");
      const firstGroup = document.querySelector(".editor-settings-group") || (onionEl && onionEl.parentElement), parent = firstGroup && firstGroup.parentElement;
      if (firstGroup && parent) {
        if (parent && !parent.querySelector(".wa-settings-top")) {
          const topG = document.createElement("div"); topG.className = "editor-settings-group wa-settings-top";
          topG.innerHTML = "<button type=\"button\" class=\"action-button action-button-green wa-green-btn\" id=\"wa-clean-now-btn\">Clear RAM & Cache Now</button><div class=\"editor-settings-group-title\">Layout</div><div style=\"color:#FFFFFF;font-size:16px;margin-top:4px;\">Desktop Layout Active</div>";
          parent.insertBefore(topG, firstGroup);
          topG.querySelector("#wa-clean-now-btn").onclick = () => cleanRAM(true);

          const botG = document.createElement("div"); botG.className = "editor-settings-group wa-settings-bot";
          botG.innerHTML = "<div class=\"editor-settings-row\"><span>Hide Clip Blue Borders</span><input type=\"checkbox\" class=\"wick-checkbox editor-settings-checkbox\" id=\"wa-borders-chk\" " + (st.hideBorders ? "checked" : "") + "/></div><div class=\"editor-settings-row\"><span>Auto RAM & Cache Cleaner</span><input type=\"checkbox\" class=\"wick-checkbox editor-settings-checkbox\" id=\"wa-ram-chk\" " + (st.autoRAM ? "checked" : "") + "/></div>";
          parent.appendChild(botG);
          botG.querySelector("#wa-borders-chk").onchange = (e) => { st.hideBorders = e.target.checked; localStorage.setItem("wa_hide_borders", String(st.hideBorders)); const p = getProject(); if (p && p.view) p.view.render(); };
          botG.querySelector("#wa-ram-chk").onchange = (e) => { st.autoRAM = e.target.checked; localStorage.setItem("wa_auto_ram", String(st.autoRAM)); };
        }
      }

      if (!window.__waSplitterWatch) {
        window.__waSplitterWatch = true;
        window.addEventListener("mouseup", () => {
          const rp = document.querySelector(".right-reflex-container") || (document.querySelector(".inspector") && document.querySelector(".inspector").closest(".reflex-container"));
          const oe = rp && (rp.closest(".reflex-element") || rp.parentElement);
          if (oe) { const w = Math.round(oe.getBoundingClientRect().width); if (w > 190) st.rightPanelW = w; }
        });
      }
      const rightPanel = document.querySelector(".right-reflex-container") || (document.querySelector(".inspector") && document.querySelector(".inspector").closest(".reflex-container"));
      const outerReflex = rightPanel && (rightPanel.closest(".reflex-element") || rightPanel.parentElement);
      if (outerReflex && st.rightPanelW > 190) { outerReflex.style.minWidth = st.rightPanelW + "px"; outerReflex.style.width = st.rightPanelW + "px"; outerReflex.style.flex = "0 0 " + st.rightPanelW + "px"; }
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
          const initOuter = rightPanel.closest(".reflex-element") || rightPanel.parentElement;
          const initW = initOuter ? Math.round(initOuter.getBoundingClientRect().width) : 0;
          if (initOuter && initW > 100) { initOuter.style.flex = "0 0 " + initW + "px"; initOuter.style.width = initW + "px"; }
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
              const outerEl = rightPanel.closest(".reflex-element") || rightPanel.parentElement;
              const savedW = outerEl ? Math.round(outerEl.getBoundingClientRect().width) : 0;
              if (outerEl && savedW > 100) { outerEl.style.flex = "0 0 " + savedW + "px"; outerEl.style.width = savedW + "px"; }
              if (rightPanel.parentElement) rightPanel.parentElement.style.position = "relative";
              tabs.querySelectorAll(".wa-desktop-tab").forEach(b => b.classList.remove("active")); btn.classList.add("active"); st.desktopTab = btn.dataset.tab;
              const els = rightPanel.querySelectorAll(":scope > .reflex-element"), split = rightPanel.querySelector(":scope > .reflex-splitter");
              if (st.desktopTab === "framepicker") { rightPanel.style.visibility = "hidden"; rightPanel.style.pointerEvents = "none"; pane.style.display = "block"; pane.style.position = "absolute"; pane.style.top = "34px"; pane.style.left = "0"; pane.style.right = "0"; pane.style.bottom = "0"; refreshDesktopFP(); }
              else {
                pane.style.display = "none"; rightPanel.style.visibility = "visible"; rightPanel.style.pointerEvents = "auto"; rightPanel.style.display = "flex"; if (split) split.style.display = "none";
                if (els[0]) { els[0].style.display = st.desktopTab === "properties" ? "block" : "none"; els[0].style.height = "100%"; els[0].style.flex = "1 1 100%"; }
                if (els[1]) { els[1].style.display = st.desktopTab === "library" ? "block" : "none"; els[1].style.height = "100%"; els[1].style.flex = "1 1 100%"; }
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
      const tEl = document.querySelector(".inspector .inspector-title") || document.querySelector(".inspector > div:first-child");
      const tStr = tEl ? (tEl.innerText || tEl.textContent || "").replace(/\s+/g, " ").trim() : "";
      const validClipView = insp && clip && /clip/i.test(tStr) && insp.querySelectorAll("input").length > 0;
      if (!validClipView) {
        document.querySelectorAll(".wa-inspector-group").forEach(el => el.remove());
        return;
      }
      document.querySelectorAll(".wa-inspector-group").forEach(el => {
        if (el.dataset.clipUuid !== clip.uuid) el.remove();
      });
      if (!insp.querySelector(".wa-inspector-group")) {
        const box = document.createElement("div"); box.className = "inspector-item wa-inspector-group"; box.dataset.clipUuid = clip.uuid;
        box.style.cssText = "padding:8px 10px;border-bottom:3px solid #141414;";
        const layers = (proj.activeTimeline && proj.activeTimeline.layers) || [], curLayer = clip.parentLayer;
        const opts = "<option value=\"\">None</option>" + layers.filter(l => l !== curLayer).map(l => "<option value=\"" + l.uuid + "\" " + (curLayer && curLayer.parentLayerUUID === l.uuid ? "selected" : "") + ">" + (l.name || "Layer") + "</option>").join("");
        const showFPBtn = st.layout !== "Desktop" && !(insp.textContent || "").includes("Toggle Frame Picker");
        box.innerHTML = "<button type=\"button\" class=\"action-button action-button-green wa-green-btn\" id=\"wa-save-clip-btn\">Save Clip to Library</button>" + (showFPBtn ? "<button type=\"button\" class=\"action-button action-button-green wa-green-btn\" id=\"wa-toggle-fp-btn\">Toggle Frame Picker</button><div class=\"wa-fp-list\" id=\"wa-fp-list\" style=\"display:" + (st.pickerOpen ? "flex" : "none") + ";\"></div>" : "") + "<div style=\"text-align:center;font-size:15px;color:#FFFFFF;margin-top:6px;margin-bottom:4px;font-weight:700;\">Layer Parent:</div><select class=\"wick-select wa-dark-select\" id=\"wa-parent-sel\">" + opts + "</select>";
        insp.insertBefore(box, insp.firstChild);
        box.querySelector("#wa-parent-sel").onchange = (e) => { if (curLayer) { const v = e.target.value || ""; curLayer.parentLayerUUID = v || null; curLayer._waLastT = null; localStorage.setItem("wa_parent_" + curLayer.uuid, v || "none");
            if (v) {
              const pl = layers.find(x => x.uuid === v);
              const pf = pl && pl.activeFrame, cf = curLayer.activeFrame;
              const po = pf && ((pf.clips && pf.clips[0]) || (pf.paths && pf.paths[0]) || (pf.images && pf.images[0]));
              const co = cf && ((cf.clips && cf.clips[0]) || (cf.paths && cf.paths[0]) || (cf.images && cf.images[0]));
              if (po && co) {
                const rel = { dx: (co.x || 0) - (po.x || 0), dy: (co.y || 0) - (po.y || 0), pr: po.rotation || 0, psx: po.scaleX || 1, psy: po.scaleY || 1, cr: co.rotation || 0, csx: co.scaleX || 1, csy: co.scaleY || 1 };
                curLayer._waRelOffset = rel;
                try { localStorage.setItem("wa_rel_" + curLayer.uuid, JSON.stringify(rel)); } catch (err) {}
              }
            }
          } }; const sm = box.querySelector("#wa-scale-mode-sel"); if (sm) sm.onchange = (e) => { window._waSetScaleMode(e.target.value); };
        box.querySelector("#wa-save-clip-btn").onclick = () => {
          if (window.Wick && Wick.ClipAsset && Wick.ClipAsset.fromClip) {
            Wick.ClipAsset.fromClip(clip, proj, (asset) => { proj.addAsset(asset); if (proj.projectDidChange) proj.projectDidChange(); showToast('Saved "' + (clip.identifier || "Clip") + '" to Library!'); });
          }
        };
        const listEl = box.querySelector("#wa-fp-list"), fpBtn = box.querySelector("#wa-toggle-fp-btn");
        if (listEl && st.pickerOpen) renderThumbsInto(clip, listEl, (t) => renderThumbsInto(t, listEl));
        if (fpBtn && listEl) fpBtn.onclick = () => { st.pickerOpen = !st.pickerOpen; listEl.style.display = st.pickerOpen ? "flex" : "none"; if (st.pickerOpen) renderThumbsInto(clip, listEl, (t) => renderThumbsInto(t, listEl)); };
      }
    };
    const hideNativeFP=()=>{const insp=document.querySelector(".inspector");if(!insp)return;insp.querySelectorAll("button").forEach(b=>{if(b.id!=="wa-toggle-fp-btn"&&/frame\s*picker/i.test(b.textContent||"")){const box=b.closest(".inspector-item")||b.parentElement;if(box&&!box.classList.contains("wa-inspector-group"))box.style.display="none";}});insp.querySelectorAll("select").forEach(sel=>{if(sel.id!=="wa-parent-sel"){const opts=Array.from(sel.options).map(o=>o.value.toLowerCase());if(opts.includes("freeform")&&opts.includes("uniform")){const row=sel.closest(".inspector-item")||sel.parentElement;if(row)row.style.display="none";}}});};new MutationObserver(()=>{hideNativeFP();syncDOM();}).observe(document.body, { childList: true, subtree: true });
    const matchNativeStyles=()=>{const refSel=document.querySelector(".inspector select:not(#wa-parent-sel)"),mySel=document.getElementById("wa-parent-sel");if(refSel&&mySel&&!mySel.dataset.styled){const cs=getComputedStyle(refSel);mySel.style.cssText="width:100%;height:"+cs.height+";background:"+cs.backgroundColor+";color:"+cs.color+";border:"+cs.border+";border-radius:"+cs.borderRadius+";font-family:"+cs.fontFamily+";font-size:"+cs.fontSize+";padding:"+cs.padding+";margin-top:4px;";mySel.dataset.styled="1";}const refBtn=Array.from(document.querySelectorAll(".inspector button")).find(b=>!b.id.startsWith("wa-")&&b.offsetParent);document.querySelectorAll(".wa-green-btn").forEach(btn=>{if(refBtn&&!btn.dataset.styled){const bs=getComputedStyle(refBtn);btn.style.fontFamily=bs.fontFamily;btn.style.fontSize=bs.fontSize;btn.style.borderRadius=bs.borderRadius;btn.style.height=bs.height;btn.dataset.styled="1";}});};setInterval(()=>{hideNativeFP();syncDOM();matchNativeStyles();}, 300);
    }

  const boot = setInterval(() => { if (window.Wick && getProject()) { clearInterval(boot); startEngine(); startUI(); } }, 250);
})(typeof this !== "undefined" ? this : null);
