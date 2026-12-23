/* WickDreams Rigging Engine Sync (Parent-to-Child Transform Follow) */
if (!window.__wdRigEngineStarted) {
  window.__wdRigEngineStarted = true;
  const lastState = new Map();
  setInterval(() => {
    try {
      const p = window.project || (window.editor && window.editor.project);
      if (!p || !p.activeTimeline) return;
      const layers = p.activeTimeline.layers || [];
      const pos = p.activeTimeline.playheadPosition;
      const getObj = (lay) => {
        const fr = lay && lay.getFrameAtPlayheadPosition && lay.getFrameAtPlayheadPosition(pos);
        if (!fr) return null;
        return (fr.clips && fr.clips[0]) || (fr.paths && fr.paths[0]) || (fr.images && fr.images[0]) || null;
      };
      layers.forEach(lay => {
        const obj = getObj(lay);
        if (!obj) return;
        const prev = lastState.get(lay.uuid);
        const cur = { x: obj.x || 0, y: obj.y || 0, r: obj.rotation || 0, sx: obj.scaleX || 1, sy: obj.scaleY || 1, pos };
        if (prev && prev.pos === pos && !window.__wdGroupEditActive) {
          const dx = cur.x - prev.x;
          const dy = cur.y - prev.y;
          const dr = cur.r - prev.r;
          if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001 || Math.abs(dr) > 0.001) {
            const cascade = (parentUUID) => {
              layers.filter(c => c.parentLayerUUID === parentUUID).forEach(childLay => {
                const cObj = getObj(childLay);
                if (cObj) {
                  cObj.x = (cObj.x || 0) + dx;
                  cObj.y = (cObj.y || 0) + dy;
                  cObj.rotation = (cObj.rotation || 0) + dr;
                  const cp = lastState.get(childLay.uuid);
                  if (cp) { cp.x = cObj.x; cp.y = cObj.y; cp.r = cObj.rotation; }
                }
                cascade(childLay.uuid);
              });
            };
            cascade(lay.uuid);
            if (p.view && p.view.render) p.view.render();
          }
        }
        lastState.set(lay.uuid, cur);
      });
    } catch (e) {}
  }, 60);
}
