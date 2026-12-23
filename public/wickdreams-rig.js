(function(){
  if (window.__wdExactRigLoaded) return;
  window.__wdExactRigLoaded = 1;
  const st = document.createElement("style");
  st.textContent = ".wa-green-btn{background:#54B948!important;color:#fff!important;border:none!important;border-radius:3px!important;height:28px!important;font-size:13px!important;font-weight:600!important;cursor:pointer!important;width:100%!important;margin-bottom:6px!important}.wa-green-btn:hover{background:#65CC58!important}.wa-orange-btn{background:#E67E22!important;color:#fff!important;border:none!important;border-radius:3px!important;height:28px!important;font-size:13px!important;font-weight:600!important;cursor:pointer!important;width:100%!important;margin-bottom:6px!important}.wa-orange-btn:hover{background:#F39C12!important}.wa-parent-sel{flex:1;min-width:0;padding:5px 8px;font-size:14px;background:#141414;color:#fff;border:1px solid #353535;border-radius:4px}#wd-dl-addon{display:inline-flex;align-items:center;margin-left:8px;padding:4px 10px;background:#54B948;color:#fff;font-size:12px;font-weight:700;border-radius:4px;text-decoration:none;white-space:nowrap}";
  document.head.appendChild(st);
(function (clipSelf) {
  "use strict";
  if (clipSelf && clipSelf.project) {
    window.project = clipSelf.project;
    clipSelf.x = -99999; clipSelf.y = -99999; clipSelf.opacity = 0;
  }
  if (window.__waCleanAddon || (document.title && document.title.includes("Wick Dreams"))) return;
  window.__waCleanAddon = true;

  const st = {    
    hideBorders: localStorage.getItem("wa_hide_borders") === "true",  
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
    const cacheKey = clip && clip.timeline ? ((clip.identifier || "clip") + ":" + (clip.timeline.length || 1) + ":" + (clip.timeline.layers ? clip.timeline.layers.length : 1)) : null;
    window.__waSvgMemo = window.__waSvgMemo || {};
    try {
      if (clip && clip.timeline && clip.timeline.layers) {
        const origP = clip.timeline.playheadPosition;
        for (let fi = 1; fi <= (clip.timeline.length || 1); fi++) {
          clip.timeline.playheadPosition = fi;
          if (clip.view && clip.view.render) clip.view.render();
          (clip.timeline.layers || []).forEach(ly => {
            const fr = ly.getFrameAtPlayheadPosition ? ly.getFrameAtPlayheadPosition(fi) : ly.activeFrame;
            if (fr && fr.view && fr.view.render) fr.view.render();
          });
        }
        clip.timeline.playheadPosition = origP;
        if (clip.view && clip.view.render) clip.view.render();
      }
    } catch (e) {}
    if (!clip || !clip.timeline || !clip.timeline.layers) return [];
          (this.root.timeline.layers || []).forEach(l => { if (l.activeFrame && l.activeFrame.hasSound && l.activeFrame.playSound) l.activeFrame.playSound(); });
        }
      };
    }

    const tick = () => {
      try {
        const proj=getProject();if(st.toonSquidFrames&&window.paper&&Array.isArray(paper.projects)){try{const pp=proj&&proj.view&&proj.view.paper?proj.view.paper:paper.project,gp=paper.projects.find(x=>x&&x!==pp&&x.layers&&x.layers.length);if(gp){gp.layers.forEach(l=>l.children.forEach(it=>{if(!it||!it.data||it.data.wickType!=="frame"||!it.children)return;const r=it.children.find(c=>c&&c.bounds&&c.bounds.width>12&&c.bounds.height>12);if(!r)return;r.strokeColor=it.data.selected?"#378EF0":"rgba(255,255,255,0.28)";r.strokeWidth=it.data.selected?2:1.25;const wf=it.data.wickUUID&&window.Wick&&Wick.ObjectCache&&Wick.ObjectCache.getObjectByUUID(it.data.wickUUID);if(wf&&wf.contentful&&!it._waP&&r.bounds.width>=18){it._waP=1;try{const fo=(wf.clips&&wf.clips[0])||(wf.paths&&wf.paths[0])||(wf.images&&wf.images[0]),g=fo&&fo.view&&fo.view.group;if(g&&g.bounds&&g.bounds.width>0&&g.bounds.height>0){const url=g.rasterize({resolution:72,insert:false}).toDataURL(),pv=paper.project;gp.activate();const ras=new paper.Raster({source:url,position:r.bounds.center});ras.scale(Math.min((r.bounds.width-4)/g.bounds.width,(r.bounds.height-4)/g.bounds.height,1));it.addChild(ras);if(pv)pv.activate();}}catch(e){}}}));if(gp.view)gp.view.update();}}catch(e){}}
        if (st.toonSquidFrames && window.Wick && Wick.GUIElement && Wick.GUIElement.project) {
          try {
            const guiProj = Wick.GUIElement.project;
            (guiProj.layers || []).forEach(lay => {
              (lay.children || []).forEach(item => {
                if (!item || !item.data) return;
                // Restyle frame background rectangles into rounded ToonSquid pills
                if (item.data.wickType === "frame" && item.children) {
                  item.children.forEach(ch => {
                    if (ch instanceof paper.Path.Rectangle || (ch.segments && ch.segments.length === 4)) {
                      ch.strokeColor = item.data.selected ? "#378EF0" : "rgba(255,255,255,0.28)";
                      ch.strokeWidth = item.data.selected ? 2 : 1.25;
                    }
                    // Turn round keyframe dots into crisp white ToonSquid diamonds
                    if (ch instanceof paper.Shape.Circle || (ch.bounds && Math.abs(ch.bounds.width - ch.bounds.height) < 2 && ch.bounds.width >= 6 && ch.bounds.width <= 14)) {
                      if (!ch._waDiamond) {
                        ch._waDiamond = true;
                        ch.rotation = 45;
                        ch.scaling = new paper.Point(0.85, 0.85);
                      }
                      ch.fillColor = "#FFFFFF";
                      ch.strokeColor = "#1473E6";
                      ch.strokeWidth = 1.2;
                    }
                  });
                }
              });
            });
          } catch (e) {}
        }
         if (proj && proj.focus && proj.focus.identifier === "WickDreamsAddon") { proj.focus = proj.root; if (proj.view) proj.view.render(); }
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

          const selObjs = (proj.selection && proj.selection.getSelectedObjects && proj.selection.getSelectedObjects()) || [];
          }
      } catch (e) {}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }


  function startUI() {
    if (!document.body) { window.addEventListener("DOMContentLoaded", startUI, { once: true }); return; }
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

      const fpTabPane = rightPanel && rightPanel.parentElement && rightPanel.parentElement.querySelector(".wa-desktop-fp-pane");
      if (fpTabPane && st.desktopTab === "framepicker") {
        const s0 = (proj && proj.selection && proj.selection.getSelectedObjects()) || [];
        const c0 = Array.isArray(s0) && s0.length >= 1 ? (s0.find(x => x && x.classname === "Clip") || null) : null;
        const fpKey = c0 ? (c0.uuid + ":" + c0.animationType + ":" + c0.singleFrameNumber + ":" + (c0.timeline ? c0.timeline.length : 0)) : "none";
        if (fpTabPane.dataset.fpKey !== fpKey) {
          fpTabPane.dataset.fpKey = fpKey;
          if (!c0) { fpTabPane.innerHTML = "<div style=\"color:#aaa;text-align:center;padding:24px 8px;\">Select a Clip on the stage to pick frames.</div>"; }
          else { fpTabPane.innerHTML = "<div class=\"wa-fp-list\" style=\"max-height:none;\"></div>"; renderThumbsInto(c0, fpTabPane.querySelector(".wa-fp-list"), () => { fpTabPane.dataset.fpKey = ""; }); }
        }
      }
      const insp = document.querySelector(".inspector .inspector-content");
      const sel = (proj && proj.selection && proj.selection.getSelectedObjects && proj.selection.getSelectedObjects()) || [];
      const layers = (proj && proj.activeTimeline && proj.activeTimeline.layers) || [];
      if (proj && proj._waGroupUUID && !sel.some(x => x && x.uuid === proj._waGroupUUID)) { proj._waGroupUUID = null; }
      const tEl = document.querySelector(".inspector .inspector-title") || document.querySelector(".inspector > div:first-child");
      const tStr = tEl ? (tEl.innerText || tEl.textContent || "").replace(/\s+/g, " ").trim() : "";
      const isMultiClip = /multi/i.test(tStr) || sel.length > 1;
      const clip = sel.find(x => {
        if (!x || x.classname !== "Clip") return false;
        const l = x.parentLayer || (x.parent && x.parent.parent);
        return l && layers.some(cl => (localStorage.getItem("wa_parent_" + cl.uuid) || cl.parentLayerUUID) === l.uuid);
      }) || sel.find(x => x && x.classname === "Clip") || null;
      const validClipView = Boolean(insp && clip && /clip/i.test(tStr) && (insp.querySelectorAll("input").length > 0 || isMultiClip));
      if (!validClipView) {
        document.querySelectorAll(".wa-inspector-group").forEach(el => el.remove());
        return;
      }
      const wantKey = clip.uuid + ":" + (isMultiClip ? "m" : "s") + ":" + (proj._waSoloUUID === clip.uuid ? "1" : "0");
      document.querySelectorAll(".wa-inspector-group").forEach(el => {
        if (el.dataset.clipUuid !== wantKey) el.remove();
      });
      if (!insp.querySelector(".wa-inspector-group")) {
        const box = document.createElement("div"); box.className = "inspector-item wa-inspector-group"; box.dataset.clipUuid = wantKey;
        box.style.cssText = "padding:8px 10px;border-bottom:3px solid #141414;";
        const curLayer = clip.parentLayer || (clip.parent && clip.parent.parent);
        const hasChildren = Boolean(curLayer && layers.some(l => l !== curLayer && (localStorage.getItem("wa_parent_" + l.uuid) || l.parentLayerUUID) === curLayer.uuid));
        const curParentUUID = curLayer ? (localStorage.getItem("wa_parent_" + curLayer.uuid) || curLayer.parentLayerUUID || "") : "";
        const opts = "<option value=\"\">None</option>" + layers.filter(l => l !== curLayer && l.name !== "WickDreamsAddon" && l.activeFrame && l.activeFrame.clips && l.activeFrame.clips.length > 0).map(l => {
          const idx = layers.indexOf(l) + 1;
          const dup = layers.filter(x => (x.name || "Layer") === (l.name || "Layer")).length > 1;
          const lbl = (dup ? "#" + idx + " " : "") + (l.name || "Layer");
          return "<option value=\"" + l.uuid + "\" " + (curParentUUID === l.uuid ? "selected" : "") + ">" + lbl + "</option>";
        }).join("");
        const groupActive = proj._waGroupUUID === clip.uuid;
        box.innerHTML = "<button type=\"button\" class=\"action-button action-button-green wa-green-btn\" id=\"wa-split-frames-btn\">Split Frames</button>"
          + (!isMultiClip ? "<button type=\"button\" class=\"action-button action-button-green wa-green-btn\" id=\"wa-save-clip-btn\">Save Clip to Library</button>" : "")
          + (hasChildren ? "<button type=\"button\" class=\"action-button action-button-green wa-green-btn" + (groupActive ? " wa-orange-btn" : "") + "\" id=\"wa-group-edit-btn\">" + (groupActive ? "Exit Group Edit" : "Group Edit") + "</button>" : "")
          + (!isMultiClip ? "<div style=\"text-align:center;font-size:15px;color:#FFFFFF;margin-top:6px;margin-bottom:4px;font-weight:700;\">Layer Connector:</div><select class=\"wick-select wa-dark-select\" id=\"wa-parent-sel\">" + opts + "</select>" : "");
        insp.insertBefore(box, insp.firstChild);
        const pSelEl = box.querySelector("#wa-parent-sel"); if (pSelEl) pSelEl.onchange = (e) => {
          if (!curLayer) return;
          const v = e.target.value || "";
          curLayer.parentLayerUUID = v || null;
          localStorage.setItem("wa_parent_" + curLayer.uuid, v || "none");
          const pName = (layers.find(x => x.uuid === v) || {}).name || "None";
          showToast(v ? ("Connected " + (curLayer.name || "Layer") + " to " + pName) : ("Disconnected " + (curLayer.name || "Layer")));
        };
        box.querySelector("#wa-split-frames-btn").onclick = () => { const p = getProject(), tl = p && p.activeTimeline, pos = tl && tl.playheadPosition; if (!tl || !pos) return; const sel = p.selection && p.selection.getSelectedObjects && p.selection.getSelectedObjects(); let targetLayer = tl.activeLayer || (Array.isArray(sel) && sel[0] && (sel[0].classname === "Layer" ? sel[0] : (sel[0].parentLayer || sel[0].parent))); if (targetLayer) { let cur = targetLayer.uuid, seen = new Set(); while (cur && !seen.has(cur)) { seen.add(cur); const nxt = localStorage.getItem("wa_parent_" + cur); if (!nxt || nxt === "none") break; cur = nxt; } const rootL = tl.layers.find(x => x.uuid === cur); if (rootL) targetLayer = rootL; } if (!targetLayer || targetLayer.locked || targetLayer.name === "WickDreamsAddon") return; const f = targetLayer.getFrameAtPlayheadPosition ? targetLayer.getFrameAtPlayheadPosition(pos) : targetLayer.activeFrame; if (f && f.length > 1 && f.inPosition(pos)) { f.cut(); const nf = targetLayer.getFrameAtPlayheadPosition ? targetLayer.getFrameAtPlayheadPosition(pos) : null; if (nf && p.selection) { p.selection.clear(); p.selection.select(nf); } const refreshTimelineUI = () => { [document.querySelector(".timeline"), document.getElementById("root"), document.body].forEach(el => { if (!el) return; const fk = Object.keys(el).find(k => k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance")); let n = fk && el[fk]; while (n) { if (n.stateNode) { if (typeof n.stateNode.projectDidChange === "function") try { n.stateNode.projectDidChange(); } catch (e) {} if (typeof n.stateNode.forceUpdate === "function") try { n.stateNode.forceUpdate(); } catch (e) {} } n = n.return; } }); }; refreshTimelineUI(); if (p.projectDidChange) p.projectDidChange(); showToast("Split " + (targetLayer.name || "Layer") + " at frame " + pos); } else { showToast("Move playhead inside a multi-frame span to split"); } };
        const grpBtn = box.querySelector("#wa-group-edit-btn");
        if (grpBtn) grpBtn.onclick = () => {
          const tl = proj.activeTimeline, posNow = tl && tl.playheadPosition, pLay = clip.parentLayer || (clip.parent && clip.parent.parent);
          if (proj._waGroupUUID === clip.uuid) {
            proj._waGroupUUID = null;
            proj.selection.clear();
            proj.selection.select(clip);
            if (pLay && tl) { tl.activeLayer = pLay; if (proj.selection) proj.selection._activeLayer = pLay; }
            if (proj.projectDidChange) proj.projectDidChange();
            if (proj.guiElement && proj.guiElement.draw) proj.guiElement.draw();
            if (proj.view) proj.view.render();
            grpBtn.textContent = "Group Edit";
            grpBtn.classList.remove("wa-orange-btn");
            showToast("Group Edit off — parent layer selected");
          } else {
            const ch = [];
            if (tl && tl.layers && pLay) {
              tl.layers.forEach(cl => {
                const m = localStorage.getItem("wa_parent_" + cl.uuid) || cl.parentLayerUUID;
                if (m === pLay.uuid && !cl.locked && !cl.hidden && cl.name !== "WickDreamsAddon") {
                  const cf = cl.getFrameAtPlayheadPosition ? cl.getFrameAtPlayheadPosition(posNow) : cl.activeFrame;
                  if (cf && cf.clips && cf.clips.length) cf.clips.forEach(ci => { if (ci && ci.uuid !== clip.uuid) ch.push(ci); });
                }
  setInterval(() => {
    try {
      if (!document.getElementById("wd-dl-addon")) {
        const ab = document.querySelector("[class*='about'],[class*='logo'],[class*='menu-bar'] button,[class*='navigation'] button");
        const tl = (ab && ab.parentElement) || document.querySelector("[class*='menu-bar'],[class*='navigation'],header");
        if (tl) {
          const a = document.createElement("a");
          a.id = "wd-dl-addon";
          a.href = "./WickDreamsAddon.wickobj";
          a.download = "WickDreamsAddon.wickobj";
          a.textContent = "Download Addon Version!!";
          tl.appendChild(a);
        }
      }
      document.querySelectorAll(".inspector-item,div").forEach(el => {
        if (el.children.length <= 2 && el.textContent && el.textContent.trim().startsWith("Layer Parent:") && !el.closest(".wa-layer-connector-box")) el.style.display = "none";
      });
      if (typeof tick === "function") tick();
    } catch (e) {}
  }, 100);
})();