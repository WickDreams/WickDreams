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
    const frame = (obj && obj.parentFrame) || (proj && proj.activeFrame);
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
    if (mode === "move") { obj.x = Math.round((obj.x + dx) * 10) / 10; obj.y = Math.round((obj.y + dy) * 10) / 10; }
    else if (mode === "rotate") { obj.rotation = Math.round((obj.rotation + dx * 0.8) * 10) / 10; }
    else if (mode === "scale") {
      if (uniformScale) { const f = 1 + (dx - dy) * 0.006; obj.scaleX = Math.max(0.05, Math.round(obj.scaleX * f * 100) / 100); obj.scaleY = Math.max(0.05, Math.round(obj.scaleY * f * 100) / 100); }
      else { obj.scaleX = Math.max(0.05, Math.round(obj.scaleX * (1 + dx * 0.006) * 100) / 100); obj.scaleY = Math.max(0.05, Math.round(obj.scaleY * (1 - dy * 0.006) * 100) / 100); }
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
    const frame = (obj && obj.parentFrame) || (proj && proj.activeFrame);
    if (!proj || !frame) return;
    const existing = this.getActiveTween(obj);
    if (existing) frame.removeTween(existing); else frame.createTween();
    if (proj.guiElement) proj.guiElement.draw();
    if (this.props.projectDidChange) this.props.projectDidChange({ actionName: existing ? "Remove Tween Keyframe" : "Add Tween Keyframe" });
    this.setState({ tick: this.state.tick + 1 });
  };
  setEasing = (e) => {
    const tween = this.getActiveTween(this.getSelectedObject());
    if (tween) { tween.easingType = e.target.value; if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Change Tween Easing" }); this.setState({ tick: this.state.tick + 1 }); }
  };
  setFullRotations = (e) => {
    const tween = this.getActiveTween(this.getSelectedObject());
    const val = parseInt(e.target.value, 10);
    if (tween && !isNaN(val)) { tween.fullRotations = val; if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Change Tween Rotations" }); this.setState({ tick: this.state.tick + 1 }); }
  };
  render() {
    if (!(typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateAlightPads") === "true")) return null;
    const obj = this.getSelectedObject(), activeTween = this.getActiveTween(obj);
    if (!obj && !activeTween) return null;
    const { mode, uniformScale, dragging } = this.state;
    const easingOptions = (window.Wick && window.Wick.Tween && window.Wick.Tween.VALID_EASING_TYPES) || ["none", "in", "out", "in-out"];
    const readout = !obj ? "Tween Keyframe Selected" : mode === "move" ? "X: " + Math.round(obj.x) + "   Y: " + Math.round(obj.y) : mode === "rotate" ? "Angle: " + Math.round(obj.rotation) + "°" : mode === "scale" ? "Scale: " + obj.scaleX.toFixed(2) + " × " + obj.scaleY.toFixed(2) : "Pivot: " + Math.round(obj.pivotX || 0) + ", " + Math.round(obj.pivotY || 0);
    const tabBtn = (id, label) => (<button type="button" onClick={() => this.setState({ mode: id })} style={{ flex: 1, padding: "6px 4px", fontSize: "12px", fontWeight: "700", border: "1px solid #191919", borderRadius: "4px", cursor: "pointer", backgroundColor: mode === id ? "#1EE39A" : "#4A4A4A", color: mode === id ? "#191919" : "#FFFFFF" }}>{label}</button>);
    return (
      <div onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} style={{ position: "absolute", bottom: "54px", right: "14px", width: "272px", backgroundColor: "#303030", border: "3px solid #191919", borderRadius: "6px", zIndex: 900, color: "#FFFFFF", fontFamily: "Nunito Sans, sans-serif", userSelect: "none", overflow: "hidden" }}>
        <div style={{ backgroundColor: "#3B3B3B", borderBottom: "3px solid #191919", padding: "7px 10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "13px", fontWeight: "700", color: "#FFFFFF" }}>Transform Pad</span>
          <button type="button" onClick={this.toggleTweenKeyframe} style={{ backgroundColor: activeTween ? "#1EE39A" : "#4F4F4F", color: activeTween ? "#191919" : "#FFFFFF", border: "1px solid #191919", borderRadius: "4px", padding: "3px 9px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>{activeTween ? "◆ Keyed" : "◇ + Tween"}</button>
        </div>
        <div style={{ padding: "10px" }}>
          {obj && (<>
            <div style={{ display: "flex", gap: "5px", marginBottom: "9px" }}>{tabBtn("move", "Move")}{tabBtn("rotate", "Rotate")}{tabBtn("scale", "Scale")}{tabBtn("pivot", "Pivot")}</div>
            <div onMouseDown={this.handlePointerDown} onTouchStart={this.handlePointerDown} style={{ height: "145px", borderRadius: "4px", backgroundColor: dragging ? "#3D4F47" : "#4F4F4F", border: dragging ? "2px solid #1EE39A" : "2px solid #191919", backgroundImage: "radial-gradient(#303030 1.2px, transparent 1.2px)", backgroundSize: "16px 16px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "grab", touchAction: "none" }}>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#FFFFFF", marginBottom: "4px" }}>{readout}</div>
              <div style={{ fontSize: "11px", color: "#BDBDBD" }}>Drag pad to {mode}</div>
            </div>
            {mode === "scale" && (<label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", marginTop: "8px", cursor: "pointer", color: "#FFFFFF" }}><input type="checkbox" checked={uniformScale} onChange={(e) => this.setState({ uniformScale: e.target.checked })} />Uniform Scale</label>)}
          </>)}
          {activeTween && (<div style={{ marginTop: obj ? "10px" : "0", paddingTop: obj ? "8px" : "0", borderTop: obj ? "2px solid #191919" : "none", display: "flex", flexDirection: "column", gap: "7px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}><span style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF" }}>Easing Type</span><select value={activeTween.easingType || "none"} onChange={this.setEasing} style={{ width: "135px", backgroundColor: "#4F4F4F", color: "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", fontSize: "12px", padding: "3px 6px" }}>{easingOptions.map(opt => (<option key={opt} value={opt}>{opt}</option>))}</select></div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}><span style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF" }}>Full Rotations</span><input type="number" value={activeTween.fullRotations || 0} onChange={this.setFullRotations} style={{ width: "65px", backgroundColor: "#4F4F4F", color: "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", fontSize: "12px", padding: "3px 6px" }} /></div>
          </div>)}
        </div>
      </div>
    );
  }
}
export default AlightTransformPad;
