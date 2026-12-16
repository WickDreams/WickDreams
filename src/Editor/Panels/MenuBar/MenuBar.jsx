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
import ToolButton from 'Editor/Panels/Toolbox/ToolButton/ToolButton';

class MenuBar extends Component {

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
          
</div>

        <div className="menu-bar-project-name" role="button" onClick={() => this.props.openModal("SimpleProjectSettings")}>
          {this.props.projectName}
        </div>

        <div className="menu-bar-actions-container">

          {localStorage.getItem("wickAnimateAdobeLayout") === "true" && this.props.editorActions && (
            <div style={{ display: "flex", alignItems: "center", gap: "2px", marginRight: "24px", paddingRight: "12px", borderRight: "2px solid #2b2b2b" }}>
              <ToolButton getActiveToolName={() => ""} setActiveTool={() => {}} keyMap={this.props.keyMap} action={this.props.editorActions.delete.action} name={this.props.editorActions.delete.icon} tooltip={this.props.editorActions.delete.tooltip} className="toolbox-item" />
              <ToolButton getActiveToolName={() => ""} setActiveTool={() => {}} keyMap={this.props.keyMap} action={this.props.editorActions.copy.action} name={this.props.editorActions.copy.icon} tooltip={this.props.editorActions.copy.tooltip} className="toolbox-item" />
              <ToolButton getActiveToolName={() => ""} setActiveTool={() => {}} keyMap={this.props.keyMap} action={this.props.editorActions.paste.action} name={this.props.editorActions.paste.icon} tooltip={this.props.editorActions.paste.tooltip} className="toolbox-item" />
              <ToolButton getActiveToolName={() => ""} setActiveTool={() => {}} keyMap={this.props.keyMap} action={this.props.editorActions.undo.action} name={this.props.editorActions.undo.icon} tooltip={this.props.editorActions.undo.tooltip} className="toolbox-item" />
              <ToolButton getActiveToolName={() => ""} setActiveTool={() => {}} keyMap={this.props.keyMap} action={this.props.editorActions.redo.action} name={this.props.editorActions.redo.icon} tooltip={this.props.editorActions.redo.tooltip} className="toolbox-item" />
            </div>
          )}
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
    return (
      <>
        {this.props.renderSize === "small" ? this.renderMobile() : this.renderDesktop()}
      </>
    );
  }
}

export default MenuBar
