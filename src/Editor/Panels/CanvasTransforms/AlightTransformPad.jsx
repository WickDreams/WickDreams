import React, { Component } from "react";
class AlightTransformPad extends Component {
  constructor(props) {
    super(props);
    this.state = { mode: "move", uniformScale: true, dragging: false, scaleAxis: "both", panelDragging: false, posX: null, posY: null, dragOffsetX: 0, dragOffsetY: 0, lastX: 0, lastY: 0, lastAngle: 0, tick: 0 };
    this.padRef = React.createRef();
    this.panelRef = React.createRef();
  }
  getSelection = () => {
    const proj = this.props.project;
    if (!proj || !proj.selection) return null;
    const selObjs = proj.selection.getSelectedObjects("Canvas");
    return Array.isArray(selObjs) && selObjs.length > 0 ? proj.selection : null;
  };
  getActiveTween = () => {
    const proj = this.props.project;
    const selObjs = proj && proj.selection && proj.selection.getSelectedObjects("Canvas");
    const obj = Array.isArray(selObjs) && selObjs.length > 0 ? selObjs[0] : null;
    const frame = (obj && obj.parentFrame) || (proj && proj.activeFrame);
    if (!proj || !frame || !frame.tweens) return null;
    return frame.tweens.find(t => t.playheadPosition === proj.activeTimeline.playheadPosition) || null;
  };
  getDialAngle = (cx, cy) => {
    if (!this.padRef.current) return 0;
    const r = this.padRef.current.getBoundingClientRect();
    return Math.atan2(cy - (r.top + r.height / 2), cx - (r.left + r.width / 2)) * (180 / Math.PI);
  };
  startPanelDrag = (e) => {
    if (e.target.tagName === "BUTTON") return;
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    const rect = this.panelRef.current ? this.panelRef.current.getBoundingClientRect() : { left: 20, top: 80 };
    this.setState({ panelDragging: true, posX: rect.left, posY: rect.top, dragOffsetX: cx - rect.left, dragOffsetY: cy - rect.top });
    window.addEventListener("mousemove", this.onPanelDrag); window.addEventListener("mouseup", this.stopPanelDrag);
    window.addEventListener("touchmove", this.onPanelDrag, { passive: false }); window.addEventListener("touchend", this.stopPanelDrag);
  };
  onPanelDrag = (e) => {
    if (!this.state.panelDragging) return;
    if (e.cancelable) e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    this.setState({ posX: Math.max(4, Math.min(window.innerWidth - 344, cx - this.state.dragOffsetX)), posY: Math.max(4, Math.min(window.innerHeight - 90, cy - this.state.dragOffsetY)) });
  };
  stopPanelDrag = () => {
    this.setState({ panelDragging: false });
    window.removeEventListener("mousemove", this.onPanelDrag); window.removeEventListener("mouseup", this.stopPanelDrag);
    window.removeEventListener("touchmove", this.onPanelDrag); window.removeEventListener("touchend", this.stopPanelDrag);
  };
  startPadDrag = (e, axis = "both") => {
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    this.setState({ dragging: true, scaleAxis: axis, lastX: cx, lastY: cy, lastAngle: this.getDialAngle(cx, cy) });
    window.addEventListener("mousemove", this.handlePointerMove); window.addEventListener("mouseup", this.handlePointerUp);
    window.addEventListener("touchmove", this.handlePointerMove, { passive: false }); window.addEventListener("touchend", this.handlePointerUp);
  };
  handlePointerMove = (e) => {
    if (!this.state.dragging) return;
    if (e.cancelable) e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = cx - this.state.lastX, dy = cy - this.state.lastY;
    const sel = this.getSelection(), proj = this.props.project;
    if (!sel || !proj) return;
    const { mode, uniformScale, scaleAxis } = this.state;
    if (mode === "move") { sel.x = Math.round((sel.x + dx) * 10) / 10; sel.y = Math.round((sel.y + dy) * 10) / 10; }
    else if (mode === "rotate") {
      const curAngle = this.getDialAngle(cx, cy);
      let dAngle = curAngle - this.state.lastAngle;
      if (dAngle > 180) dAngle -= 360; if (dAngle < -180) dAngle += 360;
      sel.rotation = Math.round((sel.rotation + dAngle) * 10) / 10;
      this.setState({ lastAngle: curAngle });
    } else if (mode === "scale") {
      const curSX = Number(sel.scaleX) || 1, curSY = Number(sel.scaleY) || 1;
      if (uniformScale) {
        const delta = scaleAxis === "x" ? dx : (dx - dy);
        const f = 1 + delta * 0.007;
        sel.scaleX = Math.max(0.05, Math.round(curSX * f * 100) / 100);
        sel.scaleY = Math.max(0.05, Math.round(curSY * f * 100) / 100);
      } else if (scaleAxis === "x") { sel.scaleX = Math.max(0.05, Math.round(curSX * (1 + dx * 0.007) * 100) / 100); }
      else if (scaleAxis === "y") { sel.scaleY = Math.max(0.05, Math.round(curSY * (1 - dy * 0.007) * 100) / 100); }
      else { sel.scaleX = Math.max(0.05, Math.round(curSX * (1 + dx * 0.007) * 100) / 100); sel.scaleY = Math.max(0.05, Math.round(curSY * (1 - dy * 0.007) * 100) / 100); }
    } else if (mode === "pivot" && sel.relativePivot) {
      const rp = sel.relativePivot;
      sel.relativePivot = { x: Math.round((rp.x + dx) * 10) / 10, y: Math.round((rp.y + dy) * 10) / 10 };
    }
    this.setState({ lastX: cx, lastY: cy, tick: this.state.tick + 1 });
    if (proj.view) proj.view.render(); if (proj.guiElement) proj.guiElement.draw();
  };
  handlePointerUp = () => {
    this.setState({ dragging: false });
    window.removeEventListener("mousemove", this.handlePointerMove); window.removeEventListener("mouseup", this.handlePointerUp);
    window.removeEventListener("touchmove", this.handlePointerMove); window.removeEventListener("touchend", this.handlePointerUp);
    if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Alight Transform Pad" });
  };
  toggleTweenKeyframe = () => {
    const sel = this.getSelection(), proj = this.props.project;
    const selObjs = proj && proj.selection && proj.selection.getSelectedObjects("Canvas");
    const frame = (selObjs && selObjs[0] && selObjs[0].parentFrame) || (proj && proj.activeFrame);
    if (!sel || !proj || !frame) return;
    const existing = this.getActiveTween();
    if (existing) frame.removeTween(existing); else frame.createTween();
    if (proj.guiElement) proj.guiElement.draw();
    if (this.props.projectDidChange) this.props.projectDidChange({ actionName: existing ? "Remove Tween Keyframe" : "Add Tween Keyframe" });
    this.setState({ tick: this.state.tick + 1 });
  };
  setEasingType = (val) => {
    const tween = this.getActiveTween();
    if (tween) { tween.easingType = val; if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Change Tween Easing" }); this.setState({ tick: this.state.tick + 1 }); }
  };
  renderPadSurface = (sel) => {
    const { mode, dragging, uniformScale } = this.state;
    const s = { height: "195px", borderRadius: "4px", backgroundColor: dragging ? "#3A4842" : "#4F4F4F", border: dragging ? "2px solid #1EE39A" : "2px solid #191919", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "grab", touchAction: "none", position: "relative", overflow: "hidden" };
    if (mode === "rotate") {
      const rot = sel.rotation || 0;
      const dot = React.createElement("div", { style: { position: "absolute", top: "-6px", width: "12px", height: "12px", borderRadius: "50%", backgroundColor: "#1EE39A", border: "2px solid #191919" } });
      const line = React.createElement("div", { style: { position: "absolute", top: "4px", width: "3px", height: "62px", backgroundColor: "#1EE39A" } });
      const dial = React.createElement("div", { style: { width: "146px", height: "146px", borderRadius: "50%", border: "3px dashed #888888", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", transform: "rotate(" + rot + "deg)" } }, dot, line);
      const badge = React.createElement("div", { style: { position: "absolute", fontSize: "16px", fontWeight: "800", color: "#FFFFFF", backgroundColor: "rgba(30,30,30,0.85)", padding: "3px 9px", borderRadius: "4px" } }, Math.round(rot) + "°");
      return React.createElement("div", { ref: this.padRef, onMouseDown: (e) => this.startPadDrag(e, "both"), onTouchStart: (e) => this.startPadDrag(e, "both"), style: s }, dial, badge);
    }
    if (mode === "scale") {
      const sx = Number(sel.scaleX) || 1, sy = Number(sel.scaleY) || 1;
      const linkBtn = React.createElement("button", { type: "button", onMouseDown: (e) => e.stopPropagation(), onClick: () => this.setState({ uniformScale: !uniformScale }), style: { position: "absolute", top: "8px", right: "8px", zIndex: 5, backgroundColor: uniformScale ? "#1EE39A" : "#303030", color: uniformScale ? "#191919" : "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", padding: "3px 8px", fontSize: "11px", fontWeight: "800", cursor: "pointer" } }, uniformScale ? "🔗 Linked" : "⛓️‍💥 Unlinked");
      if (uniformScale) {
        const bw = Math.max(30, Math.min(150, Math.round(74 * sx))), bh = Math.max(30, Math.min(125, Math.round(64 * sy)));
        const box = React.createElement("div", { onMouseDown: (e) => this.startPadDrag(e, "both"), onTouchStart: (e) => this.startPadDrag(e, "both"), style: { width: bw + "px", height: bh + "px", border: "2px solid #1EE39A", backgroundColor: "rgba(30,227,154,0.16)", marginBottom: "12px", cursor: "grab" } });
        const track = React.createElement("div", { onMouseDown: (e) => this.startPadDrag(e, "x"), onTouchStart: (e) => this.startPadDrag(e, "x"), style: { width: "86%", height: "28px", backgroundColor: "#303030", border: "2px solid #191919", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "ew-resize", backgroundImage: "repeating-linear-gradient(90deg, #555 0px, #555 1px, transparent 1px, transparent 12px)" } }, React.createElement("span", { style: { fontSize: "12px", fontWeight: "800", color: "#FFFFFF", backgroundColor: "rgba(30,30,30,0.88)", padding: "1px 8px", borderRadius: "3px" } }, "◀ Scroll Scale: " + sx.toFixed(2) + "x ▶"));
        return React.createElement("div", { ref: this.padRef, style: { ...s, cursor: "default" } }, linkBtn, box, track);
      }
      const hBar = React.createElement("div", { onMouseDown: (e) => this.startPadDrag(e, "x"), onTouchStart: (e) => this.startPadDrag(e, "x"), style: { width: "82%", height: "34px", backgroundColor: "#303030", border: "2px solid #191919", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "ew-resize", marginTop: "20px", marginBottom: "10px", backgroundImage: "repeating-linear-gradient(90deg, #555 0px, #555 1px, transparent 1px, transparent 12px)" } }, React.createElement("span", { style: { fontSize: "12px", fontWeight: "800", color: "#1EE39A", backgroundColor: "rgba(30,30,30,0.9)", padding: "2px 8px", borderRadius: "3px" } }, "◀ W Scale: " + sx.toFixed(2) + "x ▶"));
      const vBar = React.createElement("div", { onMouseDown: (e) => this.startPadDrag(e, "y"), onTouchStart: (e) => this.startPadDrag(e, "y"), style: { width: "82%", height: "78px", backgroundColor: "#303030", border: "2px solid #191919", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "ns-resize", backgroundImage: "repeating-linear-gradient(0deg, #555 0px, #555 1px, transparent 1px, transparent 10px)" } }, React.createElement("span", { style: { fontSize: "12px", fontWeight: "800", color: "#1EE39A", backgroundColor: "rgba(30,30,30,0.9)", padding: "2px 8px", borderRadius: "3px" } }, "▲ H Scale: " + sy.toFixed(2) + "x ▼"));
      return React.createElement("div", { ref: this.padRef, style: { ...s, cursor: "default" } }, linkBtn, hBar, vBar);
    }
    const rp = sel.relativePivot || { x: 0, y: 0 };
    const txt = mode === "move" ? "X: " + Math.round(sel.x) + "   Y: " + Math.round(sel.y) : "Pivot X: " + Math.round(rp.x) + "   Pivot Y: " + Math.round(rp.y);
    return React.createElement("div", { ref: this.padRef, onMouseDown: (e) => this.startPadDrag(e, "both"), onTouchStart: (e) => this.startPadDrag(e, "both"), style: s }, React.createElement("div", { style: { fontSize: "16px", fontWeight: "800", color: "#FFFFFF", marginBottom: "5px" } }, txt), React.createElement("div", { style: { fontSize: "12px", color: "#BDBDBD" } }, "Drag pad to " + mode));
  };
  render() {
    if (!(typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateAlightPads") === "true")) return null;
    const sel = this.getSelection();
    if (!sel) return null;
    const activeTween = this.getActiveTween(), { mode, posX, posY } = this.state;
    const curEase = (activeTween && activeTween.easingType) || "none";
    const tabBtn = (id, label) => React.createElement("button", { type: "button", onClick: () => this.setState({ mode: id }), style: { flex: 1, padding: "7px 6px", fontSize: "13px", fontWeight: "700", border: "1px solid #191919", borderRadius: "4px", cursor: "pointer", backgroundColor: mode === id ? "#1EE39A" : "#4A4A4A", color: mode === id ? "#191919" : "#FFFFFF" } }, label);
    const easeBtn = (val, label) => React.createElement("button", { type: "button", onClick: () => this.setEasingType(val), style: { flex: 1, padding: "6px 4px", fontSize: "11px", fontWeight: "800", border: "1px solid #191919", borderRadius: "4px", cursor: "pointer", backgroundColor: curEase === val ? "#1EE39A" : "#4A4A4A", color: curEase === val ? "#191919" : "#FFFFFF" } }, label);
    const posStyle = posX !== null && posY !== null ? { position: "fixed", left: posX + "px", top: posY + "px" } : { position: "absolute", bottom: "54px", right: "14px" };
    const hdr = React.createElement("div", { onMouseDown: this.startPanelDrag, onTouchStart: this.startPanelDrag, title: "Drag to move panel", style: { backgroundColor: "#3B3B3B", borderBottom: "3px solid #191919", padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "move", touchAction: "none" } }, React.createElement("span", { style: { fontSize: "14px", fontWeight: "700", color: "#FFFFFF" } }, "⠿ Transform Pad"), React.createElement("button", { type: "button", onClick: this.toggleTweenKeyframe, style: { backgroundColor: activeTween ? "#1EE39A" : "#4F4F4F", color: activeTween ? "#191919" : "#FFFFFF", border: "1px solid #191919", borderRadius: "4px", padding: "4px 10px", fontSize: "12px", fontWeight: "700", cursor: "pointer" } }, activeTween ? "◆ Keyed" : "◇ + Tween"));
    const tabs = React.createElement("div", { style: { display: "flex", gap: "6px", marginBottom: "10px" } }, tabBtn("move", "Move"), tabBtn("rotate", "Rotate"), tabBtn("scale", "Scale"), tabBtn("pivot", "Pivot"));
    const twRow = activeTween ? React.createElement("div", { style: { display: "flex", gap: "5px", marginTop: "10px", paddingTop: "9px", borderTop: "2px solid #191919" } }, easeBtn("in-out", "In n Out"), easeBtn("in", "Ease In"), easeBtn("out", "Ease Out"), easeBtn("none", "None")) : null;
    const body = React.createElement("div", { style: { padding: "12px" } }, tabs, this.renderPadSurface(sel), twRow);
    return React.createElement("div", { ref: this.panelRef, onMouseDown: (e) => e.stopPropagation(), onTouchStart: (e) => e.stopPropagation(), style: { ...posStyle, width: "336px", backgroundColor: "#303030", border: "3px solid #191919", borderRadius: "6px", zIndex: 900, color: "#FFFFFF", fontFamily: "Nunito Sans, sans-serif", userSelect: "none", overflow: "hidden" } }, hdr, body);
  }
}
export default AlightTransformPad;
