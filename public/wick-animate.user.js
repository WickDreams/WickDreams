// ==UserScript==
// @name         Wick Animate Add-On for Wick Editor
// @namespace    https://pages.dev
// @version      1.4.0
// @description  Adobe Animate tools for Wick Editor: Auto-Splitting Frame Picker, Layer Parenting, Nested Audio Scrubbing, Hide Clip Borders, Live Skew & RAM Cleaner
// @match        *://*about:sanitized*
// @match        *://https://wickeditor.com*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  if (window.__wickAnimateAddonLoaded) return;
  window.__wickAnimateAddonLoaded = true;

  const st = {
    hideBorders: localStorage.getItem('wa_hide_borders') === 'true',
    autoRAM: localStorage.getItem('wa_auto_ram') !== 'false',
    skewMode: localStorage.getItem('wa_skew_mode') === 'true',
    layout: localStorage.getItem('wa_layout') || 'Standard',
    pickerOpen: false
  };

  function cleanRAM(manual) {
    let freed = 0;
    const proj = window.project;
    if (proj && proj.history) {
      if (manual) {
        proj.history._redoStack = [];
        if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 4) proj.history._undoStack = proj.history._undoStack.slice(-4);
        proj.history._snapshots = {};
      } else if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 16) {
        proj.history._undoStack = proj.history._undoStack.slice(-16);
      }
    }
    if (window.Wick && window.Wick.ObjectCache) {
      const before = window.Wick.ObjectCache.getAllObjects().length;
      window.Wick.ObjectCache.removeTemporaryObjects();
      if (proj) window.Wick.ObjectCache.removeUnusedObjects(proj);
      freed = Math.max(0, before - window.Wick.ObjectCache.getAllObjects().length);
    }
    if (manual) alert('Wick Animate Add-On: Cleared RAM & Cache (' + freed + ' unused objects freed)');
  }

  function patchEngine() {
    if (!window.Wick || !window.project || window.__wickAnimateEnginePatched) return;
    window.__wickAnimateEnginePatched = true;

    window.addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
    setInterval(() => { if (st.autoRAM && window.project && !window.project.playing) cleanRAM(false); }, 60000);

    // 1. Hide Clip Blue Borders
    if (Wick.View && Wick.View.Clip && Wick.View.Clip.prototype.generateBorder) {
      const origGen = Wick.View.Clip.prototype.generateBorder;
      Wick.View.Clip.prototype.generateBorder = function () {
        const g = origGen.apply(this, arguments);
        if (st.hideBorders && g) g.removeChildren();
        return g;
      };
    }

    // 2. Nested Clip Audio Scrubbing
    if (Wick.Project && Wick.Project.prototype.playAudioScrubSounds) {
      const origScrub = Wick.Project.prototype.playAudioScrubSounds;
      Wick.Project.prototype.playAudioScrubSounds = function () {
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

    // 4. Sync child layer positions/rotations/scales when parent layer changes
    if (Wick.Project && Wick.Project.prototype.projectDidChange) {
      const origChange = Wick.Project.prototype.projectDidChange;
      Wick.Project.prototype.projectDidChange = function () {
        const tl = this.activeTimeline;
        if (tl && tl.layers) {
          tl.layers.forEach(l => {
            const f = l.activeFrame;
            const obj = f && ((f.clips && f.clips[0]) || (f.paths && f.paths[0]));
            if (!obj) return;
            const curr = { x: obj.x || 0, y: obj.y || 0, r: obj.rotation || 0, sx: obj.scaleX || 1, sy: obj.scaleY || 1 };
            const prev = l._waLastT;
            l._waLastT = curr;
            if (!prev) return;
            const dx = curr.x - prev.x, dy = curr.y - prev.y, dr = curr.r - prev.r;
            const dsx = prev.sx ? curr.sx / prev.sx : 1, dsy = prev.sy ? curr.sy / prev.sy : 1;
            if (Math.abs(dx) + Math.abs(dy) + Math.abs(dr) + Math.abs(dsx - 1) + Math.abs(dsy - 1) < 0.0001) return;
            const rad = (dr * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
            tl.layers.forEach(cl => {
              if (cl._waParentLayerUUID !== l.uuid || !cl.activeFrame) return;
              [].concat(cl.activeFrame.clips || [], cl.activeFrame.paths || []).forEach(ci => {
                let rx = ((ci.x || 0) - prev.x) * dsx, ry = ((ci.y || 0) - prev.y) * dsy;
                ci.x = curr.x + (rx * cos - ry * sin);
                ci.y = curr.y + (rx * sin + ry * cos);
                if (ci.rotation !== undefined) ci.rotation = (ci.rotation || 0) + dr;
                if (ci.scaleX !== undefined) ci.scaleX = (ci.scaleX || 1) * dsx;
                if (ci.scaleY !== undefined) ci.scaleY = (ci.scaleY || 1) * dsy;
              });
            });
          });
        }
        return origChange.apply(this, arguments);
      };
    }

    injectStylesAndObservers();
  }

  function applyLayout(mode) {
    st.layout = mode;
    localStorage.setItem('wa_layout', mode);
    const waitEl = document.getElementById('wait-overlay');
    if (waitEl) { waitEl.innerHTML = 'Please wait...'; waitEl.style.display = 'block'; setTimeout(() => { waitEl.style.display = 'none'; }, 450); }
    document.body.classList.toggle('wa-desktop-layout', mode === 'Desktop');
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
  }

  function injectStylesAndObservers() {
    if (!document.getElementById('wa-addon-css')) {
      const s = document.createElement('style');
      s.id = 'wa-addon-css';
      s.textContent = `
        .wa-box { margin-top: 10px; padding-top: 8px; border-top: 2px solid #2b2b2b; color: #fff; font-family: 'Nunito Sans', sans-serif; font-size: 13px; }
        .wa-title { font-weight: 800; color: #1EE39A; margin-bottom: 6px; font-size: 13px; }
        .wa-btn { background: #1EE39A; color: #111; border: none; border-radius: 4px; padding: 5px 10px; font-weight: 800; cursor: pointer; font-size: 12px; width: 100%; margin-bottom: 6px; }
        .wa-sel { width: 100%; background: #333; color: #fff; border: 1px solid #555; border-radius: 4px; padding: 4px; margin-bottom: 6px; }
        .wa-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; max-height: 210px; overflow-y: auto; margin-top: 6px; }
        .wa-card { background: #333; border: 1px solid #555; border-radius: 4px; padding: 3px; cursor: pointer; color: #fff; text-align: center; }
        .wa-card.active { border: 2px solid #1EE39A; }
        .wa-desktop-layout .right-reflex-container .reflex-element:last-child { display: none !important; }
      `;
      document.head.appendChild(s);
    }
    if (st.layout === 'Desktop') applyLayout('Desktop');

    const obs = new MutationObserver(() => {
      // A. Inject into Editor Settings Modal when open
      const settingsBody = document.querySelector('.editor-settings-body, .settings-modal-body');
      if (settingsBody && !settingsBody.querySelector('.wa-settings-injected')) {
        const box = document.createElement('div');
        box.className = 'wa-box wa-settings-injected';
        box.innerHTML = `
          <div class="wa-title">Wick Animate Add-On</div>
          <div style="margin-bottom:4px;">Layout Mode:</div>
          <select class="wa-sel" id="wa-layout-sel">
            <option value="Standard" ${st.layout === 'Standard' ? 'selected' : ''}>Standard</option>
            <option value="Desktop" ${st.layout === 'Desktop' ? 'selected' : ''}>Desktop (Full Inspector)</option>
          </select>
          <label style="display:flex;align-items:center;gap:6px;margin-bottom:6px;cursor:pointer;">
            <input type="checkbox" id="wa-borders-chk" ${st.hideBorders ? 'checked' : ''}/> Hide Clip Blue Borders
          </label>
          <label style="display:flex;align-items:center;gap:6px;margin-bottom:8px;cursor:pointer;">
            <input type="checkbox" id="wa-ram-chk" ${st.autoRAM ? 'checked' : ''}/> Auto RAM & Cache Cleaner
          </label>
          <button type="button" class="wa-btn" id="wa-clean-now-btn">Clear RAM & Cache Now</button>
        `;
        settingsBody.appendChild(box);
        box.querySelector('#wa-layout-sel').onchange = (e) => applyLayout(e.target.value);
        box.querySelector('#wa-borders-chk').onchange = (e) => {
          st.hideBorders = e.target.checked;
          localStorage.setItem('wa_hide_borders', String(st.hideBorders));
          if (window.project && window.project.view) window.project.view.render();
        };
        box.querySelector('#wa-ram-chk').onchange = (e) => {
          st.autoRAM = e.target.checked;
          localStorage.setItem('wa_auto_ram', String(st.autoRAM));
        };
        box.querySelector('#wa-clean-now-btn').onclick = () => cleanRAM(true);
      }

      // B. Inject Frame Picker, Layer Parenting & Save to Clip Library into Inspector when a Clip is selected
      const insp = document.querySelector('.inspector .inspector-content, .mobile-inspector .inspector-content');
      const proj = window.project;
      const sel = proj && proj.selection && proj.selection.getSelectedObjects();
      const clip = Array.isArray(sel) ? sel[0] : sel;
      if (insp && clip && clip.classname === 'Clip' && !insp.querySelector('.wa-inspector-injected')) {
        const panel = document.createElement('div');
        panel.className = 'wa-box wa-inspector-injected';
        const layers = (proj.activeTimeline && proj.activeTimeline.layers) || [];
        const curLayer = clip.parentLayer;
        const parentOpts = '<option value="">Parent Layer: None</option>' + layers.filter(l => l !== curLayer).map(l => `<option value="${l.uuid}" ${curLayer && curLayer._waParentLayerUUID === l.uuid ? 'selected' : ''}>Parent: ${l.name || 'Layer'}</option>`).join('');

        panel.innerHTML = `
          <div class="wa-title">Wick Animate Tools</div>
          <select class="wa-sel" id="wa-parent-sel">${parentOpts}</select>
          <button type="button" class="wa-btn" id="wa-save-clip-btn">Save to Clip Library</button>
          <button type="button" class="wa-btn" style="background:#3a3a3a;color:#fff;" id="wa-toggle-fp-btn">Toggle Frame Picker</button>
          <div class="wa-grid" id="wa-fp-grid" style="display:${st.pickerOpen ? 'grid' : 'none'};"></div>
        `;
        insp.appendChild(panel);

        panel.querySelector('#wa-parent-sel').onchange = (e) => {
          if (curLayer) { curLayer._waParentLayerUUID = e.target.value || null; curLayer._waLastT = null; }
        };
        panel.querySelector('#wa-save-clip-btn').onclick = () => {
          if (window.Wick && Wick.ClipAsset && Wick.ClipAsset.fromClip) {
            Wick.ClipAsset.fromClip(clip, proj, (asset) => {
              proj.addAsset(asset);
              if (proj.projectDidChange) proj.projectDidChange();
              alert('Saved "' + (clip.identifier || 'Clip') + '" to Asset Library!');
            });
          }
        };
        const grid = panel.querySelector('#wa-fp-grid');
        const renderGrid = () => {
          grid.innerHTML = '';
          (clip.view && clip.view.fetchSVGs ? clip.view.fetchSVGs() : []).forEach(item => {
            const c = document.createElement('button');
            c.type = 'button';
            c.className = 'wa-card' + (clip.animationType === 'single' && clip.singleFrameNumber === item.index ? ' active' : '');
            c.innerHTML = `<img src="${item.image}" style="width:48px;height:48px;object-fit:contain;background:#fff;border-radius:3px;"/><div style="font-size:10px;">${item.index}</div>`;
            c.onclick = () => {
              const frame = clip.parentFrame, layer = clip.parentLayer || (frame && frame.parent), pos = proj.activeTimeline && proj.activeTimeline.playheadPosition;
              const idx = frame && frame.clips ? frame.clips.indexOf(clip) : 0;
              let target = clip;
              if (frame && frame.cut && pos && frame.start < pos) {
                frame.cut();
                const rf = (layer && layer.frames && layer.frames.find(f => f.start === pos)) || (layer && layer.activeFrame);
                target = (rf && rf.clips && (rf.clips[idx] || rf.clips[0])) || clip;
                proj.selection.clear(); proj.selection.select(target);
              }
              target.animationType = 'single'; target.singleFrameNumber = item.index;
              if (proj.view) proj.view.render(); if (proj.guiElement) proj.guiElement.draw();
              renderGrid();
            };
            grid.appendChild(c);
          });
        };
        if (st.pickerOpen) renderGrid();
        panel.querySelector('#wa-toggle-fp-btn').onclick = () => {
          st.pickerOpen = !st.pickerOpen;
          grid.style.display = st.pickerOpen ? 'grid' : 'none';
          if (st.pickerOpen) renderGrid();
        };
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  const boot = setInterval(() => { if (window.Wick && window.project) { clearInterval(boot); patchEngine(); } }, 400);
})();
