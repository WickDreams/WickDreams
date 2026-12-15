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

Wick.GUIElement.ScrollbarGrabber = class extends Wick.GUIElement {
    constructor (model, direction) {
        super(model);

        this.cursor = 'grab';

        this.direction = direction;
        this.horizontalLength = 100;
        this.verticalLength = 50;
    }

    draw () {
        super.draw();

        var ctx = this.ctx;

        // Set color based on if the mouse is hovered over the bar
        var fillColor = this.mouseState === 'over' ? Wick.GUIElement.SCROLLBAR_ACTIVE_FILL_COLOR : Wick.GUIElement.SCROLLBAR_FILL_COLOR;
        var r = Wick.GUIElement.SCROLLBAR_BORDER_RADIUS;
        var s = Wick.GUIElement.SCROLLBAR_SIZE - Wick.GUIElement.SCROLLBAR_MARGIN;

        // Draw the bar
        ctx.fillStyle = fillColor;
        ctx.save();
        ctx.translate(Wick.GUIElement.SCROLLBAR_MARGIN/2, Wick.GUIElement.SCROLLBAR_MARGIN/2);
            if(this.direction === 'horizontal') {
                ctx.beginPath();
                ctx.roundRect(0, 0, this.horizontalLength, s, r);
                ctx.fill();
            } else if (this.direction === 'vertical') {
                ctx.beginPath();
                ctx.roundRect(0, 0, s, this.verticalLength, r);
                ctx.fill();
            }
        ctx.restore();
    }

    onMouseDown (e) {
        this._dragStartClientX = e.clientX;
        this._dragStartClientY = e.clientY;
        this._dragStartScrollX = this.project.scrollX;
        this._dragStartScrollY = this.project.scrollY;
    }

    onMouseDrag (e) {
        if(this.direction === 'horizontal') {
            const dx = (typeof this._dragStartClientX === "number")
                ? (e.clientX - this._dragStartClientX) * this.scrollRatioX
                : e.movementX * this.scrollRatioX;
            const base = (typeof this._dragStartScrollX === "number") ? this._dragStartScrollX : this.project.scrollX;
            this.project.scrollX = Math.max(0, Math.min(this.project.horizontalScrollSpace, base + dx));
            const timeline = (this.model && this.model.activeTimeline) || (this.project.model && this.project.model.activeTimeline);
            if (timeline) {
                const cellW = this.gridCellWidth || 24;
                const viewW = Math.max(cellW, (this.canvas ? this.canvas.width : 800) - (Wick.GUIElement.LAYERS_CONTAINER_WIDTH || 175));
                const ratio = this.project.horizontalScrollSpace > 0
                    ? Math.min(1, Math.max(0, this.project.scrollX / this.project.horizontalScrollSpace))
                    : 0;
                const visibleCols = Math.max(0, Math.floor(viewW / cellW) - 1);
                const nextPos = Math.max(1, Math.round(this.project.scrollX / cellW) + 1 + Math.round(ratio * visibleCols));
                if (timeline.playheadPosition !== nextPos) {
                    timeline.playheadPosition = nextPos;
                    const projModel = this.project.model || this.model;
                    if (projModel && projModel.playAudioScrubSounds) projModel.playAudioScrubSounds();
                    this.projectWasSoftModified();
                }
            }
        } else if (this.direction === 'vertical') {
            const dy = (typeof this._dragStartClientY === "number")
                ? (e.clientY - this._dragStartClientY) * this.scrollRatioY
                : e.movementY * this.scrollRatioY;
            const baseY = (typeof this._dragStartScrollY === "number") ? this._dragStartScrollY : this.project.scrollY;
            this.project.scrollY = Math.max(0, Math.min(this.project.verticalScrollSpace, baseY + dy));
        }
    }

    get bounds () {
        if(this.direction === 'horizontal') {
            return {
                x: 0,
                y: 0,
                width: this.horizontalLength,
                height: Wick.GUIElement.SCROLLBAR_SIZE,
            };
        } else if(this.direction === 'vertical') {
            return {
                x: 0,
                y: 0,
                width: Wick.GUIElement.SCROLLBAR_SIZE,
                height: this.verticalLength,
            };
        }
    }
}
