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

Wick.Tools.Eraser = class extends Wick.Tool {
    /**
     *
     */
    constructor () {
        super();

        this.name = 'eraser';

        this.path = null;

        this.cursorSize = null;
        this.cachedCursor = null;

        // gesture controls - H.A.
        this._gestureInterrupted = false;
        this._suppressCommit = false;
        this._gestureSeqAtStart = 0;
        this._strokeStartedAt = 0;

    }

    get doubleClickEnabled () {
        return false;
    }

    /**
     *
     * @type {string}
     */
    get cursor () {
        return this.cachedCursor || 'crosshair';
    }

    get isDrawingTool () {
        return true;
    }

    onActivate (e) {
        this.cursorSize = null;
    }

    onDeactivate (e) {
        if(this.path) {
            this.path.remove();
            this.path = null;
        }
    }

    onMouseMove (e) {
        // Don't render cursor after every mouse move, cache and only render when size changes
        var cursorNeedsRegen = this.getSetting('eraserSize') !== this.cursorSize;

        if(cursorNeedsRegen) {
            this.cachedCursor = this.createDynamicCursor('#ffffff', this.getSetting('eraserSize') + 1);
            this.cursorSize = this.getSetting('eraserSize');
            this.setCursor(this.cachedCursor);
        }
    }

    onMouseDown (e) {

        // If a gesture is active now, don’t begin -_- 
        if (window.Wick && Wick.gesture && Wick.gesture.active) {
            this._gestureInterrupted = true;
            this._suppressCommit = true;
            return;
        }

        // track stroke and clear gesture interrupt
        this._gestureInterrupted = false;
        this._suppressCommit = false;
        this._gestureSeqAtStart = (window.Wick && Wick.gesture && Wick.gesture.seq) ? Wick.gesture.seq : 0;
        this._strokeStartedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());

        if (!this.path) {
            this.path = new this.paper.Path({
                strokeColor: 'white',
                strokeCap: 'round',
                strokeWidth: (this.getSetting('eraserSize') + 1) / this.paper.view.zoom,
            });
        }

        // Add two points so we always at least have a dot.
        this.path.add(e.point);
        this.path.add(e.point);
    }

    onMouseDrag (e) {

        // If a two-finger gesture begins mid-stroke, abort! 
        if (window.Wick && Wick.gesture && Wick.gesture.active) {
            this._gestureInterrupted = true;
            this._suppressCommit = true;
            this._cancelPath(); // remove in-progress eraser path 
            return;
        }

        if (e.point) {
            this.path.add(e.point);
            this.path.smooth();
        }
    }

    onMouseUp (e) {

        // Compute interruption (before touching this.path) - H.A.
        const g = (window.Wick && Wick.gesture) || {};
        const gestureActiveNow = !!g.active;
        const gestureStartedDuringStroke =
        (g.lastStartAt && this._strokeStartedAt && g.lastStartAt >= this._strokeStartedAt) ||
        ((g.seq || 0) !== (this._gestureSeqAtStart || 0));

        const interrupted = this._suppressCommit || this._gestureInterrupted || gestureActiveNow || gestureStartedDuringStroke;

        if (interrupted) {
            this._cancelPath(); // safety net right here
            this._suppressCommit = false;
            this._gestureInterrupted = false;
            return;
        }

        if(!this.path) return;

        if (window.localStorage && localStorage.getItem('wickAnimateVectorTrim') === 'true') {
            const eraserSwipe = this.path;
            const activeLayer = this.paper.project.activeLayer;
            const candidates = activeLayer.children.filter(c => c !== eraserSwipe && (c instanceof this.paper.Path || c instanceof this.paper.CompoundPath));
            let trimmedAny = false;

            const isTouchedBySwipe = (item) => {
                if (!item || !item.bounds || !item.bounds.intersects(eraserSwipe.bounds)) return false;
                if (item.getIntersections(eraserSwipe).length > 0) return true;
                for (let i = 0; i < eraserSwipe.segments.length; i++) {
                    const pt = eraserSwipe.segments[i].point;
                    if (item.contains(pt) || (item.getNearestPoint && item.getNearestPoint(pt).getDistance(pt) <= eraserSwipe.strokeWidth)) {
                        return true;
                    }
                }
                return false;
            };

            candidates.forEach(target => {
                if (!isTouchedBySwipe(target)) return;

                // Collect all intersection points between target and every other path on the layer
                const otherPaths = candidates.filter(o => o !== target);
                let cutPoints = [];
                otherPaths.forEach(other => {
                    target.getIntersections(other).forEach(ix => cutPoints.push(ix.point));
                });

                if (cutPoints.length === 0) {
                    // No intersections on this stroke: delete the whole stray stroke if touched
                    target.remove();
                    trimmedAny = true;
                    return;
                }

                if (target instanceof this.paper.Path && !target.closed) {
                    // Open vector stroke (Pencil / Line): split at sorted intersection offsets and delete touched sub-segment
                    const offsets = cutPoints
                        .map(pt => target.getOffsetOf(target.getNearestPoint(pt)))
                        .filter(off => off > 0.01 && off < target.length - 0.01)
                        .sort((a, b) => b - a);
                    const uniqueOffsets = offsets.filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.5);
                    let pieces = [target];
                    uniqueOffsets.forEach(off => {
                        const loc = target.getLocationAt(off);
                        if (loc) {
                            const rightPiece = target.splitAt(loc);
                            if (rightPiece) pieces.push(rightPiece);
                        }
                    });
                    pieces.forEach(piece => {
                        if (isTouchedBySwipe(piece)) {
                            piece.remove();
                            trimmedAny = true;
                        }
                    });
                } else {
                    // Filled / Brush stroke: build a cutter blade across nearest intersection pair(s) and subtract touched tail
                    let cutBlades = [];
                    if (cutPoints.length >= 2) {
                        for (let i = 0; i < cutPoints.length; i++) {
                            for (let j = i + 1; j < cutPoints.length; j++) {
                                const dist = cutPoints[i].getDistance(cutPoints[j]);
                                if (dist > 0.5 && dist < 120 && !target.contains(cutPoints[i].add(cutPoints[j]).divide(2))) {
                                    const dir = cutPoints[j].subtract(cutPoints[i]).normalize();
                                    const perp = new this.paper.Point(-dir.y, dir.x).multiply(0.01);
                                    const p1 = cutPoints[i].subtract(dir.multiply(2));
                                    const p2 = cutPoints[j].add(dir.multiply(2));
                                    const blade = new this.paper.Path([
                                        p1.add(perp), p2.add(perp), p2.subtract(perp), p1.subtract(perp)
                                    ]);
                                    blade.closed = true;
                                    cutBlades.push(blade);
                                }
                            }
                        }
                    }
                    if (cutBlades.length > 0) {
                        let sliced = target.clone({ insert: false });
                        cutBlades.forEach(b => {
                            const next = sliced.subtract(b, { insert: false });
                            sliced.remove();
                            b.remove();
                            sliced = next;
                        });
                        const parts = sliced instanceof this.paper.CompoundPath ? sliced.children.slice() : [sliced];
                        let keptAny = false;
                        parts.forEach(part => {
                            part.fillColor = target.fillColor;
                            part.strokeColor = target.strokeColor;
                            part.strokeWidth = target.strokeWidth;
                            if (!isTouchedBySwipe(part)) {
                                activeLayer.addChild(part);
                                keptAny = true;
                            } else {
                                part.remove();
                            }
                        });
                        if (keptAny) {
                            target.remove();
                            trimmedAny = true;
                        }
                    }
                }
            });

            eraserSwipe.remove();
            this.path = null;
            if (trimmedAny) {
                this.fireEvent({ eventName: 'canvasModified', actionName: 'eraser' });
            }
            return;
        }

        var potraceResolution = 0.7;

        this.path.potrace({
            done: (tracedPath) => {
                this.path.remove();
                this.paper.project.activeLayer.erase(tracedPath,{});
                this.path = null;
                this.fireEvent({eventName: 'canvasModified', actionName:'eraser'});
            },
            resolution: potraceResolution * this.paper.view.zoom,
        });
    }

    _cancelPath () {
        if (this.path) {
            try { this.path.remove(); } catch (_) {}
            this.path = null;
        }
    }

}
