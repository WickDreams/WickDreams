import React, { Component } from "react";

class AlightTransformPad extends Component {
  constructor(props) {
    super(props);
    this.state = { mode: "move", uniformScale: true, dragging: false, lastX: 0, lastY: 0, tick: 0 };
  }
  getSelectedObject = () => {
    const proj = this.props.project;
    if (!proj || !proj.selection) return null;
    const sel = proj.selection.getSelectedObjects("Canvas");
    return Array.isArray(sel) && sel.length > 0 ? sel[0] : null;
  };
  getActiveTween = (obj) => {
    const proj = this.props.project;
    const frame = obj && obj.parentFrame;
    if (!proj || !frame || !frame.tweens) return null;
    const pos = proj.activeTimeline.playheadPosition;
    return frame.tweens.find(t => t.playheadPosition === pos) || null;
  };
  handlePointerDown = (e) => {
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    this.setState({ dragging: true, lastX: cx, lastY: cy });
    window.addEventListener("mousemove", this.handlePointerMove);
    window.addEventListener("mouseup", this.handlePointerUp);
    window.addEventListener("touchmove", this.handlePointerMove, { passive: false });
    window.addEventListener("touchend", this.handlePointerUp);
  };
  handlePointerMove = (e) => {
    if (!this.state.dragging) return;
    if (e.cancelable) e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = cx - this.state.lastX, dy = cy - this.state.lastY;
    this.setState({ lastX: cx, lastY: cy });
    const obj = this.getSelectedObject(), proj = this.props.project;
    if (!obj || !proj) return;
    const { mode, uniformScale } = this.state;
    if (mode === "move") {
      obj.x = Math.round((obj.x + dx) * 10) / 10;
      obj.y = Math.round((obj.y + dy) * 10) / 10;
    } else if (mode === "rotate") {
      obj.rotation = Math.round((obj.rotation + dx * 0.8) * 10) / 10;
    } else if (mode === "scale") {
      if (uniformScale) {
        const f = 1 + (dx - dy) * 0.006;
        obj.scaleX = Math.max(0.05, Math.round(obj.scaleX * f * 100) / 100);
        obj.scaleY = Math.max(0.05, Math.round(obj.scaleY * f * 100) / 100);
      } else {
        obj.scaleX = Math.max(0.05, Math.round(obj.scaleX * (1 + dx * 0.006) * 100) / 100);
        obj.scaleY = Math.max(0.05, Math.round(obj.scaleY * (1 - dy * 0.006) * 100) / 100);
      }
    } else if (mode === "pivot") {
      if (obj.pivotX !== undefined) obj.pivotX = Math.round((obj.pivotX + dx) * 10) / 10;
      if (obj.pivotY !== undefined) obj.pivotY = Math.round((obj.pivotY + dy) * 10) / 10;
    }
    if (proj.tryToAutoCreateTween) proj.tryToAutoCreateTween();
    if (proj.view) proj.view.render();
    if (proj.guiElement) proj.guiElement.draw();
    this.setState({ tick: this.state.tick + 1 });
  };
  handlePointerUp = () => {
    this.setState({ dragging: false });
    window.removeEventListener("mousemove", this.handlePointerMove);
    window.removeEventListener("mouseup", this.handlePointerUp);
    window.removeEventListener("touchmove", this.handlePointerMove);
    window.removeEventListener("touchend", this.handlePointerUp);
    if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Alight Transform Pad" });
  };
  toggleTweenKeyframe = () => {
    const obj = this.getSelectedObject(), proj = this.props.project;
    if (!obj || !proj || !obj.parentFrame) return;
    const frame = obj.parentFrame, existing = this.getActiveTween(obj);
    if (existing) frame.removeTween(existing); else frame.createTween();
    if (proj.guiElement) proj.guiElement.draw();
    if (this.props.projectDidChange) this.props.projectDidChange({ actionName: existing ? "Remove Tween Keyframe" : "Add Tween Keyframe" });
    this.setState({ tick: this.state.tick + 1 });
  };
  setEasing = (e) => {
    const tween = this.getActiveTween(this.getSelectedObject());
    if (tween) {
      tween.easingType = e.target.value;
      if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Change Tween Easing" });
      this.setState({ tick: this.state.tick + 1 });
    }
  };
  render() {
    if (!(typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateAlightPads") === "true")) return null;
    const obj = this.getSelectedObject();
    if (!obj) return null;
    const { mode, uniformScale, dragging } = this.state;
    const activeTween = this.getActiveTween(obj);
    const readout = mode === "move" ? "X: " + Math.round(obj.x) + "   Y: " + Math.round(obj.y) : mode === "rotate" ? "Angle: " + Math.round(obj.rotation) + "°" : mode === "scale" ? "Scale: " + obj.scaleX.toFixed(2) + " x " + obj.scaleY.toFixed(2) : "Pivot: " + Math.round(obj.pivotX || 0) + ", " + Math.round(obj.pivotY || 0);
    const tabBtn = (id, label) => (<button type="button" onClick={() => this.setState({ mode: id })} style={{ flex: 1, padding: "5px 4px", fontSize: "11px", fontWeight: "700", border: "none", borderRadius: "4px", cursor: "pointer", backgroundColor: mode === id ? "#1EE39A" : "#2B2B2B", color: mode === id ? "#191919" : "#E0E0E0" }}>{label}</button>);
    return (
      <div onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} style={{ position: "absolute", bottom: "52px", right: "14px", width: "210px", backgroundColor: "rgba(32, 32, 32, 0.94)", border: "1px solid #444444", borderRadius: "10px", padding: "10px", zIndex: 900, color: "#FFFFFF", fontFamily: "Nunito Sans, sans-serif", userSelect: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <span style={{ fontSize: "11px", fontWeight: "800", letterSpacing: "0.4px", color: "#1EE39A" }}>MOVE & TRANSFORM</span>
          <button type="button" onClick={this.toggleTweenKeyframe} style={{ backgroundColor: activeTween ? "#1EE39A" : "#3A3A3A", color: activeTween ? "#191919" : "#FFFFFF", border: "1px solid #1EE39A", borderRadius: "5px", padding: "2px 8px", fontSize: "12px", fontWeight: "800", cursor: "pointer" }}>{activeTween ? "◆ Keyed" : "◇ +Key"}</button>
        </div>
        <div style={{ display: "flex", gap: "4px", marginBottom: "8px" }}>{tabBtn("move", "Move")}{tabBtn("rotate", "Rotate")}{tabBtn("scale", "Scale")}{tabBtn("pivot", "Pivot")}</div>
        <div onMouseDown={this.handlePointerDown} onTouchStart={this.handlePointerDown} style={{ height: "110px", borderRadius: "8px", backgroundColor: dragging ? "#233830" : "#1D1D1D", border: dragging ? "1px solid #1EE39A" : "1px solid #3C3C3C", backgroundImage: "radial-gradient(#3D3D3D 1px, transparent 1px)", backgroundSize: "14px 14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "grab", touchAction: "none" }}>
          <div style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF", marginBottom: "4px" }}>{readout}</div>
          <div style={{ fontSize: "10px", color: "#9E9E9E" }}>Swipe pad to {mode}</div>
        </div>
        {mode === "scale" && (<label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", marginTop: "7px", cursor: "pointer", color: "#DDDDDD" }}><input type="checkbox" checked={uniformScale} onChange={(e) => this.setState({ uniformScale: e.target.checked })} />Lock Uniform Scale</label>)}
        {activeTween && (<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "8px", gap: "6px" }}><span style={{ fontSize: "11px", color: "#BDBDBD" }}>Easing:</span><select value={activeTween.easingType || "none"} onChange={this.setEasing} style={{ flex: 1, backgroundColor: "#2B2B2B", color: "#FFFFFF", border: "1px solid #4A4A4A", borderRadius: "4px", fontSize: "11px", padding: "3px 4px" }}><option value="none">Linear</option><option value="in">Ease In</option><option value="out">Ease Out</option><option value="in-out">Ease In-Out</option></select></div>)}
      </div>
    );
  }
}
export default AlightTransformPad;
