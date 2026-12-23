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
    if (cacheKey && out && out.length) {
      out.forEach((it, idx) => {
        const k = cacheKey + ":" + (it.number || it.frame || (idx + 1));
        if (it.src && it.src.length > 80 && !it.src.includes("0 0 60 60")) window.__waSvgMemo[k] = it.src;
        else if (window.__waSvgMemo[k]) it.src = window.__waSvgMemo[k];
      });
    }
    return out;
  }

  function startEngine() {
    window.addEventListener("keydown", e => { if (e.key === "Shift") localStorage.setItem("WickDreamsUniformTransform", "true"); }, true);
  window.addEventListener("keyup", e => { if (e.key === "Shift") localStorage.setItem("WickDreamsUniformTransform", st.scaleMode === "uniform" ? "true" : "false"); }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "q" || e.key === "Q" || e.key === "Alt" || e.key === "Control" || e.key === "Meta") {
      window.__waSkewShortcut = false;
    }
    if (e.key === "Shift") localStorage.setItem("WickDreamsUniformTransform", st.scaleMode === "uniform" ? "true" : "false");
  }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "Control" || e.key === "Meta" || e.key === "Alt") {
      window.__waSkewShortcut = false;
    }
    if (e.key === "Shift") {
      localStorage.setItem("WickDreamsUniformTransform", st.scaleMode === "uniform" ? "true" : "false");
    }
  }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "Control" || e.key === "Meta" || e.key === "Alt") window.__waSkewShortcut = false;
  }, true);


  
  window.addEventListener("beforeunload", e => { e.preventDefault(); e.returnValue = ""; });
    

    if (window.Wick && Wick.Frame && Wick.Frame.prototype.createTween && !Wick.Frame.prototype._waTweenHooked) {
      Wick.Frame.prototype._waTweenHooked = true;
      const origCreateTween = Wick.Frame.prototype.createTween;
      Wick.Frame.prototype.createTween = function () {
        const pLayer = this.parent, tl = this.parentTimeline, pos = tl && tl.playheadPosition;
        const res = origCreateTween.apply(this, arguments);
        if (!this._waTweening && pLayer && tl && tl.layers && pos) {
          const getRootParent = (uid) => { let cur = uid, seen = new Set(); while (cur && !seen.has(cur)) { seen.add(cur); const nxt = localStorage.getItem("wa_parent_" + cur); if (!nxt || nxt === "none") break; cur = nxt; } return cur; };
          const groupRoot = getRootParent(pLayer.uuid);
          tl.layers.forEach(cl => {
            if (cl === pLayer || cl.locked || cl.name === "WickDreamsAddon") return;
            if (getRootParent(cl.uuid) === groupRoot) {
              const cf = cl.getFrameAtPlayheadPosition ? cl.getFrameAtPlayheadPosition(pos) : cl.activeFrame;
              if (cf && cf.createTween) {
                cf._waTweening = true;
                try { cf.createTween(); } finally { cf._waTweening = false; }
              }
            }
          });
        }
        return res;
      };
    }
    if (window.Wick && Wick.Frame && Wick.Frame.prototype.cut) {
      const origCut = Wick.Frame.prototype.cut;
      Wick.Frame.prototype.cut = function () {
        const pLayer = this.parent, tl = this.parentTimeline, pos = tl && tl.playheadPosition;
        const res = origCut.apply(this, arguments);
        if (!this._waCutting && pLayer && tl && tl.layers && pos) {
          const pD=new Map();tl.layers.forEach(pl=>{const pf=pl.activeFrame,po=pf&&((pf.clips&&pf.clips[0])||(pf.paths&&pf.paths[0])||(pf.images&&pf.images[0]));if(!po){pl._waPrev=null;return;}const cur={x:po.x||0,y:po.y||0,r:po.rotation||0,sx:po.scaleX||1,sy:po.scaleY||1,f:pf.uuid},prv=pl._waPrev;pl._waPrev=cur;if(!prv||prv.f!==cur.f)return;const dx=cur.x-prv.x,dy=cur.y-prv.y,dr=cur.r-prv.r,dsx=prv.sx?cur.sx/prv.sx:1,dsy=prv.sy?cur.sy/prv.sy:1;if(Math.abs(dx)+Math.abs(dy)+Math.abs(dr)+Math.abs(dsx-1)+Math.abs(dsy-1)>0.0001)pD.set(pl.uuid,{prv,cur,dx,dy,dr,dsx,dsy});});tl.layers.forEach(cl => {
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
                      ch.strokeColor = "#54B948";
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
    if (!document.getElementById("wa-clean-css")) {
      const s = document.createElement("style"); s.id = "wa-clean-css";
      s.textContent = ".editor-settings-body,.editor-settings-modal-body,.settings-modal-body,.inspector-content,.asset-library,.wa-fp-list,.wa-desktop-fp-pane{overflow-y:auto!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;}.editor-settings-body,.editor-settings-modal-body,.settings-modal-body{max-height:60vh!important;padding-bottom:20px!important;}.wa-dark-select{min-height:38px!important;touch-action:manipulation!important;}.editor-settings-group{margin-top:8px!important;display:flex!important;flex-flow:column!important;width:100%!important;height:auto!important;min-height:0!important;color:#FFFFFF!important;font-family:'Nunito Sans',sans-serif!important;}.editor-settings-group-title{font-size:20px!important;color:#CCCCCC!important;font-family:'Nunito Sans',sans-serif!important;}.editor-settings-row{height:40px!important;color:#FFFFFF!important;margin-top:15px!important;display:flex!important;align-items:center!important;justify-content:space-between!important;font-size:16px!important;font-family:'Nunito Sans',sans-serif!important;}.editor-settings-row span{color:#FFFFFF!important;font-size:16px!important;}.editor-settings-checkbox{min-width:20px!important;min-height:20px!important;width:20px!important;height:20px!important;}.wa-green-btn{width:100%!important;height:36px!important;background-color:#54B948!important;color:#FFFFFF!important;border:none!important;border-radius:4px!important;font-family:'Nunito Sans',sans-serif!important;font-size:16px!important;font-weight:400!important;cursor:pointer;margin-bottom:8px;}.wa-green-btn:hover{background-color:#65CC58!important;}.wa-orange-btn{background-color:#E67E22!important;}.wa-orange-btn:hover{background-color:#F39C12!important;}.wa-dark-select{width:100%!important;height:34px!important;background-color:#262626!important;color:#FFFFFF!important;border:1px solid #3C3C3C!important;border-radius:4px!important;padding:0 10px!important;font-family:'Nunito Sans',sans-serif!important;font-size:15px!important;margin-top:4px;cursor:pointer;}.wa-fp-list{display:flex;flex-direction:column;gap:2px;max-height:240px;overflow-y:auto;margin-top:6px;margin-bottom:6px;background:transparent;}.wa-fp-row{display:flex;flex-direction:row;justify-content:flex-start;align-items:center;width:100%;background-color:transparent;border:none;padding:2px 4px;cursor:pointer;color:#FFFFFF!important;font-family:'Nunito Sans',sans-serif!important;font-size:15px!important;text-align:left;}.wa-fp-row:hover{background-color:rgba(0,0,0,0.1);}.wa-fp-row.active{background-color:#426180;}.wa-fp-row.active:hover{background-color:rgba(66,97,128,0.8);}.wa-desktop-tabs{display:flex;flex-direction:row;background:#181818;border-bottom:2px solid #141414;height:34px;flex-shrink:0;position:relative;z-index:50;pointer-events:auto;}.wa-desktop-tab{flex:1;background:transparent;border:none;border-right:1px solid #2B2B2B;color:#AAAAAA;font-family:'Nunito Sans',sans-serif;font-size:14px;cursor:pointer;white-space:nowrap;padding:0 6px;outline:none!important;}*:focus,*:focus-visible,button:focus,input:focus,select:focus,div:focus{outline:none!important;box-shadow:none!important;}.wa-desktop-tab.active{background:#232323;color:#378EF0;border-bottom:2px solid #378EF0;}.wa-clip-hidden{display:none!important;}.wick-frame-picker-button-container{width:100%;min-height:180px;height:100%;position:relative;}.wick-frame-picker-disabled{position:absolute;top:0;left:0;width:100%;height:100%;padding:12px 8px;display:flex;align-items:flex-start;justify-content:center;text-align:center;background-color:rgba(48,48,48,0.55);color:#FFFFFF!important;font-family:'Nunito Sans',sans-serif!important;font-size:16px!important;line-height:1.35;box-sizing:border-box;z-index:10;}.inspector button[id*='frame-picker' i],.inspector [class*='frame-picker' i]:not(.wa-fp-list):not(.wa-fp-row){display:none!important;}";
      document.head.appendChild(s); document.body.classList.toggle("wa-toonsquid-frames", Boolean(st.toonSquidFrames));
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
          botG.innerHTML = "<div class=\"editor-settings-row\"><span>Hide Clip Blue Borders</span><input type=\"checkbox\" class=\"wick-checkbox editor-settings-checkbox\" id=\"wa-borders-chk\" " + (st.hideBorders ? "checked" : "") + "/></div>";
          parent.appendChild(botG);
          botG.querySelector("#wa-borders-chk").onchange = (e) => { st.hideBorders = e.target.checked; localStorage.setItem("wa_hide_borders", String(st.hideBorders)); const p = getProject(); if (p && p.view) p.view.render(); };
          botG.querySelector("#wa-ram-chk").onchange = (e) => { st.autoRAM = e.target.checked; localStorage.setItem("wa_auto_ram", String(st.autoRAM)); };
        }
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
              });
            }
            proj._waGroupUUID = clip.uuid;
            proj.selection.clear();
            proj.selection.select(clip);
            ch.forEach(ci => proj.selection.select(ci));
            if (pLay && tl) { tl.activeLayer = pLay; if (proj.selection) proj.selection._activeLayer = pLay; }
            if (proj.projectDidChange) proj.projectDidChange();
            if (proj.guiElement && proj.guiElement.draw) proj.guiElement.draw();
            if (proj.view) proj.view.render();
            grpBtn.textContent = "Exit Group Edit";
            grpBtn.classList.add("wa-orange-btn");
            showToast("Group Edit active — moving connected rig together");
          }
        };
        const saveBtnEl = box.querySelector("#wa-save-clip-btn"); if (saveBtnEl) saveBtnEl.onclick = () => {
          if (window.Wick && Wick.ClipAsset && Wick.ClipAsset.fromClip) {
            Wick.ClipAsset.fromClip(clip, proj, (asset) => {
              if (asset && !asset.name) asset.name = (clip.identifier || "Clip") + ".wickobj";
              proj.addAsset(asset);
              if (proj.projectDidChange) proj.projectDidChange();
              if (proj.view && proj.view.render) proj.view.render();
              const forceReactRefresh = () => {
                const targets = [document.querySelector(".asset-library"), document.getElementById("root"), document.body];
                for (const el of targets) {
                  if (!el) continue;
                  const fk = Object.keys(el).find(k => k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance"));
                  let node = fk && el[fk];
                  while (node) {
                    if (node.stateNode && typeof node.stateNode.forceUpdate === "function") {
                      try { node.stateNode.forceUpdate(); } catch (e) {}
                    }
                    if (node.stateNode && typeof node.stateNode.projectDidChange === "function") {
                      try { node.stateNode.projectDidChange(); } catch (e) {}
                    }
                    node = node.return;
                  }
                }
              };
              forceReactRefresh();
              setTimeout(forceReactRefresh, 50);
              const libBtn = document.querySelector(".wa-desktop-tab[data-tab='library']");
              if (libBtn && st.desktopTab === "library") libBtn.click();
              showToast('Saved "' + (clip.identifier || "Clip") + '" to Library!');
            });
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

  const boot = setInterval(() => { if (window.Wick && getProject()) { try { const p = getProject(); if (p && p.root && p.root.timeline && p.root.timeline.layers) { p.root.timeline.layers.filter(l => l && l.name === "WickDreamsAddon").forEach(l => { l.locked = false; l.hidden = false; l.remove(); }); } } catch (e) {} clearInterval(boot); try { const desc = Object.getOwnPropertyDescriptor(Wick.Project.prototype, "focus"); if (desc && desc.set && !desc.set._waGuarded) { const origSet = desc.set; const guardedSet = function(v) { if (!v && this.root) v = this.root; return origSet.call(this, v); }; guardedSet._waGuarded = true; Object.defineProperty(Wick.Project.prototype, "focus", { get: desc.get, set: guardedSet, configurable: true }); } } catch (e) {} startEngine(); /* disabled full addon UI */ } }, 250);
})(typeof this !== "undefined" ? this : null);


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
        a.style.cssText = "display:inline-flex;align-items:center;margin-left:8px;padding:4px 10px;background:#54B948;color:#fff;font-size:12px;font-weight:700;border-radius:4px;text-decoration:none;white-space:nowrap";
        tl.appendChild(a);
      }
    }
    document.querySelectorAll(".inspector-item, [class*='inspector']").forEach(el => {
      if (el.textContent && el.textContent.trim().startsWith("Layer Parent:") && !el.closest(".wa-layer-connector-box")) el.style.display = "none";
      if (el.tagName === "BUTTON" && el.textContent && el.textContent.trim() === "Save to Clip Library" && !el.classList.contains("wa-green-btn")) el.style.display = "none";
    });
  } catch (e) {}
}, 150);
(function(){
  if (window.__wdRigBoxLoop) return;
  window.__wdRigBoxLoop = 1;
  const st = document.createElement("style");
  st.textContent = ".wd-rig-box{display:flex;flex-direction:column;gap:6px;padding:8px 8px 4px}.wd-rig-btn{width:100%;height:28px;font-size:13px;font-weight:700;color:#fff;background:#54B948;border:none;border-radius:3px;cursor:pointer}.wd-rig-btn:hover{background:#65CC58}.wd-rig-btn.on{background:#E67E22}.wd-rig-row{display:flex;align-items:center;gap:8px}.wd-rig-row span{color:#fff;font-size:14px;font-weight:700;white-space:nowrap}.wd-rig-row select{flex:1;min-width:0;padding:5px 8px;font-size:14px;background:#141414;color:#fff;border:1px solid #353535;border-radius:4px}";
  document.head.appendChild(st);
  setInterval(() => {
    try {
      const p = window.project || (window.editor && window.editor.project);
      if (!p || !p.activeTimeline || !p.activeLayer) return;
      const L = p.activeTimeline.layers || [], cur = p.activeLayer;
      const insp = document.querySelector(".inspector,.inspector-panel,[class*='inspector-body']");
      if (!insp) return;
      insp.querySelectorAll(".inspector-item,div").forEach(el => {
        if (el.children.length <= 2 && el.textContent && el.textContent.trim().startsWith("Layer Parent:") && !el.closest("#wd-rig-box")) el.style.display = "none";
      });
      let box = document.getElementById("wd-rig-box");
      if (!box) {
        box = document.createElement("div");
        box.id = "wd-rig-box";
        box.className = "wd-rig-box";
        box.innerHTML = '<button type="button" id="wd-sp-btn" class="wd-rig-btn">Split Frames</button><button type="button" id="wd-ge-btn" class="wd-rig-btn">Group Edit</button><div class="wd-rig-row"><span>Layer Connector:</span><select id="wd-lc-sel"></select></div>';
        insp.prepend(box);
        document.getElementById("wd-sp-btn").onclick = () => {
          const pos = p.activeTimeline.playheadPosition, T = [], col = l => { if (!l || T.includes(l)) return; T.push(l); L.filter(x => x.parentLayerUUID === l.uuid).forEach(col); };
          col(cur);
          T.forEach(lay => {
            const fr = lay.getFrameAtPlayheadPosition && lay.getFrameAtPlayheadPosition(pos);
            if (!fr) return;
            if (fr.start < pos && fr.end >= pos && typeof fr.cut === "function") fr.cut(pos);
            else if (fr.start === pos && typeof fr.clone === "function") { const cl = fr.clone(); cl.start = pos + 1; cl.end = Math.max(pos + 1, fr.end + 1); fr.end = pos; lay.addFrame(cl); }
          });
          if (p.guiElement && p.guiElement.draw) p.guiElement.draw();
          if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
        };
        document.getElementById("wd-ge-btn").onclick = () => {
          window.__wdGE = !window.__wdGE;
          p.selection.clear();
          if (!window.__wdGE) { p.selection.select(cur); }
          else {
            let r = cur; while (r && r.parentLayerUUID) { const par = L.find(x => x.uuid === r.parentLayerUUID); if (!par || par === r) break; r = par; }
            const fam = [], col = l => { if (!l || fam.includes(l)) return; fam.push(l); L.filter(x => x.parentLayerUUID === l.uuid).forEach(col); };
            col(r); if (r && r.activate) r.activate();
            const pos = p.activeTimeline.playheadPosition;
            fam.forEach(lay => { const fr = lay.getFrameAtPlayheadPosition && lay.getFrameAtPlayheadPosition(pos); if (fr) { (fr.clips||[]).forEach(c=>p.selection.select(c)); (fr.paths||[]).forEach(pa=>p.selection.select(pa)); (fr.images||[]).forEach(im=>p.selection.select(im)); } });
          }
          if (p.view && p.view.render) p.view.render();
          if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
        };
        document.getElementById("wd-lc-sel").onchange = e => {
          const t = L.find(x => x.uuid === e.target.value) || null;
          let c = t, cyc = false; while (c) { if (c === cur) { cyc = true; break; } c = L.find(x => x.uuid === c.parentLayerUUID) || null; }
          if (!cyc) { cur.parentLayerUUID = t ? t.uuid : null; if ("parentLayer" in cur) cur.parentLayer = t || null; }
          if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
        };
      }
      const hasKids = L.some(l => l.parentLayerUUID === cur.uuid), gb = document.getElementById("wd-ge-btn");
      if (gb) { gb.style.display = hasKids ? "block" : "none"; gb.textContent = window.__wdGE ? "Exit Group Edit" : "Group Edit"; gb.classList.toggle("on", Boolean(window.__wdGE)); }
      const sel = document.getElementById("wd-lc-sel");
      if (sel && document.activeElement !== sel) {
        const opts = '<option value="">None</option>' + L.filter(x => x !== cur).map(x => '<option value="' + x.uuid + '"' + (cur.parentLayerUUID === x.uuid ? ' selected' : '') + '>' + (x.name || 'Layer') + '</option>').join('');
        if (sel.innerHTML !== opts) sel.innerHTML = opts;
      }
    } catch (e) {}
  }, 100);
})();
