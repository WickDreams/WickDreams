(function () {
  if (window.__wdRigOnly) return;
  window.__wdRigOnly = 1;
  const st = document.createElement("style");
  st.textContent = ".wd-rig-btn{width:100%;height:28px;margin-bottom:6px;font-size:13px;font-weight:700;color:#fff;background:#1473E6;border:none;border-radius:3px;cursor:pointer}.wd-rig-btn:hover{background:#2680EB}.wd-rig-btn.on{background:#E67E22}.wd-rig-box{display:flex;flex-direction:column;gap:6px;margin:6px 0 10px;padding:0 8px}.wd-rig-row{display:flex;align-items:center;gap:8px}.wd-rig-row span{color:#fff;font-size:14px;font-weight:700;white-space:nowrap}.wd-rig-row select{flex:1;min-width:0;padding:5px 8px;font-size:14px;background:#141414;color:#fff;border:1px solid #353535;border-radius:4px}#wd-dl-addon{display:inline-flex;align-items:center;margin-left:8px;padding:4px 10px;background:#1473E6;color:#fff;font-size:12px;font-weight:700;border-radius:4px;text-decoration:none;white-space:nowrap}";
  document.head.appendChild(st);
  const gp = () => window.project || (window.editor && window.editor.project) || null;
  const ls = new Map();
  window.__wdGE = false;

  const togGE = () => {
    const p = gp();
    if (!p || !p.activeTimeline || !p.activeLayer) return;
    const L = p.activeTimeline.layers || [], cur = p.activeLayer;
    if (window.__wdGE) {
      window.__wdGE = false;
      p.selection.clear();
      p.selection.select(cur);
    } else {
      window.__wdGE = true;
      let r = cur;
      while (r && r.parentLayerUUID) {
        const par = L.find(x => x.uuid === r.parentLayerUUID);
        if (!par || par === r) break;
        r = par;
      }
      const fam = [];
      const col = l => {
        if (!l || fam.includes(l)) return;
        fam.push(l);
        L.filter(x => x.parentLayerUUID === l.uuid).forEach(col);
      };
      col(r);
      if (r && typeof r.activate === "function") r.activate();
      const pos = p.activeTimeline.playheadPosition;
      p.selection.clear();
      fam.forEach(lay => {
        const fr = lay.getFrameAtPlayheadPosition && lay.getFrameAtPlayheadPosition(pos);
        if (fr) {
          (fr.clips || []).forEach(c => p.selection.select(c));
          (fr.paths || []).forEach(pa => p.selection.select(pa));
          (fr.images || []).forEach(im => p.selection.select(im));
        }
      });
    }
    if (p.view && p.view.render) p.view.render();
    if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
  };

  const spl = () => {
    const p = gp();
    if (!p || !p.activeTimeline || !p.activeLayer) return;
    const L = p.activeTimeline.layers || [], cur = p.activeLayer, pos = p.activeTimeline.playheadPosition;
    const T = [];
    const col = l => {
      if (!l || T.includes(l)) return;
      T.push(l);
      L.filter(x => x.parentLayerUUID === l.uuid).forEach(col);
    };
    col(cur);
    T.forEach(lay => {
      const fr = lay.getFrameAtPlayheadPosition && lay.getFrameAtPlayheadPosition(pos);
      if (!fr) return;
      if (fr.start < pos && fr.end >= pos) {
        if (typeof fr.cut === "function") fr.cut(pos);
        else if (window.Wick && Wick.Frame) {
          const e = fr.end;
          fr.end = pos - 1;
          lay.addFrame(new Wick.Frame({ start: pos, end: e }));
        }
      } else if (fr.start === pos && typeof fr.clone === "function") {
        const cl = fr.clone();
        cl.start = pos + 1;
        cl.end = Math.max(pos + 1, fr.end + 1);
        fr.end = pos;
        lay.addFrame(cl);
      }
    });
    if (p.guiElement && p.guiElement.draw) p.guiElement.draw();
    if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
  };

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
      const p = gp();
      if (!p || !p.activeTimeline) return;
      const L = p.activeTimeline.layers || [], cur = p.activeLayer, pos = p.activeTimeline.playheadPosition;
      if (window.__wdGE && p.selection) {
        const sel = p.selection.getSelectedObjects ? p.selection.getSelectedObjects() : [];
        if (!sel || sel.length <= 1) window.__wdGE = false;
      }
      const go = l => {
        const fr = l && l.getFrameAtPlayheadPosition && l.getFrameAtPlayheadPosition(pos);
        return fr ? ((fr.clips && fr.clips[0]) || (fr.paths && fr.paths[0]) || (fr.images && fr.images[0]) || null) : null;
      };
      L.forEach(lay => {
        const o = go(lay);
        if (!o) return;
        const pv = ls.get(lay.uuid), c = { x: o.x || 0, y: o.y || 0, r: o.rotation || 0, pos };
        if (pv && pv.pos === pos && !window.__wdGE) {
          const dx = c.x - pv.x, dy = c.y - pv.y, dr = c.r - pv.r;
          if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001 || Math.abs(dr) > 0.001) {
            const mv = pid => {
              L.filter(x => x.parentLayerUUID === pid).forEach(ch => {
                const co = go(ch);
                if (co) {
                  co.x = (co.x || 0) + dx;
                  co.y = (co.y || 0) + dy;
                  co.rotation = (co.rotation || 0) + dr;
                  const cp = ls.get(ch.uuid);
                  if (cp) { cp.x = co.x; cp.y = co.y; cp.r = co.rotation; }
                }
                mv(ch.uuid);
              });
            };
            mv(lay.uuid);
            if (p.view && p.view.render) p.view.render();
          }
        }
        ls.set(lay.uuid, c);
      });

      // Find the native "Layer Parent:" label anywhere in the Inspector and replace/mount directly beside it
      const lpSpan = Array.from(document.querySelectorAll("span, div, label")).find(
        el => el.children.length === 0 && el.textContent && el.textContent.trim() === "Layer Parent:"
      );
      if (!lpSpan || !cur) return;
      const lpRow = lpSpan.closest(".inspector-item") || lpSpan.parentElement;
      if (!lpRow) return;
      lpRow.style.display = "none";

      let box = document.getElementById("wd-rig-box");
      if (!box) {
        box = document.createElement("div");
        box.id = "wd-rig-box";
        box.className = "wd-rig-box";
        box.innerHTML = "<button type=button id=wd-sp-btn class=wd-rig-btn>Split Frames</button><button type=button id=wd-ge-btn class=wd-rig-btn>Group Edit</button><div class=wd-rig-row><span>Layer Connector:</span><select id=wd-lc-sel></select></div>";
        lpRow.insertAdjacentElement("beforebegin", box);
        document.getElementById("wd-sp-btn").onclick = spl;
        document.getElementById("wd-ge-btn").onclick = togGE;
        document.getElementById("wd-lc-sel").onchange = e => {
          const t = L.find(x => x.uuid === e.target.value) || null;
          let c = t, cyc = false;
          while (c) {
            if (c === cur) { cyc = true; break; }
            c = L.find(x => x.uuid === c.parentLayerUUID) || null;
          }
          if (!cyc) {
            cur.parentLayerUUID = t ? t.uuid : null;
            if ("parentLayer" in cur) cur.parentLayer = t || null;
          }
          if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
        };
      }
      const hasKids = L.some(l => l.parentLayerUUID === cur.uuid), gb = document.getElementById("wd-ge-btn");
      if (gb) {
        gb.style.display = hasKids ? "block" : "none";
        gb.textContent = window.__wdGE ? "Exit Group Edit" : "Group Edit";
        gb.classList.toggle("on", Boolean(window.__wdGE));
      }
      const sel = document.getElementById("wd-lc-sel");
      if (sel && document.activeElement !== sel) {
        const opts = '<option value="">None</option>' + L.filter(x => x !== cur).map(x => '<option value="' + x.uuid + '"' + (cur.parentLayerUUID === x.uuid ? ' selected' : '') + '>' + (x.name || 'Layer') + '</option>').join('');
        if (sel.innerHTML !== opts) sel.innerHTML = opts;
      }
    } catch (e) {}
  }, 80);
})();
