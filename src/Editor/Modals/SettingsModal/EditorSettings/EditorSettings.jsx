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
        </div>
      </div>
    )
  }
}

export default EditorSettings
