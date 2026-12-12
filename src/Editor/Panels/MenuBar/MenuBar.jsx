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
import './_menubar.scss';
import MenuBarButton from './MenuBarButton/MenuBarButton';
import MenuBarIconButton from './MenuBarIconButton/MenuBarIconButton';
import MenuBarSupportButton from './MenuBarSupportButton/MenuBarSupportButton';

class MenuBar extends Component {
  constructor(props) {
    super(props);
    this.state = {
      showFrameNav: false,
      targetFrame: ""
    };
  }

  jumpToFrame = (e) => {
    if (e) e.preventDefault();
    const num = parseInt(this.state.targetFrame, 10);
    if (!isNaN(num) && num >= 1) {
      const proj = this.props.project || (window.editor && window.editor.project);
      if (proj && proj.activeTimeline) {
        proj.activeTimeline.playheadPosition = num;
        if (proj.view) proj.view.render();
        if (window.editor && window.editor.projectDidChange) window.editor.projectDidChange();
      }
      this.setState({ showFrameNav: false, targetFrame: "" });
    }
  };

  renderDesktop = () => {
    return(
      <div className="docked-pane menu-bar" aria-label="Menu Bar">
        <div className="menu-bar-info-container">
          <MenuBarIconButton
            id="tool-information-button"
            tooltip="Editor Information"
            action={() => this.props.openModal('EditorInfo')}
            icon="mascotmark"
            />
          <MenuBarButton
            text="frame navigator"
            color="save"
            action={() => this.setState({ showFrameNav: !this.state.showFrameNav })}
          />
          {this.state.showFrameNav && (
            <form
              onSubmit={this.jumpToFrame}
              style={{
                position: "absolute",
                top: "42px",
                left: "44px",
                zIndex: 1000,
                backgroundColor: "#262626",
                border: "1px solid #191919",
                borderRadius: "6px",
                padding: "12px 14px",
                boxShadow: "0 6px 18px rgba(0, 0, 0, 0.55)",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                minWidth: "230px"
              }}>
              <label style={{ color: "#ffffff", fontSize: "13px", fontWeight: "600", margin: 0 }}>
                Select a number to navigate to timeline:
              </label>
              <input
                type="number"
                min="1"
                autoFocus
                placeholder="Type frame number..."
                value={this.state.targetFrame}
                onChange={(e) => this.setState({ targetFrame: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Escape") this.setState({ showFrameNav: false }); }}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  height: "30px",
                  padding: "0 8px",
                  backgroundColor: "#4F4F4F",
                  color: "#ffffff",
                  border: "1px solid #1EE39A",
                  borderRadius: "4px",
                  fontSize: "13px",
                  outline: "none"
                }}
              />
            </form>
          )}

          
          </div>

        <div className="menu-bar-project-name" role="button" onClick={() => this.props.openModal("SimpleProjectSettings")}>
          {this.props.projectName}
        </div>

        <div className="menu-bar-actions-container">

          <MenuBarButton
            text="new"
            action={this.props.openNewProjectConfirmation}
          />

          <MenuBarButton
            text="open"
            action={this.props.openProjectFileDialog}
            useClickEvent={true}
          />

          <MenuBarButton
            text="export"
            action={() => {this.props.exporting ? this.props.openExportMedia() : this.props.openExportOptions()}}
          />

          <MenuBarButton
            text="save"
            action={this.props.exportProjectAsWickFile}
            color='save'
          />
          
          <MenuBarIconButton
            icon="gear"
            action={() => this.props.openModal('SettingsModal')}
            tooltip="Editor Settings"
            tooltipPlace="left"
            id="editor-settings-button" />
        </div>
      </div>
    )
  }
  
  renderMobile = () => {
    return (
      <div className="docked-pane menu-bar">
        <MenuBarIconButton icon="hamburger" action={() => this.props.openModal('MobileMenuModal')}/>

        <MenuBarSupportButton
          icon="redheart"
          id="support-us-button"
          action={() => window.open("https://discord.gg/5esxxWxd7Z")}
        />
        
        <div role="button" onClick={() => this.props.openModal("SimpleProjectSettings")} className="menu-bar-project-name-mobile">
          {this.props.projectName}
        </div>

        <div className="menu-bar-actions-container">
          <MenuBarButton
            text="save"
            action={this.props.exportProjectAsWickFile}
            color='save'
          />
        </div>
      </div>
    );
  }

  render() {
    if (this.props.renderSize === "small") {
      return this.renderMobile();
    }
    else {
      return this.renderDesktop();
    }
  }
}

export default MenuBar
