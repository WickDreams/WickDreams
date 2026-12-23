import "./WickDreamsRigSync";
window.wickCleanRAMAndCache = function(manual) {
  let freed = 0;
  const proj = window.project || (window.editor && window.editor.project);
  if (proj && proj.history) {
    if (manual) {
      proj.history._redoStack = [];
      if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 4) {
        proj.history._undoStack = proj.history._undoStack.slice(-4);
      }
      proj.history._snapshots = {};
    } else if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 16) {
      proj.history._undoStack = proj.history._undoStack.slice(-16);
    }
  }
  if (window.Wick && window.Wick.ObjectCache) {
    const before = window.Wick.ObjectCache.getAllObjects().length;
    window.Wick.ObjectCache.removeTemporaryObjects();
    if (proj) window.Wick.ObjectCache.removeUnusedObjects(proj);
    const after = window.Wick.ObjectCache.getAllObjects().length;
    freed = Math.max(0, before - after);
  }
  if (window.caches && window.caches.keys) {
    window.caches.keys().then(keys => keys.forEach(k => window.caches.delete(k))).catch(() => {});
  }
  return freed;
};
setInterval(() => {
  if (window.localStorage && localStorage.getItem("WickDreamsAutoCleanRAM") === "true") {
    window.wickCleanRAMAndCache(false);
  }
}, 45000);

/*
 * Copyright 2020 WICKLETS LLC
 *
 * This file is part of Wick Editor.
 *
 * Wick Editor is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Wick Editor is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Wick Editor.  If not, see <https://www.gnu.org/licenses/>.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import Editor from './Editor/Editor';
import * as serviceWorker from './serviceWorker';
import initializeDefaultFileHandlers from './files/filehandler';
import { initAndroidPlatform } from './tauri-android';

// Android-specific overrides must run before the default file handlers,
// so filehandler.js sees window.saveFileFromWick already set and wraps it.
initAndroidPlatform();

// Creates file handlers in the window.
initializeDefaultFileHandlers();

ReactDOM.render(<Editor />, document.getElementById('root'));

// If you want your app to work offline and load faster, you can change
// unregister() to register() below. Note this comes with some pitfalls.
// Learn more about service workers: http://bit.ly/CRA-PWA
serviceWorker.unregister();

window.addEventListener("beforeunload", function (e) {
  e.preventDefault();
  e.returnValue = "";
  return "";
});

window.__wdNativePolish = true;
setInterval(() => {
  try {
    const p = window.project || (window.editor && window.editor.project);
    if (!p || !p.root) return;
    const hideBorders = localStorage.getItem("wa_hide_borders") === "true";
    const walkClips = (tl) => {
      if (!tl || !tl.layers) return;
      tl.layers.forEach(l => (l.frames || []).forEach(f => (f.clips || []).forEach(c => {
        if (c.view && c.view.group) {
          c.view.group.selected = hideBorders ? false : c.view.group.selected;
        }
        if (c.timeline) walkClips(c.timeline);
      })));
    };
    if (hideBorders) walkClips(p.root.timeline);
  } catch (e) {}
}, 250);
