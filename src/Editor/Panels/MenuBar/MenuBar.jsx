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
import ActionButton from 'Editor/Util/ActionButton/ActionButton';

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
        if (proj.guiElement) {
          const gui = proj.guiElement;
          const visibleWidth = (gui.canvas ? gui.canvas.width : 800) - 220;
          const targetX = (num - 1) * (gui.gridCellWidth || 24) - visibleWidth / 2;
          gui.scrollX = Math.max(0, targetX);
          gui.draw();
        }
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
            <div
              onClick={() => this.setState({ showFrameNav: false })}
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                width: "100vw",
                height: "100vh",
                backgroundColor: "rgba(0, 0, 0, 0.5)",
                animation: "frameNavFadeIn 0.16s ease-out",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999
              }}>
              <form
                onSubmit={this.jumpToFrame}
                onClick={(e) => e.stopPropagation()}
                style={{
                  backgroundColor: "#3D3D3D",
                  color: "#ffffff",
                  borderRadius: "6px",
                  padding: "20px 24px",
                  width: "340px",
                  maxWidth: "90vw",
                  boxShadow: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  position: "relative"
                }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "18px", fontWeight: "700" }}>Frame Navigator</span>
                  <button
                    type="button"
                    onClick={() => this.setState({ showFrameNav: false })}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#aaaaaa",
                      fontSize: "18px",
                      cursor: "pointer",
                      lineHeight: 1
                    }}>
                    ×
                  </button>
                </div>
                <label style={{ color: "#ffffff", fontSize: "14px", margin: 0 }}>
                  Select a number to navigate to that frame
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
                    height: "32px",
                    padding: "0 10px",
                    backgroundColor: "#555555",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "4px",
                    fontSize: "14px",
                    outline: "none"
                  }}
                />
                <div style={{ marginTop: "2px" }}>
                  <ActionButton
                    color="green"
                    text="Enter"
                    action={() => this.jumpToFrame()}
                  />
                </div>
              </form>
            </div>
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
            id="mobile-frame-navigator-btn"
            text="frames"
            action={() => this.setState({ showFrameNav: !this.state.showFrameNav, frameNavInput: String((this.props.project && this.props.project.activeTimeline && this.props.project.activeTimeline.playheadPosition) || 1) })}
            color="frame"
          />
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
