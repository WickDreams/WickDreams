import React, { Component } from "react";
class AlightTransformPad extends Component {
  constructor(props) {
    super(props);
    this.state = { mode: "move", uniformScale: true, dragging: false, panelDragging: false, posX: null, posY: null, dragOffsetX: 0, dragOffsetY: 0, lastX: 0, lastY: 0, lastAngle: 0, tick: 0 };
    this.padRef = React.createRef();
    this.panelRef = React.createRef();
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
  getDialAngle = (cx, cy) => {
    if (!this.padRef.current) return 0;
    const r = this.padRef.current.getBoundingClientRect();
    return Math.atan2(cy - (r.top + r.height / 2), cx - (r.left + r.width / 2)) * (180 / Math.PI);
  };
  startPanelDrag = (e) => {
    if (e.target.tagName === "BUTTON") return;
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    const rect = this.panelRef.current ? this.panelRef.current.getBoundingClientRect() : { left: 20, top: 80 };
    this.setState({ panelDragging: true, posX: rect.left, posY: rect.top, dragOffsetX: cx - rect.left, dragOffsetY: cy - rect.top });
    window.addEventListener("mousemove", this.onPanelDrag);
    window.addEventListener("mouseup", this.stopPanelDrag);
    window.addEventListener("touchmove", this.onPanelDrag, { passive: false });
    window.addEventListener("touchend", this.stopPanelDrag);
  };
  onPanelDrag = (e) => {
    if (!this.state.panelDragging) return;
    if (e.cancelable) e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    const nextX = Math.max(4, Math.min(window.innerWidth - 280, cx - this.state.dragOffsetX));
    const nextY = Math.max(4, Math.min(window.innerHeight - 80, cy - this.state.dragOffsetY));
    this.setState({ posX: nextX, posY: nextY });
  };
  stopPanelDrag = () => {
    this.setState({ panelDragging: false });
    window.removeEventListener("mousemove", this.onPanelDrag);
    window.removeEventListener("mouseup", this.stopPanelDrag);
    window.removeEventListener("touchmove", this.onPanelDrag);
    window.removeEventListener("touchend", this.stopPanelDrag);
  };
  handlePointerDown = (e) => {
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    this.setState({ dragging: true, lastX: cx, lastY: cy, lastAngle: this.getDialAngle(cx, cy) });
    window.addEventListener("mousemove", this.handlePointerMove);
    window.addEventListener("mouseup", this.handlePointerUp);
    window.addEventListener("touchmove", this.handlePointerMove, { passive: false });
    window.addEventListener("touchend", this.handlePointerUp);
  };
    return (
      <div ref={this.panelRef} onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} style={{ ...posStyle, width: "272px", backgroundColor: "#303030", border: "3px solid #191919", borderRadius: "6px", zIndex: 900, color: "#FFFFFF", fontFamily: "Nunito Sans, sans-serif", userSelect: "none", overflow: "hidden" }}>
        <div onMouseDown={this.startPanelDrag} onTouchStart={this.startPanelDrag} title="Drag to move panel" style={{ backgroundColor: "#3B3B3B", borderBottom: "3px solid #191919", padding: "7px 10px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "move", touchAction: "none" }}>
          <span style={{ fontSize: "13px", fontWeight: "700", color: "#FFFFFF" }}>⠿ Transform Pad</span>
          <button type="button" onClick={this.toggleTweenKeyframe} style={{ backgroundColor: activeTween ? "#1EE39A" : "#4F4F4F", color: activeTween ? "#191919" : "#FFFFFF", border: "1px solid #191919", borderRadius: "4px", padding: "3px 9px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>{activeTween ? "◆ Keyed" : "◇ + Tween"}</button>
        </div>
        <div style={{ padding: "10px" }}>
          <div style={{ display: "flex", gap: "5px", marginBottom: "9px" }}>{tabBtn("move", "Move")}{tabBtn("rotate", "Rotate")}{tabBtn("scale", "Scale")}{tabBtn("pivot", "Pivot")}</div>
          {this.renderPadSurface(obj)}
          {mode === "scale" && (<label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", marginTop: "8px", cursor: "pointer", color: "#FFFFFF" }}><input type="checkbox" checked={uniformScale} onChange={(e) => this.setState({ uniformScale: e.target.checked })} />Uniform Scale</label>)}
          {activeTween && (<div style={{ marginTop: "10px", paddingTop: "8px", borderTop: "2px solid #191919", display: "flex", flexDirection: "column", gap: "7px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}><span style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF" }}>Easing Type</span><select value={activeTween.easingType || "none"} onChange={this.setEasing} style={{ width: "135px", backgroundColor: "#4F4F4F", color: "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", fontSize: "12px", padding: "3px 6px" }}>{easingOptions.map(opt => (<option key={opt} value={opt}>{opt}</option>))}</select></div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}><span style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF" }}>Full Rotations</span><input type="number" value={activeTween.fullRotations || 0} onChange={this.setFullRotations} style={{ width: "65px", backgroundColor: "#4F4F4F", color: "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", fontSize: "12px", padding: "3px 6px" }} /></div>
          </div>)}
        </div>
      </div>
    );
  }
}
export default AlightTransformPad;
