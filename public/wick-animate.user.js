(function (clipSelf) {
  'use strict';
  if (clipSelf && clipSelf.project) {
    window.project = clipSelf.project;
    clipSelf.x = -99999; clipSelf.y = -99999; clipSelf.opacity = 0;
  }
  if (window.__wickAnimateAddonLoaded) return;
  window.__wickAnimateAddonLoaded = true;

  const st = {
    hideBorders: localStorage.getItem('wa_hide_borders') === 'true',
    autoRAM: localStorage.getItem('wa_auto_ram') !== 'false',
    uniform: localStorage.getItem('wa_uniform') !== 'false',
    skew: localStorage.getItem('wa_skew') === 'true',
    layout: localStorage.getItem('wa_layout') || 'Standard',
    pickerOpen: false,
    desktopTab: 'properties'
  };

  function getProject() {
    if (window.project && window.project.activeTimeline) return window.project;
    if (window.Wick && Wick.ObjectCache && Wick.ObjectCache.getAllObjects) {
      const p = Wick.ObjectCache.getAllObjects().find(o => o && o.classname === 'Project');
      if (p) { window.project = p; return p; }
    }
    return null;
  }

  function getClipFrameSVGs(clip) {
    if (!clip || !clip.timeline || !clip.timeline.layers) return [];
    if (clip.view && typeof clip.view.fetchSVGs === 'function') return clip.view.fetchSVGs();
    const layers = clip.timeline.layers.filter(l => !l.hidden).reverse();
    const frameMarks = [];
    layers.forEach(l => (l.frames || []).forEach(f => { frameMarks[f.start] = true; frameMarks[f.end + 1] = true; }));
    frameMarks.pop();
    const out = [];
    frameMarks.forEach((ok, idx) => {
      if (!ok) return;
      let svg = '', bounds = null, name = idx;
      layers.forEach(l => {
        const f = l.getFrameAtPlayheadPosition(idx);
        if (f && f.contentful && f.view && f.view.objectsLayer) {
          const lay = f.view.objectsLayer;
          svg += lay.exportSVG({ asString: true });
          if (lay.strokeBounds && lay.strokeBounds.width > 0) {
            bounds = bounds ? bounds.unite(lay.strokeBounds) : lay.strokeBounds.clone();
          }
          if (f.identifier) name = f.identifier;
        }
      });
      const vb = bounds ? `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}` : '-50 -50 100 100';
      const raw = `<svg version="1.1" xmlns="http://w3.org" viewBox="${vb}">${svg}</svg>`;
      out.push({ image: 'data:image/svg+xml;base64,' + window.btoa(unescape(encodeURIComponent(raw))), name, index: idx });
    });
    return out;
  }

  function cleanRAM(manual) {
    let freed = 0;
    const proj = getProject();
    if (proj && proj.history) {
      if (manual) {
        proj.history._redoStack = [];
        if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 4) proj.history._undoStack = proj.history._undoStack.slice(-4);
        proj.history._snapshots = {};
      } else if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 16) {
        proj.history._undoStack = proj.history._undoStack.slice(-16);
      }
    }
    if (window.Wick && Wick.ObjectCache) {
      const before = Wick.ObjectCache.getAllObjects().length;
      Wick.ObjectCache.removeTemporaryObjects();
      if (proj) Wick.ObjectCache.removeUnusedObjects(proj);
      freed = Math.max(0, before - Wick.ObjectCache.getAllObjects().length);
    }
    if (manual) alert('Cleared RAM & Cache (' + freed + ' unused objects freed)');
  }

  function patchEngine() {
    if (!window.Wick || window.__wickAnimateEnginePatched) return;
    window.__wickAnimateEnginePatched = true;

    window.addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
    setInterval(() => { const p = getProject(); if (st.autoRAM && p && !p.playing) cleanRAM(false); }, 60000);

    // 1. Hide Clip Blue Borders (both Clip.generateBorder & Project._generateClipBorders)
    if (Wick.View && Wick.View.Clip && Wick.View.Clip.prototype.generateBorder) {
      const origGen = Wick.View.Clip.prototype.generateBorder;
      Wick.View.Clip.prototype.generateBorder = function () {
        const g = origGen.apply(this, arguments);
        if (st.hideBorders && g) g.removeChildren();
        return g;
      };
    }
    if (Wick.View && Wick.View.Project && Wick.View.Project.prototype._generateClipBorders) {
      const origProjBorders = Wick.View.Project.prototype._generateClipBorders;
      Wick.View.Project.prototype._generateClipBorders = function () {
        if (st.hideBorders) return [];
        return origProjBorders.apply(this, arguments);
      };
    }

    // 2. Nested Clip Audio Scrubbing
    if (Wick.Project && Wick.Project.prototype.playAudioScrubSounds) {
      const origScrub = Wick.Project.prototype.playAudioScrubSounds;
      Wick.Project.prototype.playAudioScrubSounds = function () {
        window.project = this;
        origScrub.apply(this, arguments);
        if (!this.playing && this.focus && !this.focus.isRoot && this.root && this.root.timeline) {
          const baseStart = (this.focus.parentFrame && this.focus.parentFrame.projectFrameStart) || 1;
          const synced = Math.max(1, baseStart + this.activeTimeline.playheadPosition - 1);
          if (this.root.timeline.playheadPosition !== synced) this.root.timeline.playheadPosition = synced;
          (this.root.timeline.layers || []).forEach(l => {
            if (l.activeFrame && l.activeFrame.hasSound && l.activeFrame.playSound) l.activeFrame.playSound();
          });
        }
      };
    }

    // 3. Cascade Frame.cut() to child layers
    if (Wick.Frame && Wick.Frame.prototype.cut) {
      const origCut = Wick.Frame.prototype.cut;
      Wick.Frame.prototype.cut = function () {
        const pLayer = this.parent, tl = this.parentTimeline, pos = tl && tl.playheadPosition;
        const res = origCut.apply(this, arguments);
        if (!this._waCutting && pLayer && tl && tl.layers && pos) {
          tl.layers.forEach(cl => {
            if (cl._waParentLayerUUID === pLayer.uuid) {
              const cf = cl.activeFrame;
              if (cf && cf.length > 1 && cf.inPosition(pos)) { cf._waCutting = true; try { cf.cut(); } finally { cf._waCutting = false; } }
            }
          });
        }
        return res;
      };
    }

    // 4. Patch live SelectionWidget on project.view for Live Dragging + Child Blue Borders + Uniform/Skew locks
    function patchSelectionWidget() {
      const proj = getProject();
      const sw = proj && proj.view && proj.view._selectionWidget;
      if (!sw || sw.__waPatched) return;
      sw.__waPatched = true;

      const getChildPaperItems = () => {
        const out = [];
        if (!proj.activeTimeline || !proj.activeTimeline.layers || !sw._itemsInSelection) return out;
        const selLayers = new Set();
        sw._itemsInSelection.forEach(it => {
          const u = it && it.data && it.data.wickUUID;
          const wo = u && Wick.ObjectCache && Wick.ObjectCache.getObjectByUUID(u);
          if (wo && wo.parentLayer) selLayers.add(wo.parentLayer.uuid);
        });
        if (!selLayers.size) return out;
        const borderTypes = new Set(), seen = new Set();
        const walk = (pUUID) => {
          proj.activeTimeline.layers.forEach(l => {
            if (l.parentLayerUUID === pUUID && !seen.has(l.uuid)) {
              seen.add(l.uuid);
              const f = l.activeFrame;
              if (f && f.clips) f.clips.forEach(c => borderTypes.add('clip_border_' + c.uuid));
              if (f && f.view && f.view.objectsLayer) {
                f.view.objectsLayer.children.forEach(ci => { if (!sw._itemsInSelection.includes(ci)) out.push(ci); });
              }
              walk(l.uuid);
            }
          });
        };
        selLayers.forEach(walk);
        const pProj = (sw.item && sw.item.project) || (proj.view && proj.view.paper && proj.view.paper.project);
        if (borderTypes.size && pProj && pProj.layers) {
          const scan = (n) => {
            if (!n) return;
            if (n.data && borderTypes.has(n.data.wickType)) { out.push(n); return; }
            if (n.children) n.children.forEach(scan);
          };
          pProj.layers.forEach(scan);
        }
        return out;
      };

      const origStart = sw.startTransformation.bind(sw);
      sw.startTransformation = function (item, e) {
        origStart(item, e);
        this._waLiveOffset = { x: 0, y: 0 };
        this._waLiveRot = 0;
        this._waLiveScale = { x: 1, y: 1 };
      };

      const origUpdate = sw.updateTransformation.bind(sw);
      sw.updateTransformation = function (item, e) {
        if (e && e.modifiers) {
          if (st.uniform && this.currentTransformation === 'scale-corner') e.modifiers.shift = true;
          if (!st.skew && this.currentTransformation === 'scale-edge') { e.modifiers.command = false; this._detectEdgeSkew = false; }
          if (st.skew && this.currentTransformation === 'scale-edge') { e.modifiers.command = true; this._detectEdgeSkew = 'skew'; }
        }
        origUpdate(item, e);
        if (!this._ghost) return;
        const children = getChildPaperItems();
        if (this.currentTransformation === 'translate' && this._ghost.data.offset) {
          const dx = this._ghost.data.offset.x - this._waLiveOffset.x;
          const dy = this._ghost.data.offset.y - this._waLiveOffset.y;
          if (dx !== 0 || dy !== 0) {
            const step = new proj.view.paper.Point(dx, dy);
            this.translateSelection(step);
            if (this.item) this.item.position = this.item.position.add(step);
            children.forEach(ci => { ci.position = ci.position.add(step); });
            this._waLiveOffset = { x: this._ghost.data.offset.x, y: this._ghost.data.offset.y };
          }
        } else if (this.currentTransformation === 'rotate') {
          const dAng = this._ghost.rotation - this._waLiveRot;
          if (dAng !== 0) {
            this.rotateSelection(dAng, this._truePivot);
            if (this.item) this.item.rotate(dAng, this._truePivot);
            children.forEach(ci => { ci.rotate(dAng, this._truePivot); });
            this._waLiveRot = this._ghost.rotation;
          }
        } else if (this.currentTransformation === 'scale-corner' && this._ghost.data.scale) {
          const sc = this._ghost.data.scale;
          if (sc.x && sc.y && this._waLiveScale.x && this._waLiveScale.y) {
            const stepSc = new proj.view.paper.Point(sc.x / this._waLiveScale.x, sc.y / this._waLiveScale.y);
            if (stepSc.x !== 1 || stepSc.y !== 1) {
              this.scaleSelection(stepSc, this._truePivot);
              if (this.item) this.item.scale(stepSc, this._truePivot);
              children.forEach(ci => { ci.scale(stepSc, this._truePivot); });
              this._waLiveScale = { x: sc.x, y: sc.y };
            }
          }
        }
      };

      const origFinish = sw.finishTransformation.bind(sw);
      sw.finishTransformation = function (item) {
        if (this._ghost) {
          if (this.currentTransformation === 'translate' && this._ghost.data.offset && this._waLiveOffset) {
            this._ghost.data.offset.x -= this._waLiveOffset.x;
            this._ghost.data.offset.y -= this._waLiveOffset.y;
          } else if (this.currentTransformation === 'rotate' && this._waLiveRot) {
            this._ghost.rotation -= this._waLiveRot;
          } else if (this.currentTransformation === 'scale-corner' && this._ghost.data.scale && this._waLiveScale) {
            this._ghost.data.scale.x /= this._waLiveScale.x;
            this._ghost.data.scale.y /= this._waLiveScale.y;
          }
        }
        origFinish(item);
        if (proj.view) proj.view.render();
      };
    }

    function syncParentChildren(proj) {
      if (!proj || !proj.activeTimeline || !proj.activeTimeline.layers) return;
      const tl = proj.activeTimeline;
      const propagate = (parentLayer) => {
        const f = parentLayer.activeFrame, obj = f && ((f.clips && f.clips[0]) || (f.paths && f.paths[0]) || (f.images && f.images[0]));
        if (!obj) { parentLayer._waLastT = null; return; }
        const curr = { x: obj.x || 0, y: obj.y || 0, r: obj.rotation || 0, sx: obj.scaleX || 1, sy: obj.scaleY || 1, fUUID: f.uuid };
        const prev = parentLayer._waLastT; parentLayer._waLastT = curr;
        if (!prev || prev.fUUID !== curr.fUUID) return;
        const dx = curr.x - prev.x, dy = curr.y - prev.y, dr = curr.r - prev.r;
        const dsx = prev.sx ? curr.sx / prev.sx : 1, dsy = prev.sy ? curr.sy / prev.sy : 1;
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dr) + Math.abs(dsx - 1) + Math.abs(dsy - 1) < 0.0001) return;
        const rad = (dr * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
        tl.layers.forEach(cl => {
          if (cl.parentLayerUUID !== parentLayer.uuid || !cl.activeFrame) return;
          [].concat(cl.activeFrame.clips || [], cl.activeFrame.paths || [], cl.activeFrame.images || []).forEach(ci => {
            let rx = ((ci.x || 0) - prev.x) * dsx, ry = ((ci.y || 0) - prev.y) * dsy;
            ci.x = curr.x + (rx * cos - ry * sin); ci.y = curr.y + (rx * sin + ry * cos);
            if (ci.rotation !== undefined) ci.rotation = (ci.rotation || 0) + dr;
            if (ci.scaleX !== undefined) ci.scaleX = (ci.scaleX || 1) * dsx;
            if (ci.scaleY !== undefined) ci.scaleY = (ci.scaleY || 1) * dsy;
          });
          propagate(cl);
        });
      };
      tl.layers.forEach(l => { if (!l.parentLayerUUID) propagate(l); });
    }

    if (Wick.Project && Wick.Project.prototype.projectDidChange) {
      const origChange = Wick.Project.prototype.projectDidChange;
      Wick.Project.prototype.projectDidChange = function () {
        window.project = this;
        patchSelectionWidget();
        syncParentChildren(this);
        return origChange.apply(this, arguments);
      };
    }
    setInterval(() => { const p = getProject(); if (p) { patchSelectionWidget(); syncParentChildren(p); } }, 80);
    injectWickAnimateUI();
  }

  function applyLayout(mode) {
    st.layout = mode; localStorage.setItem('wa_layout', mode);
    const waitEl = document.getElementById('wait-overlay');
    if (waitEl) { waitEl.innerHTML = 'Please wait...'; waitEl.style.display = 'block'; setTimeout(() => { waitEl.style.display = 'none'; }, 450); }
    document.body.classList.toggle('wa-desktop-layout', mode === 'Desktop');
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
  }

  function injectWickAnimateUI() {
    if (!document.getElementById('wa-native-css')) {
      const s = document.createElement('style'); s.id = 'wa-native-css';
      s.textContent = `
        .editor-settings-body, .editor-settings-modal-body, .settings-modal-body { overflow-y: auto !important; max-height: 330px !important; padding-bottom: 12px !important; }
        .editor-settings-group { height: auto !important; min-height: 0 !important; margin-bottom: 12px !important; position: relative !important; }
        .wa-green-btn { width: 100%; height: 28px; background-color: #54B948 !important; color: #FFFFFF !important; border: none !important; border-radius: 3px; font-family: 'Nunito Sans', sans-serif; font-size: 13px; font-weight: 600; cursor: pointer; margin-bottom: 6px; transition: background-color 0.15s; }
        .wa-green-btn:hover { background-color: #65CC58 !important; }
        .wa-light-select { width: 100%; height: 28px; background-color: #FFFFFF; color: #111111; border: none; border-radius: 3px; padding: 0 8px; font-family: 'Nunito Sans', sans-serif; font-size: 14px; margin-top: 4px; cursor: pointer; }
        .wa-dark-select { width: 100%; height: 26px; background-color: #232323; color: #FFFFFF; border: 1px solid #3C3C3C; border-radius: 3px; padding: 0 8px; font-family: 'Nunito Sans', sans-serif; font-size: 13px; margin-top: 4px; cursor: pointer; }
        .wa-fp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; max-height: 240px; overflow-y: auto; margin-top: 6px; margin-bottom: 6px; padding: 6px; background: #1A1A1A; border-radius: 4px; }
        .wa-fp-card { background: #2D2D2D; border: 2px solid transparent; border-radius: 4px; padding: 4px; cursor: pointer; color: #FFFFFF; font-family: 'Nunito Sans', sans-serif; font-size: 11px; text-align: center; }
        .wa-fp-card.active { border-color: #54B948; }
        .wa-desktop-tabs { display: flex; flex-direction: row; background: #181818; border-bottom: 2px solid #141414; height: 34px; flex-shrink: 0; }
        .wa-desktop-tab { flex: 1; background: transparent; border: none; border-right: 1px solid #2B2B2B; color: #AAAAAA; font-family: 'Nunito Sans', sans-serif; font-size: 14px; cursor: pointer; white-space: nowrap; padding: 0 6px; }
        .wa-desktop-tab.active { background: #232323; color: #1EE39A; border-bottom: 2px solid #1EE39A; }
      `;
      document.head.appendChild(s);
    }
    if (st.layout === 'Desktop') applyLayout('Desktop');

    const renderThumbsInto = (clip, gridEl, onPicked) => {
      gridEl.innerHTML = '';
      const list = getClipFrameSVGs(clip);
      if (!list.length) { gridEl.innerHTML = '<div style="grid-column:1/-1;color:#aaa;text-align:center;padding:8px;">No frames inside Clip</div>'; return; }
      list.forEach(item => {
        const c = document.createElement('button'); c.type = 'button';
        c.className = 'wa-fp-card' + (clip.animationType === 'single' && clip.singleFrameNumber === item.index ? ' active' : '');
        c.innerHTML = `<img src="${item.image}" style="width:46px;height:46px;object-fit:contain;background:#FFFFFF;border-radius:3px;display:block;margin:0 auto 3px;"/><div>${item.name || item.index}</div>`;
        c.onclick = () => {
          const p = getProject(), frame = clip.parentFrame, layer = clip.parentLayer || (frame && frame.parent), pos = p && p.activeTimeline && p.activeTimeline.playheadPosition;
          const idx = frame && frame.clips ? frame.clips.indexOf(clip) : 0; let target = clip;
          if (frame && frame.cut && pos && frame.start < pos) { frame.cut(); const rf = (layer && layer.frames && layer.frames.find(f => f.start === pos)) || (layer && layer.activeFrame); target = (rf && rf.clips && (rf.clips[idx] || rf.clips[0])) || clip; p.selection.clear(); p.selection.select(target); }
          target.animationType = 'single'; target.singleFrameNumber = item.index;
          if (p && p.view) p.view.render(); if (p && p.guiElement) p.guiElement.draw();
          if (onPicked) onPicked(target);
        };
        gridEl.appendChild(c);
      });
    };

    const syncDOM = () => {
      const proj = getProject();
      const groups = document.querySelectorAll('.editor-settings-group');
      if (groups.length > 0) {
        const firstGroup = groups[0], parent = firstGroup.parentElement;
        if (parent && !parent.querySelector('.wa-settings-top')) {
          const topG = document.createElement('div'); topG.className = 'editor-settings-group wa-settings-top';
          topG.innerHTML = `<button type="button" class="wa-green-btn" id="wa-clean-now-btn" style="height:32px;font-size:14px;">Clear RAM & Cache Now</button><div class="editor-settings-group-title" style="margin-top:10px;">Layout</div><div style="color:#fff;font-size:14px;">Mode:</div><select class="wa-light-select" id="wa-layout-sel"><option value="Standard" ${st.layout === 'Standard' ? 'selected' : ''}>Standard</option><option value="Desktop" ${st.layout === 'Desktop' ? 'selected' : ''}>Desktop</option></select>`;
          parent.insertBefore(topG, firstGroup);
          topG.querySelector('#wa-clean-now-btn').onclick = () => cleanRAM(true);
          topG.querySelector('#wa-layout-sel').onchange = (e) => applyLayout(e.target.value);

          const botG = document.createElement('div'); botG.className = 'editor-settings-group wa-settings-bot';
          botG.innerHTML = `<div class="editor-settings-row" style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;"><span>Hide Clip Blue Borders</span><input type="checkbox" class="wick-checkbox" id="wa-borders-chk" ${st.hideBorders ? 'checked' : ''}/></div><div class="editor-settings-row" style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;"><span>Auto RAM & Cache Cleaner</span><input type="checkbox" class="wick-checkbox" id="wa-ram-chk" ${st.autoRAM ? 'checked' : ''}/></div>`;
          parent.appendChild(botG);
          botG.querySelector('#wa-borders-chk').onchange = (e) => { st.hideBorders = e.target.checked; localStorage.setItem('wa_hide_borders', String(st.hideBorders)); const p = getProject(); if (p && p.view) p.view.render(); };
          botG.querySelector('#wa-ram-chk').onchange = (e) => { st.autoRAM = e.target.checked; localStorage.setItem('wa_auto_ram', String(st.autoRAM)); };
        }
      }

      const rightPanel = document.querySelector('.right-reflex-container') || (document.querySelector('.inspector') && document.querySelector('.inspector').closest('.reflex-container'));
      if (rightPanel) {
        let tabs = rightPanel.parentElement.querySelector('.wa-desktop-tabs');
        const fpPane = rightPanel.parentElement.querySelector('.wa-desktop-fp-pane');
        if (st.layout !== 'Desktop') {
          if (tabs) tabs.remove(); if (fpPane) fpPane.remove();
          rightPanel.style.height = '100%'; rightPanel.style.display = 'flex';
          const els = rightPanel.querySelectorAll(':scope > .reflex-element'), split = rightPanel.querySelector(':scope > .reflex-splitter');
          if (split) split.style.display = 'block';
          if (els[0]) { els[0].style.display = 'block'; els[0].style.height = ''; els[0].style.flex = ''; }
          if (els[1]) { els[1].style.display = 'block'; els[1].style.height = ''; els[1].style.flex = ''; }
        } else if (!tabs) {
          tabs = document.createElement('div'); tabs.className = 'wa-desktop-tabs';
          tabs.innerHTML = `<button type="button" class="wa-desktop-tab active" data-tab="properties">Properties</button><button type="button" class="wa-desktop-tab" data-tab="framepicker">Frame Picker</button><button type="button" class="wa-desktop-tab" data-tab="library">Library</button>`;
          rightPanel.parentElement.insertBefore(tabs, rightPanel);
          rightPanel.style.height = 'calc(100% - 34px)';
          const pane = document.createElement('div'); pane.className = 'wa-desktop-fp-pane';
          pane.style.cssText = 'display:none;height:calc(100% - 34px);overflow-y:auto;padding:10px;background:#232323;color:#fff;';
          rightPanel.parentElement.appendChild(pane);
          const refreshDesktopFP = () => {
            const p = getProject(), s = p && p.selection && p.selection.getSelectedObjects();
            const c = Array.isArray(s) && s.length === 1 && s[0].classname === 'Clip' ? s[0] : null;
            if (!c) { pane.innerHTML = '<div style="color:#aaa;text-align:center;padding:24px 8px;">Select a Clip on the stage to pick frames.</div>'; return; }
            pane.innerHTML = '<div class="wa-fp-grid" style="max-height:none;"></div>';
            renderThumbsInto(c, pane.querySelector('.wa-fp-grid'), () => refreshDesktopFP());
          };
          tabs.querySelectorAll('.wa-desktop-tab').forEach(btn => {
            btn.onclick = () => {
              tabs.querySelectorAll('.wa-desktop-tab').forEach(b => b.classList.remove('active')); btn.classList.add('active'); st.desktopTab = btn.dataset.tab;
              const els = rightPanel.querySelectorAll(':scope > .reflex-element'), split = rightPanel.querySelector(':scope > .reflex-splitter');
              if (st.desktopTab === 'framepicker') { rightPanel.style.display = 'none'; pane.style.display = 'block'; refreshDesktopFP(); }
              else {
                pane.style.display = 'none'; rightPanel.style.display = 'flex'; if (split) split.style.display = 'none';
                if (els[0]) { els[0].style.display = st.desktopTab === 'properties' ? 'block' : 'none'; els[0].style.height = '100%'; els[0].style.flex = '1 1 100%'; }
                if (els[1]) { els[1].style.display = st.desktopTab === 'library' ? 'block' : 'none'; els[1].style.height = '100%'; els[1].style.flex = '1 1 100%'; }
                window.dispatchEvent(new Event('resize'));
              }
            };
          });
          const els = rightPanel.querySelectorAll(':scope > .reflex-element'), split = rightPanel.querySelector(':scope > .reflex-splitter');
          if (split) split.style.display = 'none';
          if (els[0]) { els[0].style.display = 'block'; els[0].style.height = '100%'; els[0].style.flex = '1 1 100%'; }
          if (els[1]) { els[1].style.display = 'none'; }
        }
      }

      const insp = document.querySelector('.inspector .inspector-content'), titleEl = document.querySelector('.inspector .inspector-title');
      const isClipTitle = titleEl && titleEl.textContent && titleEl.textContent.toLowerCase().includes('clip');
      const sel = proj && proj.selection && proj.selection.getSelectedObjects();
      const clip = Array.isArray(sel) && sel.length === 1 ? sel[0] : null;
      const existing = insp && insp.querySelector('.wa-inspector-group');
      if (!insp || !isClipTitle || !clip || clip.classname !== 'Clip') { if (existing) existing.remove(); return; }
      if (existing && existing.dataset.clipUuid !== clip.uuid) existing.remove();

      if (!insp.querySelector('.wa-inspector-group')) {
        const box = document.createElement('div'); box.className = 'inspector-item wa-inspector-group'; box.dataset.clipUuid = clip.uuid;
        box.style.cssText = 'padding:8px 10px;border-bottom:3px solid #141414;';
        const layers = (proj.activeTimeline && proj.activeTimeline.layers) || [], curLayer = clip.parentLayer;
        const opts = '<option value="">None</option>' + layers.filter(l => l !== curLayer).map(l => `<option value="${l.uuid}" ${curLayer && curLayer.parentLayerUUID === l.uuid ? 'selected' : ''}>${l.name || 'Layer'}</option>`).join('');
        box.innerHTML = `<button type="button" class="wa-green-btn" id="wa-save-clip-btn">Save to Clip Library</button><button type="button" class="wa-green-btn" id="wa-toggle-fp-btn">Toggle Frame Picker</button><div class="wa-fp-grid" id="wa-fp-grid" style="display:${st.pickerOpen ? 'grid' : 'none'};"></div><div style="text-align:center;font-size:12px;color:#CCCCCC;margin-top:4px;font-weight:700;">Layer Parent:</div><select class="wa-dark-select" id="wa-parent-sel">${opts}</select><div style="display:flex;justify-content:space-around;margin-top:8px;font-size:12px;color:#fff;"><label style="display:flex;align-items:center;gap:4px;cursor:pointer;">Uniform <input type="checkbox" class="wick-checkbox" id="wa-uni-chk" ${st.uniform ? 'checked' : ''}/></label><label style="display:flex;align-items:center;gap:4px;cursor:pointer;">Skew <input type="checkbox" class="wick-checkbox" id="wa-skew-chk" ${st.skew ? 'checked' : ''}/></label></div>`;
        insp.insertBefore(box, insp.firstChild);
        box.querySelector('#wa-parent-sel').onchange = (e) => { if (curLayer) { curLayer.parentLayerUUID = e.target.value || null; curLayer._waLastT = null; } };
        box.querySelector('#wa-uni-chk').onchange = (e) => { st.uniform = e.target.checked; localStorage.setItem('wa_uniform', String(st.uniform)); };
        box.querySelector('#wa-skew-chk').onchange = (e) => { st.skew = e.target.checked; localStorage.setItem('wa_skew', String(st.skew)); };
        box.querySelector('#wa-save-clip-btn').onclick = () => { if (window.Wick && Wick.ClipAsset && Wick.ClipAsset.fromClip) Wick.ClipAsset.fromClip(clip, proj, (asset) => { proj.addAsset(asset); if (proj.projectDidChange) proj.projectDidChange(); }); };
        const grid = box.querySelector('#wa-fp-grid');
        if (st.pickerOpen) renderThumbsInto(clip, grid, (t) => renderThumbsInto(t, grid));
        box.querySelector('#wa-toggle-fp-btn').onclick = () => { st.pickerOpen = !st.pickerOpen; grid.style.display = st.pickerOpen ? 'grid' : 'none'; if (st.pickerOpen) renderThumbsInto(clip, grid, (t) => renderThumbsInto(t, grid)); };
      }
    };

    new MutationObserver(syncDOM).observe(document.body, { childList: true, subtree: true });
    setInterval(syncDOM, 300);
  }

  const boot = setInterval(() => { if (window.Wick && getProject()) { clearInterval(boot); patchEngine(); } }, 300);
})(typeof this !== 'undefined' ? this : null);
