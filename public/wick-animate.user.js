"use strict";

function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: !0, configurable: !0, writable: !0 }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, r) { if ("object" != typeof t || !t) return t; var e = t[Symbol.toPrimitive]; if (void 0 !== e) { var i = e.call(t, r || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === r ? String : Number)(t); }
(function () {
  const injectAll = setInterval(() => {
    if (!window.Wick || !Wick.Layer || !Wick.Frame || !Wick.Timeline || !Wick.Project || !Wick.View || !Wick.View.Clip) return;
    if (window.__waAllEngineMethodsInjected) {
      clearInterval(injectAll);
      return;
    }
    window.__waAllEngineMethodsInjected = true;
    clearInterval(injectAll);
    const applyMethods = (proto, objLit) => {
      Object.getOwnPropertyNames(objLit).forEach(k => Object.defineProperty(proto, k, Object.getOwnPropertyDescriptor(objLit, k)));
    };
    applyMethods(Wick.Layer.prototype, {
      _getPrimaryTransform() {
        const frame = this.activeFrame;
        if (!frame) return null;
        const obj = frame.clips && frame.clips[0] || frame.paths && frame.paths[0];
        if (!obj) return null;
        return {
          x: obj.x || 0,
          y: obj.y || 0,
          rotation: obj.rotation || 0,
          scaleX: obj.scaleX || 1,
          scaleY: obj.scaleY || 1
        };
      },
      syncLastKnownTransform() {
        this._lastParentTransform = this._getPrimaryTransform();
      },
      applyDeltaToChildLayers() {
        if (this.activeFrame) {
          [].concat(this.activeFrame.clips || [], this.activeFrame.paths || []).forEach(o => {
            delete o._preTweenX;
          });
        }
        if (!this.parent || !this.parent.layers) return;
        const curr = this._getPrimaryTransform();
        const prev = this._lastParentTransform;
        this._lastParentTransform = curr;
        if (!curr || !prev) return;
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dRot = curr.rotation - prev.rotation;
        const dSX = prev.scaleX ? curr.scaleX / prev.scaleX : 1;
        const dSY = prev.scaleY ? curr.scaleY / prev.scaleY : 1;
        if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001 && Math.abs(dRot) < 0.0001 && Math.abs(dSX - 1) < 0.0001 && Math.abs(dSY - 1) < 0.0001) {
          return;
        }
        const rad = dRot * Math.PI / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        this.parent.layers.forEach(childLayer => {
          if (childLayer.parentLayerUUID !== this.uuid) return;
          const cFrame = childLayer.activeFrame;
          if (!cFrame) return;
          const items = [].concat(cFrame.clips || [], cFrame.paths || []);
          items.forEach(item => {
            // Position relative to parent pivot
            let rx = (item.x || 0) - prev.x;
            let ry = (item.y || 0) - prev.y;
            rx *= dSX;
            ry *= dSY;
            const rotX = rx * cos - ry * sin;
            const rotY = rx * sin + ry * cos;
            item.x = curr.x + rotX;
            item.y = curr.y + rotY;
            if (item.rotation !== undefined) item.rotation = (item.rotation || 0) + dRot;
            if (item.scaleX !== undefined) item.scaleX = (item.scaleX || 1) * dSX;
            if (item.scaleY !== undefined) item.scaleY = (item.scaleY || 1) * dSY;
          });
          if (childLayer.view) childLayer.view.render();
          childLayer.applyDeltaToChildLayers();
        });
      }
    });
    applyMethods(Wick.Frame.prototype, {
      cut() {
        // Can't cut a frame that doesn't beolong to a timeline + layer
        if (!this.parentTimeline) return;

        // Also cut active frames on any child layers parented to this frame's layer
        if (!this._isCuttingChild && this.parent && this.parentTimeline.layers) {
          const pLayerUUID = this.parent.uuid;
          const playheadPos = this.parentTimeline.playheadPosition;
          this.parentTimeline.layers.forEach(childLayer => {
            if (childLayer.parentLayerUUID === pLayerUUID) {
              const childFrame = childLayer.activeFrame;
              if (childFrame && childFrame.length > 1 && childFrame.inPosition(playheadPos)) {
                childFrame._isCuttingChild = true;
                try {
                  childFrame.cut();
                } finally {
                  childFrame._isCuttingChild = false;
                }
              }
            }
          });
        }

        // Can't cut a frame with length 1
        if (this.length === 1) return;

        // Can't cut a frame that isn't under the playhead
        var playheadPosition = this.parentTimeline.playheadPosition;
        if (!this.inPosition(playheadPosition)) return;

        // Create right half (leftover) frame
        var rightHalf = this.copy();
        rightHalf.identifier = null;
        rightHalf.removeSound();
        rightHalf.removeAllTweens();
        rightHalf.start = playheadPosition = playheadPosition;

        // Cut this frame shorter
        this.end = playheadPosition - 1;

        // Add right frame
        this.parentLayer.addFrame(rightHalf);
      }
    });
    applyMethods(Wick.Timeline.prototype, {
      set playheadPosition(playheadPosition) {
        let changed = this._playheadPosition !== playheadPosition; // Automatically clear selection when any playhead in the project moves
        if (this.project && this._playheadPosition !== playheadPosition && this.parentClip.isFocus) {
          const prevSel = this.project.selection.getSelectedObjects();
          const prevClip = Array.isArray(prevSel) ? prevSel.find(o => o && o.classname === "Clip") : prevSel && prevSel.classname === "Clip" ? prevSel : null;
          const prevLayer = prevClip && prevClip.parentLayer;
          const prevId = prevClip && prevClip.identifier;
          this.project.selection.clear('Canvas');
          this.project.resetTools();
          this._reselectAfterMove = prevLayer ? {
            layer: prevLayer,
            identifier: prevId
          } : null;
        }
        this._playheadPosition = playheadPosition;
        if (this._playheadPosition < 1) {
          this._playheadPosition = 1;
        }

        // Automatically apply tween transforms on child frames when playhead moves
        this.activeFrames.forEach(frame => {
          const items = [].concat(frame.clips || [], frame.paths || [], frame.images || [], frame.texts || []);
          if (frame.tweens && frame.tweens.length > 0) {
            items.forEach(item => {
              if (item._preTweenX === undefined) {
                item._preTweenX = item.x || 0;
                item._preTweenY = item.y || 0;
                item._preTweenRot = item.rotation || 0;
                item._preTweenSX = item.scaleX || 1;
                item._preTweenSY = item.scaleY || 1;
              } else {
                item.x = item._preTweenX;
                item.y = item._preTweenY;
                if (item.rotation !== undefined) item.rotation = item._preTweenRot;
                if (item.scaleX !== undefined) item.scaleX = item._preTweenSX;
                if (item.scaleY !== undefined) item.scaleY = item._preTweenSY;
              }
            });
            frame.applyTweenTransforms();
          } else {
            items.forEach(item => {
              delete item._preTweenX;
            });
          }
          frame.updateClipTimelinesForAnimationType();
        });

        // Propagate parent layer tween offsets to any child layers
        const layers = this.layers || [];
        const applyChildTween = parentLayer => {
          const pFrame = parentLayer.activeFrame;
          if (!pFrame) return;
          const pObj = pFrame.clips && pFrame.clips[0] || pFrame.paths && pFrame.paths[0] || pFrame.images && pFrame.images[0] || pFrame.texts && pFrame.texts[0];
          if (!pObj || pObj._preTweenX === undefined) return;
          const dx = (pObj.x || 0) - pObj._preTweenX;
          const dy = (pObj.y || 0) - pObj._preTweenY;
          const dRot = (pObj.rotation || 0) - pObj._preTweenRot;
          const dSX = pObj._preTweenSX ? (pObj.scaleX || 1) / pObj._preTweenSX : 1;
          const dSY = pObj._preTweenSY ? (pObj.scaleY || 1) / pObj._preTweenSY : 1;
          if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001 && Math.abs(dRot) < 0.0001 && Math.abs(dSX - 1) < 0.0001 && Math.abs(dSY - 1) < 0.0001) return;
          const rad = dRot * Math.PI / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          layers.forEach(childLayer => {
            if (childLayer.parentLayerUUID !== parentLayer.uuid) return;
            const cFrame = childLayer.activeFrame;
            if (!cFrame) return;
            const cItems = [].concat(cFrame.clips || [], cFrame.paths || [], cFrame.images || [], cFrame.texts || []);
            cItems.forEach(ci => {
              let rx = (ci.x || 0) - pObj._preTweenX;
              let ry = (ci.y || 0) - pObj._preTweenY;
              rx *= dSX;
              ry *= dSY;
              const rotX = rx * cos - ry * sin;
              const rotY = rx * sin + ry * cos;
              ci.x = (pObj.x || 0) + rotX;
              ci.y = (pObj.y || 0) + rotY;
              if (ci.rotation !== undefined) ci.rotation = (ci.rotation || 0) + dRot;
              if (ci.scaleX !== undefined) ci.scaleX = (ci.scaleX || 1) * dSX;
              if (ci.scaleY !== undefined) ci.scaleY = (ci.scaleY || 1) * dSY;
            });
            applyChildTween(childLayer);
          });
        };
        layers.forEach(l => {
          if (!l.parentLayerUUID) applyChildTween(l);
        });
        if (changed && this.parentClip) {
          this.parentClip._onVisualDirty();
        }
        if (changed && this._reselectAfterMove) {
          const {
            layer,
            identifier
          } = this._reselectAfterMove;
          this._reselectAfterMove = null;
          const newFrame = layer && layer.activeFrame;
          const matchClip = newFrame && newFrame.clips && (newFrame.clips.find(c => c.identifier === identifier) || newFrame.clips[0]);
          if (matchClip && this.project && this.project.selection) {
            this.project.selection.select(matchClip);
          }
        }
      }
    });
    applyMethods(Wick.Project.prototype, {
      playAudioScrubSounds() {
        if (this.playing) return;
        let targetLayers = [...this.activeTimeline.layers];
        if (this.focus && !this.focus.isRoot && this.root && this.root.timeline) {
          const baseStart = this.focus.parentFrame && this.focus.parentFrame.projectFrameStart || 1;
          const syncedRootFrame = Math.max(1, baseStart + this.activeTimeline.playheadPosition - 1);
          if (this.root.timeline.playheadPosition !== syncedRootFrame) {
            this.root.timeline.playheadPosition = syncedRootFrame;
          }
          targetLayers = targetLayers.concat(this.root.timeline.layers);
        }
        targetLayers.forEach(layer => {
          // We want to start activated sounds, adjust time of active sounds, and stop deactivated sounds.
          // If audioScrubSounds doesn't have a sound for this layer:
          //     Create a new sound object
          // Else if the current frame doesn't have a sound:
          //     Stop the previous sound
          // Else if the active sound didn't change:
          //     Move the sound to the new time
          // Else if the active sound changed:
          //     Stop the previous sound and create a new sound object
          const frame = layer.activeFrame;
          if (!frame) return;
          const frameUUID = frame.uuid,
            soundAsset = frame.sound;
          let stopPrevSound = false,
            startNewSound = false,
            moveExistingSound = false;
          if (!(layer.uuid in this.audioScrubSounds)) {
            // No sound currently playing for this layer
            if (soundAsset) {
              // If the new frame has a sound, start playing it
              startNewSound = true;
              moveExistingSound = true;
            }
          } else if (!soundAsset) {
            // Sound currently playing, but new frame has no sound
            stopPrevSound = true;
          } else if (frameUUID === this.audioScrubSounds[layer.uuid].frameUUID) {
            // Stayed inside last frame with sound
            moveExistingSound = true;
          } else {
            // Switched to new frame with sound
            stopPrevSound = true;
            startNewSound = true;
            moveExistingSound = true;
          }
          if (stopPrevSound) {
            this.audioScrubSounds[layer.uuid].stopSound();
          }
          if (startNewSound) {
            // Initializing an object (entering frame or audio scrubbing first time)
            this.audioScrubSounds[layer.uuid] = {
              frameUUID,
              soundAsset,
              soundID: null,
              autostopID: null,
              playSound(options) {
                // Cancel the function that auto-stops the sound after a frame
                if (this.autostopID) {
                  // Sound already started
                  clearTimeout(this.autostopID);
                  soundAsset._howl.seek(options.seekMS / 1000, this.soundID);
                } else {
                  // Initiate sound
                  this.soundID = soundAsset.play(options);
                }
                // frame length in ms
                this.autostopID = setTimeout(this.stopSound, 1000 / soundAsset.project.framerate);
              },
              stopSound() {
                // Stop sound asset and clean up
                soundAsset.stop(this.soundID);
                clearTimeout(this.autostopID);
                delete soundAsset.project.audioScrubSounds[layer.uuid];
              }
            };
          }
          if (moveExistingSound) {
            this.audioScrubSounds[layer.uuid].playSound({
              seekMS: frame.playheadSoundOffsetMS + frame.soundStart,
              volume: frame.soundVolume,
              loop: frame.soundLoop
            });
          }
        });
      }
    });
    applyMethods(Wick.View.Clip.prototype, {
      generateBorder() {
        var group = new this.paper.Group({
          insert: false
        });
        group.locked = true;
        group.data.wickType = 'clip_border_' + this.model.uuid;
        if (typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateHideClipBorders") === "true") {
          return group;
        }
        var bounds = this.bounds;

        // Change border colors based on if the Clip caused an error
        var strokeColor = Wick.View.Clip.BORDER_STROKE_COLOR_NORMAL;
        if (this.model.project.error && this.model.project.error.uuid === this.model.uuid) {
          strokeColor = Wick.View.Clip.BORDER_STROKE_COLOR_HAS_CODE_ERROR;
        } else if (this.model.hasContentfulScripts) {
          strokeColor = Wick.View.Clip.BORDER_STROKE_COLOR_HAS_CODE;
        }
        var border = new paper.Path.Rectangle({
          name: 'border',
          from: bounds.topLeft,
          to: bounds.bottomRight,
          strokeWidth: Wick.View.Clip.BORDER_STROKE_WIDTH / this.paper.view.zoom,
          strokeColor: strokeColor,
          insert: false
        });
        group.addChild(border);
        group.pivot = this.model.pivot || new this.paper.Point(0, 0);
        group.matrix.translate(this.group.pivot.multiply(-1)).prepend(new paper.Matrix(this.model.transformation.matrix));
        return group;
      }
    });
  }, 200);
})();
(function () {
  if (typeof paper !== "undefined" && !window.__waSWInjected) {
    window.__waSWInjected = true;
    /*
     * Copyright 2020 WICKLETS LLC
     *
     * This file is part of Wick Engine.
     *
     * Wick Engine is free software: you can redistribute it and/or modify
     * it under the terms of the GNU General Public License as published by
     * the Free Software Foundation, either version 3 of the License, or
     * (at your option) any later version.
     *
     * Wick Engine is distributed in the hope that it will be useful,
     * but WITHOUT ANY WARRANTY; without even the implied warranty of
     * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
     * GNU General Public License for more details.
     *
     * You should have received a copy of the GNU General Public License
     * along with Wick Engine.  If not, see <https://www.gnu.org/licenses/>.
     */

    class SelectionWidget {
      /**
       * Creates a SelectionWidget
       */
      constructor(args) {
        _defineProperty(this, "_shearPoint", (point, shearX, shearY, pivot) => {
          if (!pivot) pivot = new paper.Point(0, 0);
          let d = point.subtract(pivot);
          return pivot.add(d.add(d.y * shearX, d.x * shearY));
        });
        if (!args) args = {};
        if (!args.layer) args.layer = paper.project.activeLayer;
        this._layer = args.layer;
        this._item = new paper.Group({
          insert: false
        });
        let startPath = new paper.Path.Circle({
          radius: SelectionWidget.ENDPOINT_RADIUS,
          fillColor: SelectionWidget.BOX_STROKE_COLOR,
          insert: false,
          applyMatrix: false,
          data: {
            handleType: 'gradient-point',
            handleEdge: 'start'
          }
        });
        let endPath = new paper.Path.Circle({
          radius: SelectionWidget.ENDPOINT_RADIUS,
          fillColor: SelectionWidget.BOX_STROKE_COLOR,
          insert: false,
          applyMatrix: false,
          data: {
            handleType: 'gradient-point',
            handleEdge: 'end'
          }
        });
        let linePath = new paper.Path.Line({
          from: [0, 0],
          to: [0, 0],
          insert: false,
          strokeColor: SelectionWidget.BOX_STROKE_COLOR,
          strokeWidth: SelectionWidget.BOX_STROKE_WIDTH,
          strokeScaling: false,
          applyMatrix: false
        });
        let hoverStop = this._buildGradientStop(true);
        this._gradientGUI = {
          container: new paper.Group({
            applyMatrix: false,
            data: {
              isSelectionBoxGUI: true
            }
          }),
          startPath,
          endPath,
          linePath,
          stops: [],
          selectedStop: null,
          hoverStop,
          createdStopOnDown: false,
          stroke: false,
          radial: false,
          startpoint: new paper.Point(0, 0),
          endpoint: new paper.Point(0, 0),
          lineVector: new paper.Point(0, 0)
        };
      }
      /**
       * The item containing the widget GUI
       */
      get item() {
        return this._item;
      }

      /**
       * The layer to add the widget GUI item to.
       */
      get layer() {
        return this._layer;
      }
      set layer(layer) {
        this._layer = layer;
      }

      /**
       * The rotation of the selection box GUI.
       */
      get boxRotation() {
        return this._boxRotation;
      }
      set boxRotation(boxRotation) {
        this._boxRotation = boxRotation;
      }

      /**
       * The horizontal shear of the selection box GUI.
       */
      get boxShear() {
        return this._boxShear;
      }
      set boxShear(boxShear) {
        this._boxShear = boxShear;
      }

      /**
       * The items currently inside the selection widget
       */
      get itemsInSelection() {
        return this._itemsInSelection;
      }

      /**
       * The point to rotate/scale the widget around.
       */
      get pivot() {
        return this._pivot;
      }
      set pivot(pivot) {
        this._pivot = pivot;
      }

      /**
       * The position of the top left corner of the selection box.
       */
      get position() {
        return this._shearPoint(this._boundingBox.topLeft, this.shear, 0, this.pivot).rotate(this.rotation, this.pivot);
      }
      set position(position) {
        var d = position.subtract(this.position);
        this.translateSelection(d);
      }

      /**
       * The width of the selection.
       */
      get width() {
        return this._boundingBox.width;
      }
      set width(width) {
        var d = width / this.width;
        if (d === 0) d = 0.001;
        this.scaleSelection(new paper.Point(d, 1.0));
      }

      /**
       * The height of the selection.
       */
      get height() {
        return this._boundingBox.height;
      }
      set height(height) {
        var d = height / this.height;
        this.scaleSelection(new paper.Point(1.0, d));
      }

      /**
       * The rotation of the selection.
       */
      get rotation() {
        return this._boxRotation;
      }
      set rotation(rotation) {
        var d = rotation - this.rotation;
        this.rotateSelection(d);
      }

      /**
       * The horizontal shear of the selection.
       */
      get shear() {
        return this._boxShear;
      }
      set shear(shear) {
        var d = shear - this.shear;
        this.transformSelection(new paper.Matrix().shear(d, 0));
      }

      /**
       * Flip the selected items horizontally.
       */
      flipHorizontally() {
        this.scaleSelection(new paper.Point(-1.0, 1.0));
      }

      /**
       * Flip the selected items vertically.
       */
      flipVertically() {
        this.scaleSelection(new paper.Point(1.0, -1.0));
      }

      /**
       * The bounding box of the widget.
       */
      get boundingBox() {
        return this._boundingBox;
      }

      /**
       * The current transformation being done to the selection widget.
       * @type {string}
       */
      get currentTransformation() {
        return this._currentTransformation;
      }
      set currentTransformation(currentTransformation) {
        if (['translate', 'scale-edge', 'scale-corner', 'rotate', 'move-pivot', 'gradient-stop', 'gradient-point', 'gradient-none'].indexOf(currentTransformation) === -1) {
          console.error('Paper.SelectionWidget: Invalid transformation type: ' + currentTransformation);
          currentTransformation = null;
        } else {
          this._currentTransformation = currentTransformation;
        }
      }

      /**
       * Build a new SelectionWidget GUI around some items.
       * @param {number} boxRotation - the rotation of the selection GUI. Optional, defaults to 0
       * @param {paper.Item[]} items - the items to build the GUI around
       * @param {paper.Point} pivot - the pivot point that the selection rotates around. Defaults to (0,0)
       * @param {string|boolean} useGradientGUI - whether to use a gradient editing GUI. Defaults to false
       */
      build(args) {
        if (!args) args = {};
        if (!args.boxRotation) args.boxRotation = 0;
        if (!args.boxShear) args.boxShear = 0;
        if (!args.items) args.items = [];
        if (!args.pivot) args.pivot = new paper.Point();
        this._itemsInSelection = args.items;
        this._boxRotation = args.boxRotation;
        this._boxShear = args.boxShear;
        this._pivot = args.pivot;
        this._useGradientGUI = args.useGradientGUI;
        this._boundingBox = this._calculateBoundingBox();
        this.item.remove();
        this.item.removeChildren();
        if (this._ghost) {
          this._ghost.remove();
          if (this.item) this.item.visible = true;
        }
        if (this._pivotPointHandle) {
          this._pivotPointHandle.remove();
        }
        if (this._itemsInSelection.length > 0) {
          this._center = this._calculateBoundingBoxOfItems(this._itemsInSelection).center;
          if (args.useGradientGUI) {
            this._buildGradientGUI(args.selectedStopIndex);
          } else {
            this._buildGUI();
          }
          this.layer.addChild(this.item);
          this._pivotPointHandle.bringToFront();
        }
      }

      /**
       *
       */
      startTransformation(item, e) {
        if (this._useGradientGUI) {
          return this.startGradientTransformation(item, e);
        }
        this._ghost = this._buildGhost();
        this._layer.addChild(this._ghost);
        if (item.data.handleType === 'pivot') {
          this.currentTransformation = 'move-pivot';
          this._newPivot = this.pivot;
          this._initialPivotPos = item.position.clone();
          this._ghost.remove();
        } else if (item.data.handleType === 'rotation') {
          this.currentTransformation = 'rotate';
        } else if (item.data.handleType === 'scale') {
          if (item.data.handleEdge.includes('Center')) {
            this.currentTransformation = 'scale-edge';
            this._strokeBoundingBox = this._calculateStrokeBoundingBox();
          } else {
            this.currentTransformation = 'scale-corner';
          }
        } else {
          this.currentTransformation = 'translate';
        }
        this._initialPoint = e.point;
        this._truePivot = this.pivot;
        this._detectEdgeSkew = 'scale';
        this._ghost.data.offset = new paper.Point(0, 0);
        this._ghost.data.scale = new paper.Point(1, 1);
        this._ghost.data.transform = new paper.Matrix();
        this._liveOffset = new paper.Point(0, 0);
        this._liveRotation = 0;
        this._liveScale = new paper.Point(1, 1);
        this._liveTransform = new paper.Matrix();
      }

      /**
       *
       */
      updateTransformation(item, e) {
        if (this.currentTransformation && this.currentTransformation.substring(0, 8) === 'gradient') {
          return this.updateGradientTransformation(item, e);
        }
        var modifiers = {
          skew: !!(e.modifiers.command || typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateMobileSkew") === "true"),
          // Skew when Ctrl/Cmd pressed
          center: !e.modifiers.alt,
          // Always scale from center unless Alt pressed
          constrain: e.modifiers.shift // Never retain proportions unless Shift pressed
        };
        var topLeft = item.data.handleEdge === 'topCenter' || item.data.handleEdge === 'leftCenter';
        var vertical = item.data.handleEdge === 'topCenter' || item.data.handleEdge === 'bottomCenter';
        this._ghost.matrix.reset();
        this._ghost.rotate(-this.boxRotation, this.pivot).shear(-this.boxShear, 0, this.pivot);
        let unrotatedBounds = this._ghost.bounds.clone();
        if (modifiers.center) {
          this._truePivot = this.pivot;
        } else if (this.currentTransformation === 'scale-edge') {
          this._truePivot = topLeft ? this._ghost.bounds.bottomRight : this._ghost.bounds.topLeft;
        } else {
          let bounds = this._ghost.bounds;
          switch (item.data.handleEdge) {
            case 'topRight':
              this._truePivot = bounds.bottomLeft;
              break;
            case 'topLeft':
              this._truePivot = bounds.bottomRight;
              break;
            case 'bottomRight':
              this._truePivot = bounds.topLeft;
              break;
            case 'bottomLeft':
              this._truePivot = bounds.topRight;
              break;
          }
        }
        let unrotatedPivot = this._truePivot;
        this._truePivot = this._shearPoint(this._truePivot, this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
        if (this.currentTransformation === 'move-pivot') {
          const basePivotPos = this._initialPivotPos || this.pivot;
          item.position = basePivotPos;
          var initialDelta = e.point.subtract(this._initialPoint);
          if (modifiers.constrain) {
            var direction = new paper.Point({
              length: 1,
              angle: Math.round(initialDelta.angle / 45) * 45
            });
            initialDelta = initialDelta.project(direction);
          } else if (modifiers.center) {
            let {
              topLeft,
              bottomLeft,
              bottomRight,
              topRight,
              topCenter,
              leftCenter,
              bottomCenter,
              rightCenter,
              center
            } = unrotatedBounds;
            let snapPoints = [topLeft, bottomLeft, bottomRight, topRight, topCenter, leftCenter, bottomCenter, rightCenter, center];
            let matrix = new paper.Matrix().translate(this.pivot).rotate(this.boxRotation).shear(this.boxShear, 0).translate(-this.pivot.x, -this.pivot.y);
            for (let snapPoint of snapPoints) {
              snapPoint = matrix.transform(snapPoint);
              if (snapPoint.getDistance(e.point) <= SelectionWidget.PIVOT_SNAP_THRESHOLD / paper.view.zoom) {
                initialDelta = snapPoint.subtract(item.position);
                break;
              }
            }
          }
          item.position = basePivotPos.add(initialDelta);
          this._newPivot = item.position.clone();
        } else if (this.currentTransformation === 'translate') {
          this._ghost.matrix.reset();
          var initialDelta = e.point.subtract(this._initialPoint);
          if (modifiers.constrain) {
            var direction = new paper.Point({
              length: 1,
              angle: Math.round(initialDelta.angle / 45) * 45
            });
            initialDelta = initialDelta.project(direction);
          }
          this._ghost.data.offset = initialDelta;
          this._ghost.translate(initialDelta);
        } else if (this.currentTransformation === 'rotate') {
          this._ghost.matrix.reset();
          var rotateDelta = e.point.subtract(this._truePivot).angle - this._initialPoint.subtract(this._truePivot).angle;
          if (modifiers.constrain) {
            rotateDelta = Math.round(rotateDelta / 45) * 45;
          }
          this._ghost.rotate(rotateDelta, this._truePivot);
        } else if (this.currentTransformation === 'scale-corner') {
          const isUniform = !!(modifiers.constrain || window.localStorage && localStorage.getItem('wickAnimateUniformTransform') === 'true');
          var deltaLocal = this._shearPoint(e.point.subtract(this._initialPoint).rotate(-this.boxRotation), -this.boxShear, 0),
            cornerLocal = this._shearPoint(item.position.rotate(-this.boxRotation, this.pivot), -this.boxShear, 0, this.pivot),
            distCorner = cornerLocal.subtract(unrotatedPivot),
            distMovedCorner = distCorner.add(deltaLocal);
          var scaleFactor = distMovedCorner.divide(distCorner);
          if (Math.abs(distCorner.x) < 1e-4) scaleFactor.x = isUniform ? Number.MIN_VALUE : 1;
          if (Math.abs(distCorner.y) < 1e-4) scaleFactor.y = isUniform ? Number.MIN_VALUE : 1;
          if (isUniform) {
            if (Math.abs(scaleFactor.x) < Math.abs(scaleFactor.y)) {
              scaleFactor.x = Math.sign(scaleFactor.x) * Math.abs(scaleFactor.y);
            } else {
              scaleFactor.y = Math.sign(scaleFactor.y) * Math.abs(scaleFactor.x);
            }
          }
          this._ghost.data.scale = scaleFactor;
          this._ghost.scale(scaleFactor, unrotatedPivot);
          this._ghost.shear(this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
        } else {
          var deltaLocal = this._shearPoint(e.point.subtract(this._initialPoint).rotate(-this.boxRotation), -this.boxShear, 0),
            edgeLocal = this._shearPoint(item.position.rotate(-this.boxRotation, this.pivot), -this.boxShear, 0, this.pivot),
            distEdge = edgeLocal.subtract(unrotatedPivot),
            distMovedEdge = distEdge.add(deltaLocal);
          var scaleFactor = distMovedEdge.divide(distEdge);
          var shearFactor = deltaLocal.divide(distEdge.y, distEdge.x);
          this._ghost.data.transform.reset();
          if (this._detectEdgeSkew && !(typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateMobileSkew") !== "true" && !e.modifiers.command)) {
            if (e.modifiers.command || e.modifiers.alt || e.modifiers.shift) this._detectEdgeSkew = false;else {
              const SKEW_SWITCH_DISTANCE = 10 / paper.view.zoom;
              let tangent = vertical ? new paper.Point(1, 0) : new paper.Point(0, 1);
              tangent = this._shearPoint(tangent, this.boxShear, 0).rotate(this.boxRotation).normalize();
              let initialDelta = e.point.subtract(this._initialPoint);
              let skewComp = initialDelta.project(tangent),
                scaleComp = initialDelta.project([tangent.y, -tangent.x]);
              if (this._detectEdgeSkew === 'scale' && scaleComp.length <= SKEW_SWITCH_DISTANCE && skewComp.length >= SKEW_SWITCH_DISTANCE) this._detectEdgeSkew = 'skew';else if (this._detectEdgeSkew === 'skew' && scaleComp.length >= SKEW_SWITCH_DISTANCE) this._detectEdgeSkew = 'scale';
            }
          }
          if ((!modifiers.skew || modifiers.skew && e.modifiers.shift) && this._detectEdgeSkew !== 'skew') {
            var scaleFactor = distMovedEdge.divide(distEdge);
            if (vertical) scaleFactor.x = 1;else scaleFactor.y = 1;
            this._ghost.data.transform.scale(scaleFactor);
          }
          if (modifiers.skew || this._detectEdgeSkew === 'skew') {
            var shearFactor = deltaLocal.divide(this._ghost.bounds.height, this._ghost.bounds.width);
            if (vertical) {
              shearFactor.y = 0;
              shearFactor.x *= this._ghost.bounds.height / distEdge.y;
            } else {
              shearFactor.x = 0;
              shearFactor.y *= this._ghost.bounds.width / distEdge.x;
            }
            this._ghost.data.transform.shear(shearFactor);
          }
          this._ghost.translate(unrotatedPivot.multiply(-1)).transform(this._ghost.data.transform).translate(unrotatedPivot);
          this._ghost.shear(this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
        }
        if (this.currentTransformation === "translate" && this._ghost.data.offset) {
          const step = this._ghost.data.offset.subtract(this._liveOffset);
          if (step.x !== 0 || step.y !== 0) {
            this.translateSelection(step);
            if (this.item) this.item.position = this.item.position.add(step);
            if (this._pivotPointHandle) this._pivotPointHandle.position = this.pivot;
            this._getDescendantPaperItems().forEach(ci => {
              ci.position = ci.position.add(step);
            });
            this._liveOffset = this._ghost.data.offset.clone();
          }
        } else if (this.currentTransformation === "rotate") {
          const dAng = this._ghost.rotation - this._liveRotation;
          if (dAng !== 0) {
            const piv = this._truePivot;
            this.rotateSelection(dAng, piv);
            if (this.item) this.item.rotate(dAng, piv);
            if (this._pivotPointHandle) this._pivotPointHandle.position = this.pivot;
            this._getDescendantPaperItems().forEach(ci => {
              ci.rotate(dAng, piv);
            });
            this._liveRotation = this._ghost.rotation;
          }
        } else if (this.currentTransformation === "scale-corner" && this._ghost.data.scale) {
          const sc = this._ghost.data.scale;
          if (sc.x !== 0 && sc.y !== 0 && this._liveScale.x !== 0 && this._liveScale.y !== 0) {
            const stepSc = new paper.Point(sc.x / this._liveScale.x, sc.y / this._liveScale.y);
            if (stepSc.x !== 1 || stepSc.y !== 1) {
              const piv = this._truePivot;
              this.scaleSelection(stepSc, piv);
              if (this.item) this.item.scale(stepSc, piv);
              if (this._pivotPointHandle) this._pivotPointHandle.position = this.pivot;
              this._getDescendantPaperItems().forEach(ci => {
                ci.scale(stepSc, piv);
              });
              this._liveScale = sc.clone();
            }
          }
        } else if (this.currentTransformation === "scale-edge" && this._ghost.data.transform) {
          const tr = this._ghost.data.transform;
          if (!this._liveTransform) this._liveTransform = new paper.Matrix();
          try {
            const inv = this._liveTransform.inverted();
            if (inv) {
              const piv = this._truePivot;
              const savedPivot = this.pivot.clone();
              this.transformSelection(inv, piv);
              this.pivot = savedPivot.clone();
              this.transformSelection(tr, piv);
              this.pivot = savedPivot;
              if (this.item) this.item.visible = false;
              if (this._pivotPointHandle) this._pivotPointHandle.position = this.pivot;
              this._liveTransform = tr.clone();
            }
          } catch (e) {}
        }
      }

      /**
       *
       */

      _getDescendantPaperItems() {
        const items = [];
        const seenLayers = new Set();
        const selectedLayerUUIDs = new Set();
        this._itemsInSelection.forEach(item => {
          const uuid = item && item.data && item.data.wickUUID;
          const wickObj = uuid && window.Wick && window.Wick.ObjectCache && window.Wick.ObjectCache.getObjectByUUID(uuid);
          if (wickObj && wickObj.parentLayer) {
            selectedLayerUUIDs.add(wickObj.parentLayer.uuid);
          }
        });
        if (selectedLayerUUIDs.size === 0) return items;
        const firstUUID = this._itemsInSelection[0] && this._itemsInSelection[0].data && this._itemsInSelection[0].data.wickUUID;
        const firstObj = firstUUID && window.Wick && window.Wick.ObjectCache && window.Wick.ObjectCache.getObjectByUUID(firstUUID);
        const timeline = firstObj && firstObj.parentLayer && firstObj.parentLayer.parent;
        if (!timeline || !timeline.layers) return items;
        const childBorderTypes = new Set();
        const collectChildren = parentUUID => {
          timeline.layers.forEach(l => {
            if (l.parentLayerUUID === parentUUID && !seenLayers.has(l.uuid)) {
              seenLayers.add(l.uuid);
              const frame = l.activeFrame;
              if (frame && frame.clips) {
                frame.clips.forEach(c => childBorderTypes.add("clip_border_" + c.uuid));
              }
              if (frame && frame.view && frame.view.objectsLayer) {
                frame.view.objectsLayer.children.forEach(childItem => {
                  if (!this._itemsInSelection.includes(childItem)) {
                    items.push(childItem);
                  }
                });
              }
              collectChildren(l.uuid);
            }
          });
        };
        selectedLayerUUIDs.forEach(uuid => collectChildren(uuid));
        const activePaperProj = this.item && this.item.project || this._itemsInSelection[0] && this._itemsInSelection[0].project || paper && paper.project;
        if (childBorderTypes.size > 0 && activePaperProj && activePaperProj.layers) {
          const scan = node => {
            if (!node) return;
            if (node.data && childBorderTypes.has(node.data.wickType)) {
              items.push(node);
              return;
            }
            if (node.children) {
              node.children.forEach(scan);
            }
          };
          activePaperProj.layers.forEach(scan);
        }
        return items;
      }
      finishTransformation(item) {
        if (!this._currentTransformation) return;
        if (this.currentTransformation.substring(0, 8) === 'gradient') {
          return this.finishGradientTransformation();
        }
        this._ghost.remove();
        if (this.currentTransformation === 'move-pivot') {
          if (this._newPivot) this.pivot = this._newPivot;
          if (this._itemsInSelection.length === 1 && this._itemsInSelection[0] instanceof paper.Group) this._itemsInSelection[0].pivot = this._itemsInSelection[0].globalToLocal(this._newPivot);
        } else if (this.currentTransformation === 'translate') {
          const delta = this._ghost.data.offset.subtract(this._liveOffset || new paper.Point(0, 0));
          const childItems = this._getDescendantPaperItems();
          this.translateSelection(delta);
          childItems.forEach(ci => {
            ci.position = ci.position.add(delta);
          });
        } else if (this.currentTransformation === 'rotate') {
          const totalAngle = this._ghost.rotation;
          const remAngle = totalAngle - (this._liveRotation || 0);
          const piv = this._truePivot;
          const childItems = this._getDescendantPaperItems();
          this.boxRotation += totalAngle;
          this.rotateSelection(remAngle, piv);
          childItems.forEach(ci => {
            ci.rotate(remAngle, piv);
          });
        } else if (this.currentTransformation === 'scale-corner') {
          const sc = this._ghost.data.scale;
          const liveSc = this._liveScale || new paper.Point(1, 1);
          const remSc = new paper.Point(sc.x / liveSc.x, sc.y / liveSc.y);
          const piv = this._truePivot;
          const childItems = this._getDescendantPaperItems();
          this.scaleSelection(remSc, piv);
          childItems.forEach(ci => {
            ci.scale(remSc, piv);
          });
        } else {
          const tr = this._ghost.data.transform;
          const liveTr = this._liveTransform || new paper.Matrix();
          const piv = this._truePivot;
          try {
            const inv = liveTr.inverted();
            if (inv) this.transformSelection(inv, piv);
          } catch (e) {}
          const childItems = this._getDescendantPaperItems();
          this.transformSelection(tr, piv);
          childItems.forEach(ci => {
            var unrotatedPivot = piv.rotate(-this.boxRotation).shear(-this.boxShear, 0);
            ci.rotate(-this.boxRotation, piv).shear(-this.boxShear, 0, piv);
            ci.translate(unrotatedPivot.multiply(-1)).transform(tr).translate(unrotatedPivot);
            ci.shear(this.boxShear, 0, piv).rotate(this.boxRotation, piv);
          });

          // Paper.js matrix transforms are reversed.
          var mat = new paper.Matrix().rotate(this.boxRotation).shear(this.boxShear, 0).append(this._ghost.data.transform);
          var adj = mat.decompose();
          this.boxRotation = adj.rotation;
          this.boxShear = Math.tan(adj.skewing.x * Math.PI / 180) * adj.scaling.x / adj.scaling.y;
        }
        this._currentTransformation = null;
      }

      /**
       *
       */
      translateSelection(delta) {
        this._itemsInSelection.forEach(item => {
          item.position = item.position.add(delta);
        });
        this.pivot = this.pivot.add(delta);
      }

      /**
       *
       */
      rotateSelection(angle, pivot = this.pivot) {
        this._itemsInSelection.forEach(item => {
          item.rotate(angle, pivot);
        });
        this.pivot = this.pivot.rotate(angle, pivot);
      }

      /**
       *
       */
      scaleSelection(scale, pivot = this.pivot) {
        let unrotatedPivot = this._shearPoint(pivot.rotate(-this.boxRotation, this.pivot), -this.boxShear, 0, this.pivot);
        this._itemsInSelection.forEach(item => {
          item.rotate(-this.boxRotation, this.pivot).shear(-this.boxShear, 0, this.pivot);
          item.scale(scale, unrotatedPivot);
          item.shear(this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
        });
        var newPivot = unrotatedPivot.add(this.pivot.subtract(unrotatedPivot).multiply(scale));
        this.pivot = this._shearPoint(newPivot, this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
      }

      /**
       *
       */
      transformSelection(matrix, pivot = this.pivot) {
        let unrotatedPivot = this._shearPoint(pivot.rotate(-this.boxRotation, this.pivot), -this.boxShear, 0, this.pivot);
        this._itemsInSelection.forEach(item => {
          item.rotate(-this.boxRotation, this.pivot).shear(-this.boxShear, 0, this.pivot);
          item.translate(unrotatedPivot.multiply(-1)).transform(matrix).translate(unrotatedPivot);
          item.shear(this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
        });
        var newPivot = unrotatedPivot.add(this.pivot.subtract(unrotatedPivot).transform(matrix));
        this.pivot = this._shearPoint(newPivot, this.boxShear, 0, this.pivot).rotate(this.boxRotation, this.pivot);
      }
      _buildGUI() {
        this.item.addChild(this._buildBorder());
        if (this._itemsInSelection.length > 1) {
          this.item.addChildren(this._buildItemOutlines());
        }
        let guiElements = [];
        guiElements.push(this._buildRotationHotspot('topLeft'));
        guiElements.push(this._buildRotationHotspot('topRight'));
        guiElements.push(this._buildRotationHotspot('bottomLeft'));
        guiElements.push(this._buildRotationHotspot('bottomRight'));
        guiElements.push(this._buildScalingHandle('topLeft'));
        guiElements.push(this._buildScalingHandle('topRight'));
        guiElements.push(this._buildScalingHandle('bottomLeft'));
        guiElements.push(this._buildScalingHandle('bottomRight'));
        guiElements.push(this._buildScalingHandle('topCenter'));
        guiElements.push(this._buildScalingHandle('bottomCenter'));
        guiElements.push(this._buildScalingHandle('leftCenter'));
        guiElements.push(this._buildScalingHandle('rightCenter'));
        this.item.addChildren(guiElements);
        this._pivotPointHandle = this._buildPivotPointHandle();
        this.layer.addChild(this._pivotPointHandle);
        this.item.shear(this.boxShear, 0, this._center).rotate(this.boxRotation, this._center);
        this.item.children.forEach(child => {
          child.data.isSelectionBoxGUI = true;
        });
      }
      _buildBorder() {
        var border = new paper.Path.Rectangle({
          name: 'border',
          from: this.boundingBox.topLeft,
          to: this.boundingBox.bottomRight,
          strokeWidth: SelectionWidget.BOX_STROKE_WIDTH / paper.view.zoom,
          strokeColor: SelectionWidget.BOX_STROKE_COLOR,
          insert: false
        });
        border.data.isBorder = true;
        return border;
      }
      _buildItemOutlines() {
        return this._itemsInSelection.map(item => {
          var clone = item.clone({
            insert: false
          });
          clone.rotate(-this.boxRotation, this._center).shear(-this.boxShear, 0, this._center);
          var bounds = clone.bounds;
          var border = new paper.Path.Rectangle({
            from: bounds.topLeft,
            to: bounds.bottomRight,
            strokeWidth: SelectionWidget.BOX_STROKE_WIDTH / paper.view.zoom,
            strokeColor: SelectionWidget.BOX_STROKE_COLOR
          });
          //border.rotate(-this.boxRotation, this._center);
          border.remove();
          return border;
        });
      }
      _buildScalingHandle(edge) {
        var handle = this._buildHandle({
          name: edge,
          type: 'scale',
          center: this.boundingBox[edge],
          fillColor: SelectionWidget.HANDLE_FILL_COLOR,
          strokeColor: SelectionWidget.HANDLE_STROKE_COLOR
        });
        handle.shear(-this.boxShear, 0);
        return handle;
      }
      _buildPivotPointHandle() {
        var handle = this._buildHandle({
          name: 'pivot',
          type: 'pivot',
          center: this.pivot,
          fillColor: SelectionWidget.PIVOT_FILL_COLOR,
          strokeColor: SelectionWidget.PIVOT_STROKE_COLOR
        });
        // Lock handle if it interferes with dragging the selection
        handle.locked = this.boundingBox.width <= 4 * handle.bounds.width && this.boundingBox.height <= 4 * handle.bounds.height;
        return handle;
      }
      _buildHandle(args) {
        if (!args) console.error('_createHandle: args is required');
        if (!args.name) console.error('_createHandle: args.name is required');
        if (!args.type) console.error('_createHandle: args.type is required');
        if (!args.center) console.error('_createHandle: args.center is required');
        if (!args.fillColor) console.error('_createHandle: args.fillColor is required');
        if (!args.strokeColor) console.error('_createHandle: args.strokeColor is required');
        var circle = new paper.Path.Circle({
          center: args.center,
          radius: SelectionWidget.HANDLE_RADIUS / paper.view.zoom,
          strokeWidth: SelectionWidget.HANDLE_STROKE_WIDTH / paper.view.zoom,
          strokeColor: args.strokeColor,
          fillColor: args.fillColor,
          insert: false
        });
        circle.applyMatrix = false;
        circle.data.isSelectionBoxGUI = true;
        circle.data.handleType = args.type;
        circle.data.handleEdge = args.name;
        return circle;
      }
      _buildRotationHotspot(cornerName) {
        // Build the not-yet-rotated hotspot
        var r = SelectionWidget.ROTATION_HOTSPOT_RADIUS / paper.view.zoom;
        var angle = (Math.atan(this.boxShear) + Math.PI / 2) % Math.PI - Math.PI / 2;
        if (angle === -Math.PI / 2) angle = Math.sign(this.boxShear) * 1.57; // Just under pi/2
        if (cornerName === 'topLeft' || cornerName === 'bottomRight') angle *= -1;
        var hotspot = new paper.Path.Arc({
          from: [r * Math.sin(angle), r * Math.cos(angle)],
          through: [0, -r],
          to: [-r, 0],
          pivot: [0, 0]
        });
        hotspot.firstSegment.handleIn = [0, 0];
        hotspot.lastSegment.handleOut = [0, 0];
        hotspot.add([0, 0]);
        hotspot.fillColor = SelectionWidget.ROTATION_HOTSPOT_FILLCOLOR;
        hotspot.position = this.boundingBox[cornerName];

        // Orient the rotation handles in the correct direction, even if the selection is flipped
        hotspot.scale(cornerName === 'topLeft' || cornerName === 'bottomLeft' ? -1 : 1, cornerName === 'bottomRight' || cornerName === 'bottomLeft' ? -1 : 1);
        hotspot.shear(-this.boxShear, 0);

        // Some metadata.
        hotspot.data.handleType = 'rotation';
        hotspot.data.handleEdge = cornerName;
        return hotspot;
      }
      _buildGhost() {
        var ghost = new paper.Group({
          insert: false,
          applyMatrix: false
        });
        this._itemsInSelection.forEach(item => {
          var outline = item.clone();
          outline.remove();
          outline.fillColor = 'rgba(0,0,0,0)';
          outline.strokeColor = SelectionWidget.GHOST_STROKE_COLOR;
          outline.strokeWidth = SelectionWidget.GHOST_STROKE_WIDTH * 2 / paper.view.zoom;
          ghost.addChild(outline);
          var outline2 = outline.clone();
          outline2.remove();
          outline2.fillColor = 'rgba(0,0,0,0)';
          outline2.strokeColor = '#ffffff';
          outline2.strokeWidth = SelectionWidget.GHOST_STROKE_WIDTH / paper.view.zoom;
          ghost.addChild(outline2);
        });
        var boundsOutline = new paper.Path.Rectangle({
          from: this.boundingBox.topLeft,
          to: this.boundingBox.bottomRight,
          fillColor: 'rgba(0,0,0,0)',
          strokeColor: SelectionWidget.GHOST_STROKE_COLOR,
          strokeWidth: SelectionWidget.GHOST_STROKE_WIDTH / paper.view.zoom,
          applyMatrix: false
        });
        boundsOutline.shear(this.boxShear, 0, this._center).rotate(this.boxRotation, this._center);
        ghost.addChild(boundsOutline);
        ghost.opacity = 0.5;
        return ghost;
      }
      _calculateBoundingBox() {
        if (this._itemsInSelection.length === 0) {
          return new paper.Rectangle();
        }
        var center = this._calculateBoundingBoxOfItems(this._itemsInSelection).center;
        var itemsForBoundsCalc = this._itemsInSelection.map(item => {
          var clone = item.clone();
          clone.rotate(-this.boxRotation, center).shear(-this.boxShear, 0, center);
          clone.remove();
          return clone;
        });
        return this._calculateBoundingBoxOfItems(itemsForBoundsCalc);
      }
      _calculateBoundingBoxOfItems(items) {
        var bounds = null;
        items.forEach(item => {
          bounds = bounds ? bounds.unite(item.bounds) : item.bounds;
        });
        return bounds || new paper.Rectangle();
      }
      _calculateStrokeBoundingBox() {
        if (this._itemsInSelection.length === 0) {
          return new paper.Rectangle();
        }
        var center = this._calculateBoundingBoxOfItems(this._itemsInSelection).center;
        var itemsForBoundsCalc = this._itemsInSelection.map(item => {
          var clone = item.clone();
          clone.rotate(-this.boxRotation, center).shear(-this.boxShear, 0, center);
          clone.remove();
          return clone;
        });
        var bounds = null;
        itemsForBoundsCalc.forEach(item => {
          bounds = bounds ? bounds.unite(item.strokeBounds) : item.strokeBounds;
        });
        return bounds || new paper.Rectangle();
      }
      _buildGradientGUI(selectedStopIndex) {
        // this better not be a group
        let item = this._itemsInSelection[0];
        let color, stops, startpoint, endpoint;
        if (this._useGradientGUI === 'stroke') {
          color = item.strokeColor;
          this._gradientGUI.stroke = true;
        } else {
          color = item.fillColor;
          this._gradientGUI.stroke = false;
        }
        if (!color) color = new paper.Color(0, 0, 0);
        if (color.gradient) {
          this._gradientGUI.radial = color.gradient.radial;
          stops = color.gradient.stops;
          startpoint = color.origin;
          endpoint = color.destination;
        } else {
          // This is a solid color.
          this._gradientGUI.radial = false;
          stops = [{
            color: color.clone(),
            offset: 0
          }, {
            color: color.clone(),
            offset: 1
          }];
          let bounds = this._calculateBoundingBoxOfItems(this._itemsInSelection);
          startpoint = bounds.topCenter;
          endpoint = bounds.bottomCenter;
        }
        this._gradientGUI.startpoint = startpoint;
        this._gradientGUI.endpoint = endpoint;
        this._gradientGUI.lineVector = endpoint.subtract(startpoint);
        let container = this._gradientGUI.container;
        container.removeChildren();
        this._transformContainer();
        container.addChildren(this._buildGradientLine());
        container.addChildren(this._buildGradientStops(stops));
        container.addChild(this._buildHoverStop());
        this._selectStop(this._gradientGUI.stops[selectedStopIndex]);
        this.item.addChild(container);
        container.children.forEach(child => {
          child.data.isSelectionBoxGUI = true;
        });
      }

      /**
       * Update the gradient line GUI.
       * @param {paper.Color} color The paper.js gradient color object.
       * @returns {paper.Path[]} The start point, end point, and connecting line paths.
       */
      _buildGradientLine() {
        let length = this._gradientGUI.lineVector.length;
        this._gradientGUI.endPath.position.x = length;
        this._gradientGUI.linePath.segments[1].point.x = length;

        // Scale the GUI to appear the same size
        const scaling = 1 / paper.view.zoom;
        this._gradientGUI.startPath.scaling = scaling;
        this._gradientGUI.endPath.scaling = scaling;
        return [this._gradientGUI.linePath, this._gradientGUI.startPath, this._gradientGUI.endPath];
      }

      /**
       * Update the gradient stops GUI.
       * @param {paper.Color} color The paper.js gradient color object.
       * @returns {paper.Path[]} The list of color stop paths.
       */
      _buildGradientStops(paperStops) {
        let stopList = this._gradientGUI.stops;
        paperStops.forEach((paperStop, idx) => {
          if (idx >= stopList.length) {
            stopList.push(this._buildGradientStop());
          }
          let stop = stopList[idx];
          stop.data.setColor(paperStop.color);
          stop.data.setOffset(paperStop.offset);
          stop.data.setScaling();
        });
        stopList.length = paperStops.length;
        return stopList;
      }
      _buildGradientStop(isHover) {
        const ARROW_HEIGHT = SelectionWidget.COLOR_STOP_RECT_RADIUS / 5;
        const COLOR_BOX_CENTER = [0, -(SelectionWidget.COLOR_STOP_RECT_RADIUS + ARROW_HEIGHT)];
        const COLOR_BOX_INNER_SIZE = 2 * (SelectionWidget.COLOR_STOP_RECT_RADIUS - SelectionWidget.COLOR_STOP_RECT_PADDING);
        const COLOR_BOX_OUTER_SIZE = 2 * SelectionWidget.COLOR_STOP_RECT_RADIUS;
        const CHECKER_SIZE = 8;
        let stopObj = new paper.Group({
          pivot: [0, 0],
          position: [0, -SelectionWidget.ENDPOINT_RADIUS],
          applyMatrix: false,
          insert: false,
          data: {
            handleType: 'gradient-stop',
            color: 'black',
            offset: 0,
            selected: false
          }
        });
        let colorBox = new paper.Path.Rectangle({
          center: COLOR_BOX_CENTER,
          size: [COLOR_BOX_INNER_SIZE, COLOR_BOX_INNER_SIZE],
          fillColor: 'red',
          strokeWidth: 0,
          data: {
            isSelectionBoxGUI: true,
            parentItem: stopObj
          }
        });
        let opaqueColorBox = new paper.Path.Rectangle({
          center: [-COLOR_BOX_INNER_SIZE / 4, COLOR_BOX_CENTER[1]],
          size: [COLOR_BOX_INNER_SIZE / 2, COLOR_BOX_INNER_SIZE],
          fillColor: 'red',
          strokeWidth: 0,
          data: {
            isSelectionBoxGUI: true,
            parentItem: stopObj,
            isBorder: true
          }
        });
        let outerBox = new paper.Path.Rectangle({
          center: COLOR_BOX_CENTER,
          size: [COLOR_BOX_OUTER_SIZE, COLOR_BOX_OUTER_SIZE],
          fillColor: '#ffffff',
          strokeWidth: SelectionWidget.COLOR_STOP_OUTLINE_WIDTH,
          data: {
            isSelectionBoxGUI: true,
            parentItem: stopObj
          }
        });
        let checker = new paper.Group({
          children: [new paper.Path.Rectangle({
            position: [0, 0],
            size: CHECKER_SIZE * 3,
            fillColor: '#e6e6e6',
            data: {
              isSelectionBoxGUI: true,
              parentItem: stopObj,
              isBorder: true
            }
          }), new paper.Path.Rectangle({
            position: [0, -CHECKER_SIZE],
            size: CHECKER_SIZE,
            fillColor: '#d4d4d4',
            data: {
              isSelectionBoxGUI: true,
              parentItem: stopObj,
              isBorder: true
            }
          }), new paper.Path.Rectangle({
            position: [-CHECKER_SIZE, 0],
            size: CHECKER_SIZE,
            fillColor: '#d4d4d4',
            data: {
              isSelectionBoxGUI: true,
              parentItem: stopObj,
              isBorder: true
            }
          }), new paper.Path.Rectangle({
            position: [0, CHECKER_SIZE],
            size: CHECKER_SIZE,
            fillColor: '#d4d4d4',
            data: {
              isSelectionBoxGUI: true,
              parentItem: stopObj,
              isBorder: true
            }
          }), new paper.Path.Rectangle({
            position: [CHECKER_SIZE, 0],
            size: CHECKER_SIZE,
            fillColor: '#d4d4d4',
            data: {
              isSelectionBoxGUI: true,
              parentItem: stopObj,
              isBorder: true
            }
          })],
          strokeWidth: 0
        });
        outerBox.addTo(stopObj);
        checker.position = COLOR_BOX_CENTER;
        checker.scaling = COLOR_BOX_INNER_SIZE / (CHECKER_SIZE * 3);
        checker.addTo(stopObj);
        colorBox.addTo(stopObj);
        opaqueColorBox.addTo(stopObj);
        let arrow;
        if (!isHover) {
          arrow = new paper.Path({
            segments: [[-ARROW_HEIGHT, -ARROW_HEIGHT], [0, 0], [ARROW_HEIGHT, -ARROW_HEIGHT]],
            closed: true,
            fillColor: SelectionWidget.DESELECTED_COLOR,
            strokeWidth: SelectionWidget.COLOR_STOP_OUTLINE_WIDTH,
            data: {
              isSelectionBoxGUI: true,
              parentItem: stopObj
            }
          });
          arrow.addTo(stopObj);
        }
        stopObj.strokeColor = SelectionWidget.DESELECTED_COLOR;
        if (isHover) {
          // Don't include the hover stop in cursor hit tests
          stopObj.data.isBorder = true;
          outerBox.data.isBorder = true;
          colorBox.data.isBorder = true;
        }
        stopObj.data.setColor = color => {
          // if color is null, display black as placeholder
          colorBox.fillColor = color || 'black';
          opaqueColorBox.fillColor = color || 'black';
          opaqueColorBox.fillColor.alpha = 1;
          stopObj.data.color = color;
        };
        stopObj.data.setOffset = offset => {
          stopObj.position.x = this._gradientGUI.lineVector.length * offset;
          stopObj.data.offset = offset;
        };
        stopObj.data.setSelected = selected => {
          stopObj.strokeColor = selected ? SelectionWidget.SELECTED_COLOR : SelectionWidget.DESELECTED_COLOR;
          if (arrow) arrow.fillColor = selected ? SelectionWidget.SELECTED_COLOR : SelectionWidget.DESELECTED_COLOR;
          stopObj.data.selected = selected;
        };
        stopObj.data.setScaling = () => {
          const scaling = 1 / paper.view.zoom;
          stopObj.scaling = scaling;
          stopObj.position.y = -SelectionWidget.ENDPOINT_RADIUS * scaling;
        };
        stopObj.data.setScaling();
        return stopObj;
      }
      _buildHoverStop(point) {
        this._gradientGUI.hoverStop.visible = false;
        if (point) {
          let offset = this._calculateValidOffset(point);
          if (offset !== null) {
            this._interpolateStop(this._gradientGUI.hoverStop, offset);
            this._gradientGUI.hoverStop.visible = true;
            this._gradientGUI.hoverStop.data.setScaling();
          }
        }
        return this._gradientGUI.hoverStop;
      }
      startGradientTransformation(item, e) {
        if (item && item.data.parentItem) item = item.data.parentItem;
        this._gradientGUI.hoverStop.remove();
        if (item && item.data.handleType === 'gradient-stop') {
          this.currentTransformation = 'gradient-stop';
        } else if (item && item.data.handleType === 'gradient-point') {
          this.currentTransformation = 'gradient-point';
          this._gradientGUI.initialStartpoint = this._gradientGUI.startpoint;
          this._gradientGUI.initialEndpoint = this._gradientGUI.endpoint;
          this._gradientGUI.initialLineVector = this._gradientGUI.lineVector;
        } else if (this._gradientGUI.createdStopOnDown) {
          // Move the new color stop
          this.currentTransformation = 'gradient-stop';
          this._gradientGUI.createdStopOnDown = false;
        } else {
          // We have to set a currentTransformation for Cursor.js
          this.currentTransformation = 'gradient-none';
        }
      }
      updateGradientTransformation(item, e) {
        if (item && item.data.parentItem) item = item.data.parentItem;
        if (this.currentTransformation === 'gradient-stop') {
          let offset = this._calculateOffset(e.point);
          if (offset < 0) offset = 0;
          if (offset > 1) offset = 1;
          this._gradientGUI.selectedStop.data.setOffset(offset);
        } else if (this.currentTransformation === 'gradient-point') {
          if (item.data.handleEdge === 'start') {
            this._gradientGUI.startpoint = e.point;
          } else {
            this._gradientGUI.endpoint = e.point;
          }
          if (e.modifiers.shift) {
            this._gradientGUI.lineVector = this._gradientGUI.initialLineVector;
            if (item.data.handleEdge === 'start') {
              this._gradientGUI.endpoint = e.point.add(this._gradientGUI.lineVector);
            } else {
              this._gradientGUI.startpoint = e.point.subtract(this._gradientGUI.lineVector);
            }
          } else {
            if (item.data.handleEdge === 'start') {
              this._gradientGUI.endpoint = this._gradientGUI.initialEndpoint;
            } else {
              this._gradientGUI.startpoint = this._gradientGUI.initialStartpoint;
            }
            this._gradientGUI.lineVector = this._gradientGUI.endpoint.subtract(this._gradientGUI.startpoint);
          }
          this._transformContainer();
          this._buildGradientLine();
          this._gradientGUI.stops.forEach(stopObj => {
            stopObj.data.setOffset(stopObj.data.offset);
            stopObj.data.setScaling();
          });
        }
        if (this.currentTransformation !== 'gradient-none') this._updateItems();
      }
      finishGradientTransformation(item, e) {
        if (!this._currentTransformation) return;
        if (this.currentTransformation !== 'gradient-none') this._updateItems();
        this._currentTransformation = null;
      }
      _updateItems() {
        let colorObj = {
          origin: this._gradientGUI.startpoint,
          destination: this._gradientGUI.endpoint,
          stops: this._gradientGUI.stops.map(stopPath => {
            return {
              color: stopPath.data.color,
              offset: stopPath.data.offset
            };
          }),
          radial: this._gradientGUI.radial
        };

        // there better not be any groups
        if (this._gradientGUI.stroke) {
          this._itemsInSelection.forEach(item => {
            item.strokeColor = colorObj;
          });
        } else {
          this._itemsInSelection.forEach(item => {
            item.fillColor = colorObj;
          });
        }
      }
      _selectStop(stopObj) {
        if (this._gradientGUI.selectedStop) {
          this._gradientGUI.selectedStop.data.setSelected(false);
        }
        this._gradientGUI.selectedStop = stopObj;
        stopObj.data.setSelected(true);
      }
      _createStopFromPoint(point) {
        let offset = this._calculateValidOffset(point);
        if (offset !== null) {
          // Create and select a new color stop
          let newStop = this._buildGradientStop();
          this._interpolateStop(newStop, offset);
          this._gradientGUI.stops.push(newStop);
          this._gradientGUI.container.addChild(newStop);
          this._selectStop(newStop);
          this._updateItems();
          return this._gradientGUI.stops.length - 1;
        }
        return null;
      }
      _interpolateStop(stop, offset) {
        // Assuming unsorted stops list, find the stops right before and after given offset
        let stops = this._gradientGUI.stops;
        let stop1, stop2;
        let index1 = 0;
        let index2 = 1;
        stops.forEach(stop => {
          let stopOffset = stop.data.offset;
          if (index1 <= stopOffset && stopOffset <= offset) {
            stop1 = stop;
            index1 = stopOffset;
          } else if (offset <= stopOffset && stopOffset <= index2) {
            stop2 = stop;
            index2 = stopOffset;
          }
        });
        let color;
        if (!stop1) {
          // Offset is the leftmost stop, use the color of nextStop
          color = stop2.data.color ? stop2.data.color.clone() : new paper.Color('black');
        } else if (!stop2) {
          // Offset is the rightmost stop, use the color of prevStop
          color = stop1.data.color ? stop1.data.color.clone() : new paper.Color('black');
        } else {
          // Both stops exist, interpolate the color
          let offsetRelative = (offset - index1) / (index2 - index1);
          let color1 = stop1.data.color || new paper.Color('black');
          let color2 = stop2.data.color || new paper.Color('black');
          color = color1.add(color2.subtract(color1).multiply(offsetRelative));
          color.alpha = color1.alpha + (color2.alpha - color1.alpha) * offsetRelative;
        }
        stop.data.setColor(color);
        stop.data.setOffset(offset);
      }
      _transformContainer() {
        let container = this._gradientGUI.container;
        container.matrix.reset();
        container.translate(this._gradientGUI.startpoint);
        container.rotate(this._gradientGUI.lineVector.angle, this._gradientGUI.startpoint);
      }
      _calculateDistanceFromLine(point) {
        let pointVector = point.subtract(this._gradientGUI.startpoint);
        let lineVector = this._gradientGUI.lineVector.normalize();
        return lineVector.cross(pointVector);
      }
      _calculateOffset(point) {
        let pointVector = point.subtract(this._gradientGUI.startpoint);
        let lineVector = this._gradientGUI.lineVector;
        return lineVector.dot(pointVector) / (lineVector.length * lineVector.length);
      }
      _calculateValidOffset(point) {
        let distance = -this._calculateDistanceFromLine(point);
        if (distance < 0 || distance > SelectionWidget.COLOR_STOP_CREATION_DISTANCE / paper.view.zoom) {
          return null;
        }
        let offset = this._calculateOffset(point);
        return 0 <= offset && offset <= 1 ? offset : null;
      }
    }
    ;
    SelectionWidget.BOX_STROKE_WIDTH = 1;
    SelectionWidget.BOX_STROKE_COLOR = 'rgba(100,150,255,1.0)';
    SelectionWidget.HANDLE_RADIUS = 5;
    SelectionWidget.HANDLE_STROKE_WIDTH = SelectionWidget.BOX_STROKE_WIDTH;
    SelectionWidget.HANDLE_STROKE_COLOR = SelectionWidget.BOX_STROKE_COLOR;
    SelectionWidget.HANDLE_FILL_COLOR = 'rgba(255,255,255,0.3)';
    SelectionWidget.PIVOT_STROKE_WIDTH = SelectionWidget.BOX_STROKE_WIDTH;
    SelectionWidget.PIVOT_FILL_COLOR = 'rgba(255,255,255,0.5)';
    SelectionWidget.PIVOT_STROKE_COLOR = 'rgba(0,0,0,1)';
    SelectionWidget.PIVOT_RADIUS = SelectionWidget.HANDLE_RADIUS;
    SelectionWidget.PIVOT_SNAP_THRESHOLD = SelectionWidget.PIVOT_RADIUS;
    SelectionWidget.ROTATION_HOTSPOT_RADIUS = 20;
    SelectionWidget.ROTATION_HOTSPOT_FILLCOLOR = 'rgba(100,150,255,0.5)';
    SelectionWidget.GHOST_STROKE_COLOR = 'rgba(0, 0, 0, 1.0)';
    SelectionWidget.GHOST_STROKE_WIDTH = 1;
    SelectionWidget.ENDPOINT_RADIUS = 8;
    SelectionWidget.COLOR_STOP_RECT_RADIUS = 12;
    SelectionWidget.COLOR_STOP_RECT_PADDING = 2;
    SelectionWidget.COLOR_STOP_OUTLINE_WIDTH = 2;
    SelectionWidget.COLOR_STOP_CREATION_DISTANCE = SelectionWidget.ENDPOINT_RADIUS + 2.2 * SelectionWidget.COLOR_STOP_RECT_RADIUS;
    SelectionWidget.SELECTED_COLOR = '#0c8ce9';
    SelectionWidget.DESELECTED_COLOR = '#cccccc';
    paper.PaperScope.inject({
      SelectionWidget: SelectionWidget
    });
    const swapSW = setInterval(() => {
      const p = window.project || window.Wick && Wick.ObjectCache && Wick.ObjectCache.getAllObjects().find(o => o && o.classname === "Project");
      if (p && p.view && p.view._selectionWidget && !p.view._selectionWidget.__isWickAnimateSW) {
        const oldSW = p.view._selectionWidget;
        const newSW = new paper.SelectionWidget({
          layer: oldSW._layer
        });
        newSW.__isWickAnimateSW = true;
        if (oldSW.item) oldSW.item.remove();
        p.view._selectionWidget = newSW;
        if (p.view.render) p.view.render();
        clearInterval(swapSW);
      }
    }, 250);
  }
})();
(function (clipSelf) {
  "use strict";

  if (clipSelf && clipSelf.project) {
    window.project = clipSelf.project;
    clipSelf.x = -99999;
    clipSelf.y = -99999;
    clipSelf.opacity = 0;
  }
  if (window.__waAddonV3 || document.title && document.title.includes("Wick Animate")) return;
  window.__waAddonV3 = true;
  const st = {
    hideBorders: localStorage.getItem("wa_hide_borders") === "true",
    autoRAM: localStorage.getItem("wa_auto_ram") !== "false",
    uniform: localStorage.getItem("wa_uniform") === "true",
    skew: localStorage.getItem("wa_skew") === "true",
    filterClips: false,
    layout: localStorage.getItem("wa_layout") || "Standard",
    pickerOpen: false,
    desktopTab: "properties"
  };
  function getProject() {
    if (window.project && window.project.activeTimeline) return window.project;
    if (window.Wick && Wick.ObjectCache && Wick.ObjectCache.getAllObjects) {
      const p = Wick.ObjectCache.getAllObjects().find(o => o && o.classname === "Project");
      if (p) {
        window.project = p;
        return p;
      }
    }
    return null;
  }
  function showToast(msg) {
    let t = document.getElementById("wa-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "wa-toast";
      t.style.cssText = "position:fixed;top:44px;right:10px;z-index:99999;background:#2D2D2D;color:#FFFFFF;padding:14px 32px 14px 16px;border-radius:4px;font-family:'Nunito Sans',sans-serif;font-size:16px;line-height:1.35;box-shadow:0 2px 10px rgba(0,0,0,0.55);transition:opacity 0.2s;width:290px;box-sizing:border-box;";
      const x = document.createElement("span");
      x.textContent = "×";
      x.style.cssText = "position:absolute;top:6px;right:10px;color:#888;font-size:16px;cursor:pointer;font-weight:700;";
      x.onclick = () => {
        t.style.opacity = "0";
      };
      const txt = document.createElement("div");
      txt.id = "wa-toast-txt";
      t.appendChild(x);
      t.appendChild(txt);
      document.body.appendChild(t);
    }
    t.querySelector("#wa-toast-txt").textContent = msg;
    t.style.opacity = "1";
    t.style.pointerEvents = "auto";
    clearTimeout(t._tid);
    t._tid = setTimeout(() => {
      t.style.opacity = "0";
      t.style.pointerEvents = "none";
    }, 3200);
  }
  function getClipFrameSVGs(clip) {
    if (!clip || !clip.timeline || !clip.timeline.layers) return [];
    const layers = clip.timeline.layers.filter(l => !l.hidden).reverse();
    const marks = [];
    layers.forEach(l => (l.frames || []).forEach(f => {
      marks[f.start] = true;
      marks[f.end + 1] = true;
    }));
    marks.pop();
    const ns = ["http:/", "/www.w3.org", "/2000/svg"].join("");
    const out = [];
    marks.forEach((ok, idx) => {
      if (!ok) return;
      let svg = "",
        bounds = null,
        name = idx;
      layers.forEach(l => {
        const f = l.getFrameAtPlayheadPosition(idx);
        if (f && f.contentful && f.view && f.view.objectsLayer) {
          const lay = f.view.objectsLayer;
          svg += lay.exportSVG({
            asString: true
          });
          if (lay.strokeBounds && lay.strokeBounds.width > 0) bounds = bounds ? bounds.unite(lay.strokeBounds) : lay.strokeBounds.clone();
          if (f.identifier) name = f.identifier;
        }
      });
      const pad = 4;
      const vb = bounds ? bounds.x - pad + " " + (bounds.y - pad) + " " + (bounds.width + pad * 2) + " " + (bounds.height + pad * 2) : "-50 -50 100 100";
      const raw = "<svg version=\"1.1\" xmlns=\"" + ns + "\" viewBox=\"" + vb + "\">" + svg + "</svg>";
      out.push({
        image: "data:image/svg+xml;base64," + window.btoa(unescape(encodeURIComponent(raw))),
        name,
        index: idx
      });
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
      } else if (Array.isArray(proj.history._undoStack) && proj.history._undoStack.length > 16) proj.history._undoStack = proj.history._undoStack.slice(-16);
    }
    if (window.Wick && Wick.ObjectCache) {
      const before = Wick.ObjectCache.getAllObjects().length;
      Wick.ObjectCache.removeTemporaryObjects();
      if (proj) Wick.ObjectCache.removeUnusedObjects(proj);
      freed = Math.max(0, before - Wick.ObjectCache.getAllObjects().length);
    }
    if (manual) showToast("Cleared RAM & Cache (" + freed + " unused objects freed)");
  }
  function startEngineLoop() {
    window.addEventListener("beforeunload", e => {
      e.preventDefault();
      e.returnValue = "";
    });
    setInterval(() => {
      const p = getProject();
      if (st.autoRAM && p && !p.playing) cleanRAM(false);
    }, 60000);
    if (window.Wick && Wick.Frame && Wick.Frame.prototype.cut) {
      const origCut = Wick.Frame.prototype.cut;
      Wick.Frame.prototype.cut = function () {
        const pLayer = this.parent,
          tl = this.parentTimeline,
          pos = tl && tl.playheadPosition;
        const res = origCut.apply(this, arguments);
        if (!this._waCutting && pLayer && tl && tl.layers && pos) {
          tl.layers.forEach(cl => {
            if (cl.parentLayerUUID === pLayer.uuid) {
              const cf = cl.activeFrame;
              if (cf && cf.length > 1 && cf.inPosition(pos)) {
                cf._waCutting = true;
                try {
                  cf.cut();
                } finally {
                  cf._waCutting = false;
                }
              }
            }
          });
        }
        return res;
      };
    }
    if (window.Wick && Wick.Project && Wick.Project.prototype.playAudioScrubSounds) {
      const origScrub = Wick.Project.prototype.playAudioScrubSounds;
      Wick.Project.prototype.playAudioScrubSounds = function () {
        window.project = this;
        origScrub.apply(this, arguments);
        if (!this.playing && this.focus && !this.focus.isRoot && this.root && this.root.timeline) {
          const baseStart = this.focus.parentFrame && this.focus.parentFrame.projectFrameStart || 1;
          const synced = Math.max(1, baseStart + this.activeTimeline.playheadPosition - 1);
          if (this.root.timeline.playheadPosition !== synced) this.root.timeline.playheadPosition = synced;
          (this.root.timeline.layers || []).forEach(l => {
            if (l.activeFrame && l.activeFrame.hasSound && l.activeFrame.playSound) l.activeFrame.playSound();
          });
        }
      };
    }
    const tick = () => {
      try {
        const proj = getProject();
        if (proj && proj.activeTimeline && proj.activeTimeline.layers) {
          const tl = proj.activeTimeline,
            pProj = proj.view && proj.view.paper && proj.view.paper.project;
          if (st.hideBorders && pProj && pProj.layers) {
            pProj.layers.forEach(lay => (lay.children || []).forEach(it => {
              if (it && it.data && typeof it.data.wickType === "string" && it.data.wickType.startsWith("clip_border_")) it.visible = false;
            }));
          }
          const sw = proj.view && proj.view._selectionWidget;
          if (sw && !sw.__waHooked) {
            sw.__waHooked = true;
            const origUpd = sw.updateTransformation.bind(sw);
            sw.updateTransformation = function (item, e) {
              if (e && e.modifiers) {
                if (st.uniform && this.currentTransformation === "scale-corner") e.modifiers.shift = true;
                if (!st.skew && this.currentTransformation === "scale-edge") {
                  e.modifiers.command = false;
                  this._detectEdgeSkew = false;
                }
                if (st.skew && this.currentTransformation === "scale-edge") {
                  e.modifiers.command = true;
                  this._detectEdgeSkew = "skew";
                }
              }
              origUpd(item, e);
              if (st.uniform && this.currentTransformation === "scale-corner" && this._ghost && this._ghost.data && this._ghost.data.scale) {
                const s = Math.max(Math.abs(this._ghost.data.scale.x), Math.abs(this._ghost.data.scale.y));
                this._ghost.data.scale.x = Math.sign(this._ghost.data.scale.x || 1) * s;
                this._ghost.data.scale.y = Math.sign(this._ghost.data.scale.y || 1) * s;
              }
            };
          }
          const syncChildren = parentLayer => {
            const f = parentLayer.activeFrame,
              obj = f && (f.clips && f.clips[0] || f.paths && f.paths[0] || f.images && f.images[0]);
            if (!obj) {
              parentLayer._waLastT = null;
              return;
            }
            const curr = {
              x: obj.x || 0,
              y: obj.y || 0,
              r: obj.rotation || 0,
              sx: obj.scaleX || 1,
              sy: obj.scaleY || 1,
              fUUID: f.uuid
            };
            const prev = parentLayer._waLastT;
            parentLayer._waLastT = curr;
            if (!prev || prev.fUUID !== curr.fUUID) return;
            const dx = curr.x - prev.x,
              dy = curr.y - prev.y,
              dr = curr.r - prev.r;
            const dsx = prev.sx ? curr.sx / prev.sx : 1,
              dsy = prev.sy ? curr.sy / prev.sy : 1;
            if (Math.abs(dx) + Math.abs(dy) + Math.abs(dr) + Math.abs(dsx - 1) + Math.abs(dsy - 1) < 0.0001) return;
            const rad = dr * Math.PI / 180,
              cos = Math.cos(rad),
              sin = Math.sin(rad);
            let moved = false;
            tl.layers.forEach(cl => {
              if (cl.parentLayerUUID !== parentLayer.uuid || !cl.activeFrame) return;
              [].concat(cl.activeFrame.clips || [], cl.activeFrame.paths || [], cl.activeFrame.images || []).forEach(ci => {
                let rx = ((ci.x || 0) - prev.x) * dsx,
                  ry = ((ci.y || 0) - prev.y) * dsy;
                ci.x = curr.x + (rx * cos - ry * sin);
                ci.y = curr.y + (rx * sin + ry * cos);
                if (ci.rotation !== undefined) ci.rotation = (ci.rotation || 0) + dr;
                if (ci.scaleX !== undefined) ci.scaleX = (ci.scaleX || 1) * dsx;
                if (ci.scaleY !== undefined) ci.scaleY = (ci.scaleY || 1) * dsy;
                moved = true;
              });
              syncChildren(cl);
            });
            if (moved && proj.view) proj.view.render();
          };
          tl.layers.forEach(l => {
            if (!l.parentLayerUUID) syncChildren(l);
          });
        }
      } catch (e) {}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function applyLayout(mode) {
    st.layout = mode;
    localStorage.setItem("wa_layout", mode);
    const waitEl = document.getElementById("wait-overlay");
    if (waitEl) {
      waitEl.innerHTML = "Please wait...";
      waitEl.style.display = "block";
      setTimeout(() => {
        waitEl.style.display = "none";
      }, 450);
    }
    setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
  }
  function startUI() {
    if (!document.getElementById("wa-native-css")) {
      const s = document.createElement("style");
      s.id = "wa-native-css";
      s.textContent = ".editor-settings-body,.editor-settings-modal-body,.settings-modal-body{overflow-y:auto!important;max-height:330px!important;padding-bottom:12px!important;}.editor-settings-group{height:auto!important;min-height:0!important;margin-bottom:12px!important;position:relative!important;}.wa-green-btn{width:100%;height:32px;background-color:#4CA64C!important;color:#FFFFFF!important;border:none!important;border-radius:4px;font-family:'Nunito Sans',sans-serif;font-size:14px;font-weight:400;cursor:pointer;margin-bottom:6px;}.wa-green-btn:hover{background-color:#5BB85B!important;}.wa-blue-chk{accent-color:#2B90D9;width:15px;height:15px;cursor:pointer;}.wa-light-select{width:100%;height:28px;background-color:#FFFFFF;color:#111111;border:none;border-radius:3px;padding:0 8px;font-family:'Nunito Sans',sans-serif;font-size:14px;margin-top:4px;cursor:pointer;}.wa-dark-select{width:100%;height:26px;background-color:#232323;color:#FFFFFF;border:1px solid #3C3C3C;border-radius:3px;padding:0 8px;font-family:'Nunito Sans',sans-serif;font-size:13px;margin-top:4px;cursor:pointer;}.wa-fp-grid{display:flex;flex-direction:column;gap:2px;max-height:240px;overflow-y:auto;margin-top:6px;margin-bottom:6px;background:#1E1E1E;border-radius:3px;}.wa-fp-card{display:flex;align-items:center;gap:12px;width:100%;background:#262626;border:none;border-bottom:1px solid #1C1C1C;padding:6px 10px;cursor:pointer;color:#FFFFFF;font-family:'Nunito Sans',sans-serif;font-size:13px;text-align:left;}.wa-fp-card:hover{background:#303030;}.wa-fp-card.active{background:#3A5878;}.wa-desktop-tabs{display:flex;flex-direction:row;background:#181818;border-bottom:2px solid #141414;height:34px;flex-shrink:0;position:relative;z-index:50;pointer-events:auto;}.wa-desktop-tab{flex:1;background:transparent;border:none;border-right:1px solid #2B2B2B;color:#AAAAAA;font-family:'Nunito Sans',sans-serif;font-size:14px;cursor:pointer;white-space:nowrap;padding:0 6px;}.wa-desktop-tab.active{background:#232323;color:#1EE39A;border-bottom:2px solid #1EE39A;}.wa-clip-hidden{display:none!important;}";
      document.head.appendChild(s);
    }
    const renderThumbsInto = (clip, gridEl, onPicked) => {
      gridEl.innerHTML = "";
      const list = getClipFrameSVGs(clip);
      if (!list.length) {
        gridEl.innerHTML = "<div style=\"grid-column:1/-1;color:#aaa;text-align:center;padding:8px;\">No frames inside Clip</div>";
        return;
      }
      list.forEach(item => {
        const c = document.createElement("button");
        c.type = "button";
        c.className = "wa-fp-card" + ((clip.animationType === "single" ? clip.singleFrameNumber : 1) === item.index ? " active" : "");
        c.innerHTML = "<img src=\"" + item.image + "\" style=\"width:54px;height:54px;object-fit:contain;background:#FFF;border-radius:2px;flex-shrink:0;\"/><span style=\"font-size:14px;font-weight:600;\">" + (item.name || item.index) + "</span>";
        c.onclick = () => {
          const p = getProject(),
            frame = clip.parentFrame,
            layer = clip.parentLayer || frame && frame.parent,
            pos = p && p.activeTimeline && p.activeTimeline.playheadPosition;
          const idx = frame && frame.clips ? frame.clips.indexOf(clip) : 0;
          let target = clip;
          if (frame && frame.cut && pos && frame.start < pos) {
            frame.cut();
            const rf = layer && layer.frames && layer.frames.find(f => f.start === pos) || layer && layer.activeFrame;
            target = rf && rf.clips && (rf.clips[idx] || rf.clips[0]) || clip;
            p.selection.clear();
            p.selection.select(target);
          }
          target.animationType = "single";
          target.singleFrameNumber = item.index;
          if (p && p.view) p.view.render();
          if (p && p.guiElement) p.guiElement.draw();
          if (onPicked) onPicked(target);
        };
        gridEl.appendChild(c);
      });
    };
    const syncDOM = () => {
      const proj = getProject(),
        groups = document.querySelectorAll(".editor-settings-group");
      if (groups.length > 0) {
        const firstGroup = groups[0],
          parent = firstGroup.parentElement;
        if (parent && !parent.querySelector(".wa-settings-top")) {
          const topG = document.createElement("div");
          topG.className = "editor-settings-group wa-settings-top";
          topG.innerHTML = "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-clean-now-btn\" style=\"height:32px;font-size:14px;\">Clear RAM & Cache Now</button><div class=\"editor-settings-group-title\" style=\"margin-top:10px;\">Layout</div><div style=\"color:#fff;font-size:14px;\">Mode:</div><select class=\"wa-light-select\" id=\"wa-layout-sel\"><option value=\"Standard\" " + (st.layout === "Standard" ? "selected" : "") + ">Standard</option><option value=\"Desktop\" " + (st.layout === "Desktop" ? "selected" : "") + ">Desktop</option></select>";
          parent.insertBefore(topG, firstGroup);
          topG.querySelector("#wa-clean-now-btn").onclick = () => cleanRAM(true);
          topG.querySelector("#wa-layout-sel").onchange = e => applyLayout(e.target.value);
          const botG = document.createElement("div");
          botG.className = "editor-settings-group wa-settings-bot";
          botG.innerHTML = "<div class=\"editor-settings-row\" style=\"display:flex;align-items:center;justify-content:space-between;margin-top:8px;\"><span>Hide Clip Blue Borders</span><input type=\"checkbox\" class=\"wick-checkbox\" id=\"wa-borders-chk\" " + (st.hideBorders ? "checked" : "") + "/></div><div class=\"editor-settings-row\" style=\"display:flex;align-items:center;justify-content:space-between;margin-top:8px;\"><span>Auto RAM & Cache Cleaner</span><input type=\"checkbox\" class=\"wick-checkbox\" id=\"wa-ram-chk\" " + (st.autoRAM ? "checked" : "") + "/></div>";
          parent.appendChild(botG);
          botG.querySelector("#wa-borders-chk").onchange = e => {
            st.hideBorders = e.target.checked;
            localStorage.setItem("wa_hide_borders", String(st.hideBorders));
            const p = getProject();
            if (p && p.view) p.view.render();
          };
          botG.querySelector("#wa-ram-chk").onchange = e => {
            st.autoRAM = e.target.checked;
            localStorage.setItem("wa_auto_ram", String(st.autoRAM));
          };
        }
      }
      const assetLib = document.querySelector(".asset-library");
      if (assetLib && !assetLib.querySelector(".wa-filter-clips-btn")) {
        const fb = document.createElement("button");
        fb.type = "button";
        fb.className = "wa-filter-clips-btn";
        fb.style.cssText = "width:calc(100% - 12px);margin:4px 6px 6px;height:24px;background:#3a3a3a;color:#fff;border:1px solid #555;border-radius:3px;font-size:12px;font-weight:700;cursor:pointer;";
        fb.textContent = "Filter: Clips Library";
        fb.onclick = () => {
          st.filterClips = !st.filterClips;
          fb.style.background = st.filterClips ? "#54B948" : "#3a3a3a";
          assetLib.querySelectorAll(".asset-item").forEach(el => {
            el.classList.toggle("wa-clip-hidden", st.filterClips && !(el.textContent || "").includes(".wickobj"));
          });
        };
        assetLib.appendChild(fb);
      }
      const rightPanel = document.querySelector(".right-reflex-container") || document.querySelector(".inspector") && document.querySelector(".inspector").closest(".reflex-container");
      if (rightPanel) {
        let tabs = rightPanel.parentElement.querySelector(".wa-desktop-tabs");
        const fpPane = rightPanel.parentElement.querySelector(".wa-desktop-fp-pane");
        if (st.layout !== "Desktop") {
          if (tabs) tabs.remove();
          if (fpPane) fpPane.remove();
          rightPanel.style.height = "100%";
          rightPanel.style.display = "flex";
          const els = rightPanel.querySelectorAll(":scope > .reflex-element"),
            split = rightPanel.querySelector(":scope > .reflex-splitter");
          if (split) split.style.display = "block";
          if (els[0]) {
            els[0].style.display = "block";
            els[0].style.height = "";
            els[0].style.flex = "";
          }
          if (els[1]) {
            els[1].style.display = "block";
            els[1].style.height = "";
            els[1].style.flex = "";
          }
        } else if (!tabs) {
          tabs = document.createElement("div");
          tabs.className = "wa-desktop-tabs";
          tabs.innerHTML = "<button type=\"button\" class=\"wa-desktop-tab active\" data-tab=\"properties\">Properties</button><button type=\"button\" class=\"wa-desktop-tab\" data-tab=\"framepicker\">Frame Picker</button><button type=\"button\" class=\"wa-desktop-tab\" data-tab=\"library\">Library</button>";
          rightPanel.parentElement.insertBefore(tabs, rightPanel);
          rightPanel.style.height = "calc(100% - 34px)";
          const pane = document.createElement("div");
          pane.className = "wa-desktop-fp-pane";
          pane.style.cssText = "display:none;height:calc(100% - 34px);overflow-y:auto;padding:10px;background:#232323;color:#fff;";
          rightPanel.parentElement.appendChild(pane);
          const refreshDesktopFP = () => {
            const p = getProject(),
              s = p && p.selection && p.selection.getSelectedObjects();
            const c = Array.isArray(s) && s.length === 1 && s[0].classname === "Clip" ? s[0] : null;
            if (!c) {
              pane.innerHTML = "<div style=\"color:#aaa;text-align:center;padding:24px 8px;\">Select a Clip on the stage to pick frames.</div>";
              return;
            }
            pane.innerHTML = "<div class=\"wa-fp-grid\" style=\"max-height:none;\"></div>";
            renderThumbsInto(c, pane.querySelector(".wa-fp-grid"), () => refreshDesktopFP());
          };
          tabs.querySelectorAll(".wa-desktop-tab").forEach(btn => {
            btn.onmousedown = e => {
              e.stopPropagation();
            };
            btn.onclick = e => {
              e.stopPropagation();
              tabs.querySelectorAll(".wa-desktop-tab").forEach(b => b.classList.remove("active"));
              btn.classList.add("active");
              st.desktopTab = btn.dataset.tab;
              const els = rightPanel.querySelectorAll(":scope > .reflex-element"),
                split = rightPanel.querySelector(":scope > .reflex-splitter");
              if (st.desktopTab === "framepicker") {
                rightPanel.style.display = "none";
                pane.style.display = "block";
                refreshDesktopFP();
              } else {
                pane.style.display = "none";
                rightPanel.style.display = "flex";
                if (split) split.style.display = "none";
                if (els[0]) {
                  els[0].style.display = st.desktopTab === "properties" ? "block" : "none";
                  els[0].style.height = "100%";
                  els[0].style.flex = "1 1 100%";
                }
                if (els[1]) {
                  els[1].style.display = st.desktopTab === "library" ? "block" : "none";
                  els[1].style.height = "100%";
                  els[1].style.flex = "1 1 100%";
                }
                window.dispatchEvent(new Event("resize"));
              }
            };
          });
          const els = rightPanel.querySelectorAll(":scope > .reflex-element"),
            split = rightPanel.querySelector(":scope > .reflex-splitter");
          if (split) split.style.display = "none";
          if (els[0]) {
            els[0].style.display = "block";
            els[0].style.height = "100%";
            els[0].style.flex = "1 1 100%";
          }
          if (els[1]) {
            els[1].style.display = "none";
          }
        }
      }
      const insp = document.querySelector(".inspector .inspector-content");
      const sel = proj && proj.selection && proj.selection.getSelectedObjects();
      if (insp && sel && sel.length > 0 && !insp.querySelector(".wa-scale-checks")) {
        const scaleRow = Array.from(insp.querySelectorAll("div")).find(d => d.children.length > 0 && d.children.length <= 4 && (d.textContent || "").includes("Scale W") && (d.textContent || "").includes("Scale H"));
        if (scaleRow) {
          const sc = document.createElement("div");
          sc.className = "wa-scale-checks";
          sc.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;padding:4px 0 6px;font-size:13px;color:#fff;";
          sc.innerHTML = "<label style=\"display:flex;align-items:center;gap:8px;cursor:pointer;\">Uniform <input type=\"checkbox\" class=\"wa-blue-chk\" id=\"wa-uni-chk\" " + (st.uniform ? "checked" : "") + "/></label><label style=\"display:flex;align-items:center;gap:8px;cursor:pointer;\">Skew <input type=\"checkbox\" class=\"wa-blue-chk\" id=\"wa-skew-chk\" " + (st.skew ? "checked" : "") + "/></label>";
          scaleRow.insertAdjacentElement("afterend", sc);
          sc.querySelector("#wa-uni-chk").onchange = e => {
            st.uniform = e.target.checked;
            localStorage.setItem("wa_uniform", String(st.uniform));
            localStorage.setItem("wickAnimateUniformTransform", String(st.uniform));
          };
          sc.querySelector("#wa-skew-chk").onchange = e => {
            st.skew = e.target.checked;
            localStorage.setItem("wa_skew", String(st.skew));
            localStorage.setItem("wickAnimateMobileSkew", String(st.skew));
          };
        }
      }
      const clip = Array.isArray(sel) && sel.length === 1 && sel[0].classname === "Clip" ? sel[0] : null;
      const existing = insp && insp.querySelector(".wa-inspector-group");
      if (!insp || !clip) {
        if (existing) existing.remove();
        return;
      }
      if (existing && existing.dataset.clipUuid !== clip.uuid) existing.remove();
      if (!insp.querySelector(".wa-inspector-group")) {
        const box = document.createElement("div");
        box.className = "inspector-item wa-inspector-group";
        box.dataset.clipUuid = clip.uuid;
        box.style.cssText = "padding:8px 10px;border-bottom:3px solid #141414;";
        const layers = proj.activeTimeline && proj.activeTimeline.layers || [],
          curLayer = clip.parentLayer;
        const opts = "<option value=\"\">None</option>" + layers.filter(l => l !== curLayer).map(l => "<option value=\"" + l.uuid + "\" " + (curLayer && curLayer.parentLayerUUID === l.uuid ? "selected" : "") + ">" + (l.name || "Layer") + "</option>").join("");
        box.innerHTML = "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-save-clip-btn\">Save to Clip Library</button>" + (st.layout !== "Desktop" && !(insp.textContent || "").includes("Toggle Frame Picker") ? "<button type=\"button\" class=\"wa-green-btn\" id=\"wa-toggle-fp-btn\">Toggle Frame Picker</button><div class=\"wa-fp-grid\" id=\"wa-fp-grid\" style=\"display:" + (st.pickerOpen ? "flex" : "none") + ";\"></div>" : "") + "<div style=\"text-align:center;font-size:12px;color:#CCC;margin-top:4px;font-weight:700;\">Layer Parent:</div><select class=\"wa-dark-select\" id=\"wa-parent-sel\">" + opts + "</select>";
        insp.insertBefore(box, insp.firstChild);
        box.querySelector("#wa-parent-sel").onchange = e => {
          if (curLayer) {
            curLayer.parentLayerUUID = e.target.value || null;
            curLayer._waLastT = null;
          }
        };
        box.querySelector("#wa-save-clip-btn").onclick = () => {
          if (window.Wick && Wick.ClipAsset && Wick.ClipAsset.fromClip) Wick.ClipAsset.fromClip(clip, proj, asset => {
            proj.addAsset(asset);
            if (proj.projectDidChange) proj.projectDidChange();
            showToast('Saved "' + (clip.identifier || "Clip") + '" to Clip Library!');
          });
        };
        const grid = box.querySelector("#wa-fp-grid"),
          fpBtn = box.querySelector("#wa-toggle-fp-btn");
        if (grid && st.pickerOpen) renderThumbsInto(clip, grid, t => renderThumbsInto(t, grid));
        if (fpBtn && grid) fpBtn.onclick = () => {
          st.pickerOpen = !st.pickerOpen;
          grid.style.display = st.pickerOpen ? "flex" : "none";
          if (st.pickerOpen) renderThumbsInto(clip, grid, t => renderThumbsInto(t, grid));
        };
      }
    };
    new MutationObserver(syncDOM).observe(document.body, {
      childList: true,
      subtree: true
    });
    setInterval(syncDOM, 300);
  }
  const boot = setInterval(() => {
    if (window.Wick && getProject()) {
      clearInterval(boot);
      startEngineLoop();
      startUI();
    }
  }, 250);
})(typeof void 0 !== "undefined" ? void 0 : null);