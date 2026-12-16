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

import React, { Component } from 'react';

import './_editorsettings.scss';
import 'Editor/Panels/Inspector/InspectorFramePicker/_inspectorframepicker.scss';
import WickInput from 'Editor/Util/WickInput/WickInput';

import iconBackwards from 'resources/timeline-icons/backwards.svg';
import iconForwards from 'resources/timeline-icons/forwards.svg';
import iconFramesSmall from 'resources/timeline-icons/framesSmall.png';
import iconFramesNormal from 'resources/timeline-icons/framesNormal.png';
import iconFramesLarge from 'resources/timeline-icons/framesLarge.png';
import iconGapFillMenuBlankFrames from 'resources/timeline-icons/gapFillMenuBlankFrames.png';
import iconGapFillMenuExtendFrames from 'resources/timeline-icons/gapFillMenuExtendFrames.png';

class EditorSettings extends Component {
  constructor () {
    super();

    this.state = {
      clipboardMode: localStorage.getItem('CandleClipboardMode') || 'wick',
      frameSizeValue: (() => {
        const stored = localStorage.getItem('wickEditorFrameSizeValue');
        if (stored !== null) return parseInt(stored);
        // migrate old string value (scale: 0=xsmall, 50=small, 100=normal, 150=large)
        const legacy = localStorage.getItem('wickEditorFrameSizeMode');
        return legacy === 'small' ? 50 : legacy === 'large' ? 150 : 100;
      })(),
      fillGapsMethod: localStorage.getItem('wickEditorFillGapsMethod') || 'auto_extend',
      paintBehind: localStorage.getItem('wickAnimatePaintBehind') === 'true',
      vectorTrim: localStorage.getItem('wickAnimateVectorTrim') === 'true',
      mobileLayout: localStorage.getItem('wickAnimateMobileLayout') === 'true',
      adobeLayout: localStorage.getItem('wickAnimateAdobeLayout') === 'true',
      hideClipBorders: localStorage.getItem('wickAnimateHideClipBorders') === 'true',
      autoCleanRAM: localStorage.getItem('wickAnimateAutoCleanRAM') === 'true',
    }
  }

  render () {
    let optionsLabels = [];
    let options = this.props.getToolSettingRestrictions('onionSkinStyle').options;
    for (let i = 0; i < options.length; i++) {
      optionsLabels.push({label: options[i], value: options[i]});
    }

    const clipboardOptions = [
      { label: 'Wick Clipboard Only',     value: 'wick'   },
      { label: 'Device & Wick Clipboard', value: 'device' },
    ];

    let outsideClipStyleContent;
    switch (this.props.getToolSetting('outsideClipStyle')) {
      case 'standard':
        const inputRestrictions = this.props.getToolSettingRestrictions('outsideClipStandardOpacity');
        outsideClipStyleContent = (
          <>
            <div className="editor-settings-row">
              Object Opacity:
              <div className="editor-settings-slider-row">
                <WickInput
                  className="editor-settings-slider-row-slider"
                  type="slider"
                  id="editor-settings-outside-clip-opacity-slider"
                  value={this.props.getToolSetting('outsideClipStandardOpacity')}
                  onChange={(val) => {this.props.setToolSetting('outsideClipStandardOpacity', val)}}
                  {...inputRestrictions} />
                <WickInput
                  className="editor-settings-slider-row-number"
                  type="numeric"
                  id="editor-settings-outside-clip-opacity-number"
                  value={this.props.getToolSetting('outsideClipStandardOpacity')}
                  onChange={(val) => {this.props.setToolSetting('outsideClipStandardOpacity', val)}}
                  {...inputRestrictions} />
              </div>
            </div>
            <div className="editor-settings-row">
              <WickInput
                className="editor-settings-checkbox"
                type="checkbox"
                id="editor-settings-outside-clip-border-checkbox"
                label="Show Main Borders"
                checked={this.props.getToolSetting('outsideClipShowBorder')}
                onChange={(val) => {this.props.setToolSetting('outsideClipShowBorder', !this.props.getToolSetting('outsideClipShowBorder'))}} />
            </div>
          </>
        );
        break;
      case 'none':
      default:
        outsideClipStyleContent = (<></>);
    }

    return (
      <div className="editor-settings-modal-body">
        <div className="editor-settings-row">
            <WickInput
              type="button"
              className="wick-frame-picker-switch"
              onClick={() => {
                const freed = window.wickCleanRAMAndCache ? window.wickCleanRAMAndCache(true) : 0;
                if (window.editor && window.editor.toast) {
                  window.editor.toast("Cleared RAM & Cache (" + freed + " unused objects freed)", "info");
                }
              }}>
              Clear RAM & Cache Now
            </WickInput>
          </div>
        <div className="editor-settings-group">
          <div className="editor-settings-group-title">Layout</div>
          <div className="editor-settings-row">
            <WickInput
              className="editor-settings-checkbox"
              type="checkbox"
              id="editor-settings-mobile-layout-checkbox"
              label="Mobile / Compact Layout"
              checked={this.state.mobileLayout}
              onChange={() => {
                const next = !this.state.mobileLayout;
                this.setState({ mobileLayout: next });
                localStorage.setItem('wickAnimateMobileLayout', String(next));
                if (next) { this.setState({ adobeLayout: false }); localStorage.setItem('wickAnimateAdobeLayout', 'false'); }
                if (window.editor && window.editor.forceUpdate) window.editor.forceUpdate();
                setTimeout(() => window.dispatchEvent(new Event("resize")), 0);
              }} />
          </div>
          <div className="editor-settings-row">
            <WickInput
              className="editor-settings-checkbox"
              type="checkbox"
              id="editor-settings-adobe-layout-checkbox"
              label="Adobe Animate Layout (Left Tools + Tabbed Sidebar)"
              checked={this.state.adobeLayout}
              onChange={() => {
                const next = !this.state.adobeLayout;
                this.setState({ adobeLayout: next, mobileLayout: next ? false : this.state.mobileLayout });
                localStorage.setItem('wickAnimateAdobeLayout', String(next));
                if (next) localStorage.setItem('wickAnimateMobileLayout', 'false');
                if (window.editor && window.editor.forceUpdate) window.editor.forceUpdate();
                setTimeout(() => window.dispatchEvent(new Event("resize")), 0);
              }} />
          </div>
        </div>

        <div className="editor-settings-group">
          <label htmlFor="clipboard-mode" className="editor-settings-group-title">Clipboard</label>
            Mode:
            <WickInput
              type="select"
              id="clipboard-mode"
              value={this.state.clipboardMode}
              options={clipboardOptions}
              onChange={(val) => {
                this.setState({ clipboardMode: val.value });
                localStorage.setItem('CandleClipboardMode', val.value);
              }}
            />
        </div>

        <div className="editor-settings-group">
          <label htmlFor="onion-skin-style" className="editor-settings-group-title">Onion Skinning</label>
            Style:
            <WickInput
              type="select"
              id="onion-skin-style"
              value={this.props.getToolSetting('onionSkinStyle')}
              options={optionsLabels}
              onChange={(val) => {this.props.setToolSetting('onionSkinStyle', val.value)}}
            />
          {
            this.props.getToolSetting('onionSkinStyle') !== 'standard' &&
            <div className="editor-settings-row">
              Outline Colors:
              <div className="editor-settings-color-containers-row">
                <div className="editor-settings-color-container">
                  <img className="forward-backward-icon" alt="B:" src={iconBackwards}/>

                  <WickInput
                  type="color"
                  id="editor-settings-backward-color-picker"
                  disableAlpha={true}
                  placement={'bottom'}
                  color={this.props.getToolSetting('backwardOnionSkinTint').rgba}
                  onChange={(color) => {this.props.setToolSetting('backwardOnionSkinTint', new window.Wick.Color(color))}}
                  colorPickerType={this.props.colorPickerType}
                  changeColorPickerType={this.props.changeColorPickerType}
                  updateLastColors={this.props.updateLastColors}
                  lastColorsUsed={this.props.lastColorsUsed} />
                </div>

                <div className="editor-settings-color-container">
                  <img className="forward-backward-icon" alt="F:" src={iconForwards}/>

                  <WickInput
                  type="color"
                  id="editor-settings-forward-color-picker"
                  disableAlpha={true}
                  placement={'bottom'}
                  color={this.props.getToolSetting('forwardOnionSkinTint').rgba}
                  onChange={(color) => {this.props.setToolSetting('forwardOnionSkinTint', new window.Wick.Color(color))}}
                  colorPickerType={this.props.colorPickerType}
                  changeColorPickerType={this.props.changeColorPickerType}
                  updateLastColors={this.props.updateLastColors}
                  lastColorsUsed={this.props.lastColorsUsed} />
                </div>
              </div>
            </div>
          }
          <br />
          <label htmlFor="outside-clip-style" className="editor-settings-group-title">Outside Clip Viewer</label>
            Style:
            <WickInput
              type="select"
              id="editor-settings-outside-clip-style"
              value={this.props.getToolSetting('outsideClipStyle')}
              options={
                this.props.getToolSettingRestrictions('outsideClipStyle').options.map(option => ({label: option, value: option}))
              }
              onChange={(val) => {this.props.setToolSetting('outsideClipStyle', val.value)}}
            />
          {outsideClipStyleContent}
        </div>

        <div className="editor-settings-group">
          <label className="editor-settings-group-title">Timeline</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <img alt="" src={
              this.state.frameSizeValue >= 125 ? iconFramesLarge :
              this.state.frameSizeValue >= 75  ? iconFramesNormal :
              iconFramesSmall
            } style={{ height: '18px' }}/>
            Frame Size:
          </div>
          <div style={{ padding: '4px 2px 0' }}>
            <input
              type="range"
              min="0"
              max="150"
              step="1"
              value={this.state.frameSizeValue}
              style={{ width: '100%', cursor: 'pointer' }}
              onChange={(e) => {
                const v = parseInt(e.target.value);
                this.setState({ frameSizeValue: v });
                localStorage.setItem('wickEditorFrameSizeValue', v);
                if (window.Wick && window.Wick.GUIElement) {
                  const G = window.Wick.GUIElement;
                  // anchors: 0=xsmall(8,16), 50=small(22,32), 100=normal(38,42), 150=large(62,52)
                  const XSW = 8, XSH = 16;
                  let w, h;
                  if (v <= 50) {
                    const t = v / 50;
                    w = Math.round(XSW + t * (G.GRID_SMALL_CELL_WIDTH  - XSW));
                    // below value 30, height stops shrinking (freeze at v=25 height)
                    const ht = Math.max(v, 30) / 50;
                    h = Math.round(XSH + ht * (G.GRID_SMALL_CELL_HEIGHT - XSH));
                  } else if (v <= 100) {
                    const t = (v - 50) / 50;
                    w = Math.round(G.GRID_SMALL_CELL_WIDTH  + t * (G.GRID_NORMAL_CELL_WIDTH  - G.GRID_SMALL_CELL_WIDTH));
                    h = Math.round(G.GRID_SMALL_CELL_HEIGHT + t * (G.GRID_NORMAL_CELL_HEIGHT - G.GRID_SMALL_CELL_HEIGHT));
                  } else {
                    const t = (v - 100) / 50;
                    w = Math.round(G.GRID_NORMAL_CELL_WIDTH  + t * (G.GRID_LARGE_CELL_WIDTH  - G.GRID_NORMAL_CELL_WIDTH));
                    h = Math.round(G.GRID_NORMAL_CELL_HEIGHT + t * (G.GRID_LARGE_CELL_HEIGHT - G.GRID_NORMAL_CELL_HEIGHT));
                  }
                  G.GRID_DEFAULT_CELL_WIDTH  = w;
                  G.GRID_DEFAULT_CELL_HEIGHT = Math.max(h, 30); // min height keeps layer buttons from overflowing
                  // below value 15, hide the content dots
                  G.HIDE_CONTENT_DOTS = v < 15;
                }
              }}
            />
            {/* icons pinned at their proportional track positions: small=50/150=33%, normal=100/150=67%, large=150/150=100% */}
            <div style={{ position: 'relative', height: '20px', marginTop: '2px' }}>
              <img alt="Small"  src={iconFramesSmall}  style={{ position: 'absolute', left: 'calc(33.3% - 8px)',  height: '16px', opacity: 0.6 }} />
              <img alt="Normal" src={iconFramesNormal} style={{ position: 'absolute', left: 'calc(66.7% - 8px)',  height: '16px', opacity: 0.6 }} />
              <img alt="Large"  src={iconFramesLarge}  style={{ position: 'absolute', left: 'calc(100% - 16px)', height: '16px', opacity: 0.6 }} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
            <img alt="" src={
              this.state.fillGapsMethod === 'blank_frames'
                ? iconGapFillMenuBlankFrames
                : iconGapFillMenuExtendFrames
            } style={{ height: '18px' }}/>
            Gap Fill:
          </div>
          <WickInput
            type="select"
            value={this.state.fillGapsMethod}
            options={[
              { label: 'Extend Frames', value: 'auto_extend'  },
              { label: 'Blank Frames',  value: 'blank_frames' },
            ]}
            onChange={(val) => {
              const method = val.value;
              this.setState({ fillGapsMethod: method });
              localStorage.setItem('wickEditorFillGapsMethod', method);
              if (this.props.project && this.props.project.activeTimeline) {
                this.props.project.activeTimeline.fillGapsMethod = method;
              }
            }}
          />
        </div>
        <div className="editor-settings-group">
          <div className="editor-settings-group-title">Experimental</div>
          <div className="editor-settings-row">
            <WickInput
              className="editor-settings-checkbox"
              type="checkbox"
              id="editor-settings-paint-behind-checkbox"
              label="Paint Behind (Brush)"
              checked={this.state.paintBehind}
              onChange={() => {
                const next = !this.state.paintBehind;
                this.setState({ paintBehind: next });
                localStorage.setItem('wickAnimatePaintBehind', String(next));
              }} />
          </div>
          <div className="editor-settings-row">
            <WickInput
              className="editor-settings-checkbox"
              type="checkbox"
              id="editor-settings-vector-trim-checkbox"
              label="Vector Trimming (Eraser)"
              checked={this.state.vectorTrim}
              onChange={() => {
                const next = !this.state.vectorTrim;
                this.setState({ vectorTrim: next });
                localStorage.setItem('wickAnimateVectorTrim', String(next));
              }} />
          </div>
          
          <div className="editor-settings-row">
            <WickInput
              className="editor-settings-checkbox"
              type="checkbox"
              id="editor-settings-hide-clip-borders-checkbox"
              label="Hide Clip Blue Borders"
              checked={this.state.hideClipBorders}
              onChange={() => {
                const next = !this.state.hideClipBorders;
                this.setState({ hideClipBorders: next });
                localStorage.setItem('wickAnimateHideClipBorders', String(next));
                if (this.props.project && this.props.project.view) this.props.project.view.render();
              }} />
          </div>
          <div className="editor-settings-row">
            <WickInput
              className="editor-settings-checkbox"
              type="checkbox"
              id="editor-settings-auto-ram-checkbox"
              label="Auto RAM & Cache Cleaner"
              checked={this.state.autoCleanRAM}
              onChange={() => {
                const next = !this.state.autoCleanRAM;
                this.setState({ autoCleanRAM: next });
                localStorage.setItem('wickAnimateAutoCleanRAM', String(next));
                if (next && window.wickCleanRAMAndCache) window.wickCleanRAMAndCache(false);
              }} />
          </div>
          
          


        </div>
      </div>
    )
  }
}

export default EditorSettings
