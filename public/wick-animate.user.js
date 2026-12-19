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

  function startEngine() {

  window.__waSkewShortcut = false;
  window.addEventListener("keydown", e => {
    if (e.key === "q" || e.key === "Q" || e.key === "Alt" || e.key === "Control" || e.key === "Meta") {
      window.__waSkewShortcut = true;
      localStorage.setItem("wickAnimateMobileSkew", "true");
    }
    if (e.key === "Shift") localStorage.setItem("wickAnimateUniformTransform", "true");
  }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "q" || e.key === "Q" || e.key === "Alt" || e.key === "Control" || e.key === "Meta") {
      window.__waSkewShortcut = false;
      localStorage.setItem("wickAnimateMobileSkew", st.scaleMode === "skew" ? "true" : "false");
    }
    if (e.key === "Shift") localStorage.setItem("wickAnimateUniformTransform", st.scaleMode === "uniform" ? "true" : "false");
  }, true);
  window.addEventListener("keyup", e => {
    if (e.key === "Control" || e.key === "Meta" || e.key === "Alt") {
      window.__waSkewShortcut = false;
      localStorage.setItem("wickAnimateMobileSkew", st.scaleMode === "skew" ? "true" : "false");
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
          const pScope = proj.view && proj.view.paper;
          if (pScope && pScope.view && !pScope.view.__waSkewViewHooked) {
            pScope.view.__waSkewViewHooked = true;
            let skStart = null, skLast = { x: 0, y: 0 }, skCenter = null, skBounds = null, skBase = null, skGhost = null;

            const shearSegments = (it, c, sx, sy) => {
              if (!it || !c) return;
              if (it.segments && it.segments.length > 0) {
                it.segments.forEach(seg => {
                  const dx = seg.point.x - c.x, dy = seg.point.y - c.y;
                  seg.point.x = c.x + dx + sx * dy;
                  seg.point.y = c.y + dy + sy * dx;
                  if (seg.handleIn) { const hx = seg.handleIn.x, hy = seg.handleIn.y; seg.handleIn.x = hx + sx * hy; seg.handleIn.y = hy + sy * hx; }
                  if (seg.handleOut) { const hx = seg.handleOut.x, hy = seg.handleOut.y; seg.handleOut.x = hx + sx * hy; seg.handleOut.y = hy + sy * hx; }
                });
              }
              if (it.children) it.children.forEach(ch => shearSegments(ch, c, sx, sy));
            };

            pScope.view.on("mousedown", e => {
              skStart = null;
              if (skGhost) { try { skGhost.remove(); } catch (err) {} skGhost = null; }
              if (!window.__waSkewShortcut && st.scaleMode !== "skew") return;
              if (!proj.selection || proj.selection.numObjects === 0 || !e || !e.point) return;
              const first = proj.selection.getSelectedObjects()[0];
              const vIt = first && first.view && first.view.item;
              if (!vIt || !vIt.bounds) return;

              skStart = e.point.clone();
              skLast = { x: 0, y: 0 };
              skCenter = vIt.bounds.center.clone();
              skBounds = { w: Math.max(20, vIt.bounds.width), h: Math.max(20, vIt.bounds.height), rect: vIt.bounds.clone() };
              skBase = { x: first.x || 0, y: first.y || 0, sx: first.scaleX || 1, sy: first.scaleY || 1 };

              // Build live translucent blue wireframe ghost preview
              skGhost = new pScope.Group();
              const box = new pScope.Path.Rectangle(skBounds.rect);
              box.strokeColor = "#3b82f6";
              box.strokeWidth = 1.5;
              box.dashArray = [5, 4];
              box.fillColor = new pScope.Color(0.23, 0.51, 0.96, 0.08);
              skGhost.addChild(box);

              proj.selection.getSelectedObjects().forEach(o => {
                const it = o && o.view && o.view.item;
                if (it && it.clone) {
                  const cl = it.clone({ insert: false });
                  cl.opacity = 0.55;
                  const tintWire = (node) => {
                    if (!node) return;
                    if (node.strokeColor) node.strokeColor = "#3b82f6";
                    if (node.children) node.children.forEach(tintWire);
                  };
                  tintWire(cl);
                  skGhost.addChild(cl);
                }
              });
            });

            pScope.view.on("mousedrag", e => {
              if (!skStart || !e || !e.point || !proj.selection || proj.selection.numObjects === 0) return;
              const first = proj.selection.getSelectedObjects()[0];
              if (skBase && first) {
                first.x = skBase.x; first.y = skBase.y; first.scaleX = skBase.sx; first.scaleY = skBase.sy;
              }
              const d = e.point.subtract(skStart);
              const horiz = Math.abs(d.x) >= Math.abs(d.y);
              const shX = horiz ? -(d.x / skBounds.h) : 0;
              const shY = !horiz ? -(d.y / skBounds.w) : 0;
              const stepX = shX - skLast.x;
              const stepY = shY - skLast.y;
              if (Math.abs(stepX) < 1e-4 && Math.abs(stepY) < 1e-4) return;
              skLast = { x: shX, y: shY };

              // Update live shadow/ghost preview while dragging
              if (skGhost) {
                shearSegments(skGhost, skCenter, stepX, stepY);
              }
            });

            pScope.view.on("mouseup", () => {
              if (!skStart) return;
              const finalX = skLast.x, finalY = skLast.y;
              const c = skCenter;
              skStart = null;
              if (skGhost) { try { skGhost.remove(); } catch (err) {} skGhost = null; }

              if (Math.abs(finalX) > 1e-4 || Math.abs(finalY) > 1e-4) {
                const bakeObj = (wObj, isInsideClip) => {
                  if (!wObj) return;
                  const isClip = !!(wObj.timeline && wObj.timeline.layers);
                  if (!isClip) {
                    const targetPath = wObj.path || (wObj.view && wObj.view.item);
                    const center = isInsideClip
                      ? (targetPath && targetPath.bounds ? targetPath.bounds.center : { x: 0, y: 0 })
                      : c;
                    if (wObj.path) shearSegments(wObj.path, center, finalX, finalY);
                    if (wObj.view && wObj.view.item && wObj.view.item !== wObj.path) shearSegments(wObj.view.item, center, finalX, finalY);
                    const srcIt = wObj.path || (wObj.view && wObj.view.item);
                    if (srcIt && srcIt.exportJSON) wObj.json = srcIt.exportJSON({ asString: false });
                    if (wObj.view && wObj.view.render) wObj.view.render();
                  } else {
                    const clipCenter = (wObj.view && wObj.view.item && wObj.view.item.bounds)
                      ? wObj.view.item.bounds.center
                      : { x: 0, y: 0 };
                    wObj.timeline.layers.forEach(ly => {
                      const frames = (ly.frames && ly.frames.length) ? ly.frames : (ly.activeFrame ? [ly.activeFrame] : []);
                      frames.forEach(fr => {
                        [].concat(fr.paths || [], fr.clips || []).forEach(child => {
                          if (child && child.path) {
                            shearSegments(child.path, clipCenter, finalX, finalY);
                            if (child.path.exportJSON) child.json = child.path.exportJSON({ asString: false });
                          }
                          bakeObj(child, true);
                        });
                      });
                    });
                    if (wObj.view && wObj.view.render) wObj.view.render();
                  }
                };

                proj.selection.getSelectedObjects().forEach((o, idx) => {
                  if (!o) return;
                  if (skBase && idx === 0) {
                    o.x = skBase.x; o.y = skBase.y; o.scaleX = skBase.sx; o.scaleY = skBase.sy;
                  }
                  bakeObj(o, false);
                });
                if (proj.view) proj.view.render();
              }
            });
          }

          

          

          

          

          

          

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
          botG.innerHTML = "<div class=\"editor-settings-row\" style=\"display:flex;align-items:center;justify-content:space-between;margin-top:8px;\"><span>Hide Clip Blue Borders</span><input type=\"checkbox\" class=\"wick-checkbox\" id=\"wa-borders-chk\" " + (st.hideBorders ? "checked" : "") + "/></div>";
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
        box.innerHTML = "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-save-clip-btn\">Save to Clip Library</button>" + (showFPBtn ? "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-toggle-fp-btn\">Toggle Frame Picker</button><div class=\"wa-fp-list\" id=\"wa-fp-list\" style=\"display:" + (st.pickerOpen ? "flex" : "none") + ";\"></div>" : "") + "<div style=\"text-align:center;font-size:12px;color:#CCC;margin-top:4px;font-weight:700;\">Layer Parent:</div><select class=\"wa-dark-select\" id=\"wa-parent-sel\">" + opts + "</select><div style=\"text-align:center;font-size:12px;color:#CCC;margin-top:6px;font-weight:700;\">Scale Mode:</div><select class=\"wa-dark-select\" id=\"wa-scale-mode-sel\"><option value=\"freeform\" " + (st.scaleMode === "freeform" ? "selected" : "") + ">Freeform</option><option value=\"uniform\" " + (st.scaleMode === "uniform" ? "selected" : "") + ">Uniform</option><option value=\"skew\" " + (st.scaleMode === "skew" ? "selected" : "") + ">Skew</option></select>";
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
