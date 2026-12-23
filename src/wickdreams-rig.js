(function(){
  if (window.__wdExactRig) return;
  window.__wdExactRig = 1;
  const st = document.createElement("style");
  st.textContent = ".wa-green-btn{background:#54B948!important;color:#fff!important;border:none!important;border-radius:3px!important;height:28px!important;font-size:13px!important;font-weight:600!important;cursor:pointer!important;width:100%!important;margin-bottom:6px!important}.wa-green-btn:hover{background:#65CC58!important}.wa-orange-btn{background:#E67E22!important;color:#fff!important;border:none!important;border-radius:3px!important;height:28px!important;font-size:13px!important;font-weight:600!important;cursor:pointer!important;width:100%!important;margin-bottom:6px!important}.wa-orange-btn:hover{background:#F39C12!important}.wa-parent-sel{flex:1;min-width:0;padding:5px 8px;font-size:14px;background:#141414;color:#fff;border:1px solid #353535;border-radius:4px}#wd-dl-addon{display:inline-flex;align-items:center;margin-left:8px;padding:4px 10px;background:#54B948;color:#fff;font-size:12px;font-weight:700;border-radius:4px;text-decoration:none;white-space:nowrap}";
  document.head.appendChild(st);
  const stObj = { hideBorders: false, followCam: false, autoRam: false, pushRightDock: false, desktopMode: "none" };
  const lastTransforms = new Map();
function getProject() {
    if (window.project && window.project.activeTimeline) return window.project;
    if (window.Wick && Wick.ObjectCache && Wick.ObjectCache.getAllObjects) {
      const allP = Wick.ObjectCache.getAllObjects().filter(o => o && o.classname === "Project"); const p = allP[allP.length - 1];
      if (p) { window.project = p; return p; }
    }
    return null;
  }

function showToast(msg){let t=document.getElementById("wa-toast");if(!t){t=document.createElement("div");t.id="wa-toast";t.className="Toastify__toast info-toast-background";t.style.cssText="position:fixed;top:44px;right:12px;z-index:99999;background-color:#323232;color:#FFFFFF;padding:12px 38px 12px 14px;border-radius:3px;font-family:'Nunito Sans',sans-serif;font-size:24px;font-weight:800;line-height:1.25;box-shadow:0 1px 10px 0 rgba(0,0,0,0.1),0 2px 15px 0 rgba(0,0,0,0.05);width:320px;min-height:64px;box-sizing:border-box;transform:translateX(120%);opacity:0;transition:transform 0.32s cubic-bezier(0.22,1,0.36,1),opacity 0.25s ease;";const x=document.createElement("button");x.type="button";x.textContent="×";x.style.cssText="position:absolute;top:4px;right:10px;background:transparent;border:none;color:#FFFFFF;font-family:'Nunito Sans',sans-serif;font-size:24px;font-weight:800;line-height:1;cursor:pointer;opacity:0.7;";x.onclick=()=>{t.style.transform="translateX(120%)";t.style.opacity="0";t.style.pointerEvents="none";};const txt=document.createElement("div");txt.id="wa-toast-txt";t.appendChild(x);t.appendChild(txt);document.body.appendChild(t);}t.querySelector("#wa-toast-txt").textContent=msg;t.style.pointerEvents="auto";requestAnimationFrame(()=>{t.style.transform="translateX(0)";t.style.opacity="1";});clearTimeout(t._tid);t._tid=setTimeout(()=>{t.style.transform="translateX(120%)";t.style.opacity="0";t.style.pointerEvents="none";},3000);}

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
      if (typeof syncRigUI === "function") syncRigUI();
    } catch (e) {}
  }, 100);
})();