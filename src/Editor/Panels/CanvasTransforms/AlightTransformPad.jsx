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
    this.setState({ posX: Math.max(4, Math.min(window.innerWidth - 280, cx - this.state.dragOffsetX)), posY: Math.max(4, Math.min(window.innerHeight - 80, cy - this.state.dragOffsetY)) });
  };
  stopPanelDrag = () => {
    this.setState({ panelDragging: false });
    window.removeEventListener("mousemove", this.onPanelDrag); window.removeEventListener("mouseup", this.stopPanelDrag);
    window.removeEventListener("touchmove", this.onPanelDrag); window.removeEventListener("touchend", this.stopPanelDrag);
  };
  handlePointerDown = (e) => {
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    this.setState({ dragging: true, lastX: cx, lastY: cy, lastAngle: this.getDialAngle(cx, cy) });
    window.addEventListener("mousemove", this.handlePointerMove); window.addEventListener("mouseup", this.handlePointerUp);
    window.addEventListener("touchmove", this.handlePointerMove, { passive: false }); window.addEventListener("touchend", this.handlePointerUp);
  };
  handlePointerMove = (e) => {
    if (!this.state.dragging) return;
    if (e.cancelable) e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = cx - this.state.lastX, dy = cy - this.state.lastY;
    const obj = this.getSelectedObject(), proj = this.props.project;
    if (!obj || !proj) return;
    const { mode, uniformScale } = this.state;
    if (mode === "move") { obj.x = Math.round((obj.x + dx) * 10) / 10; obj.y = Math.round((obj.y + dy) * 10) / 10; }
    else if (mode === "rotate") {
      const curAngle = this.getDialAngle(cx, cy);
      let dAngle = curAngle - this.state.lastAngle;
      if (dAngle > 180) dAngle -= 360; if (dAngle < -180) dAngle += 360;
      obj.rotation = Math.round((obj.rotation + dAngle) * 10) / 10;
      this.setState({ lastAngle: curAngle });
    } else if (mode === "scale") {
      if (uniformScale) { const f = 1 + (dx - dy) * 0.007; (obj.transformation || obj).scaleX = Math.max(0.05, Math.round(((obj.transformation || obj).scaleX || 1) * f * 100) / 100); (obj.transformation || obj).scaleY = Math.max(0.05, Math.round(((obj.transformation || obj).scaleY || 1) * f * 100) / 100); }
      else { (obj.transformation || obj).scaleX = Math.max(0.05, Math.round(((obj.transformation || obj).scaleX || 1) * (1 + dx * 0.007) * 100) / 100); (obj.transformation || obj).scaleY = Math.max(0.05, Math.round(((obj.transformation || obj).scaleY || 1) * (1 - dy * 0.007) * 100) / 100); }
    } else if (mode === "pivot" && proj.selection && proj.selection.relativePivot) {
      const rp = proj.selection.relativePivot;
      proj.selection.relativePivot = { x: Math.round((rp.x + dx) * 10) / 10, y: Math.round((rp.y + dy) * 10) / 10 };
    }
    this.setState({ lastX: cx, lastY: cy, tick: this.state.tick + 1 });
    if (proj.tryToAutoCreateTween) proj.tryToAutoCreateTween();
    if (proj.view) proj.view.render(); if (proj.guiElement) proj.guiElement.draw();
  };
  handlePointerUp = () => {
    this.setState({ dragging: false });
    window.removeEventListener("mousemove", this.handlePointerMove); window.removeEventListener("mouseup", this.handlePointerUp);
    window.removeEventListener("touchmove", this.handlePointerMove); window.removeEventListener("touchend", this.handlePointerUp);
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
    if (tween) { tween.easingType = e.target.value; if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Change Tween Easing" }); this.setState({ tick: this.state.tick + 1 }); }
  };
  setFullRotations = (e) => {
    const tween = this.getActiveTween(this.getSelectedObject());
    const val = parseInt(e.target.value, 10);
    if (tween && !isNaN(val)) { tween.fullRotations = val; if (this.props.projectDidChange) this.props.projectDidChange({ actionName: "Change Tween Rotations" }); this.setState({ tick: this.state.tick + 1 }); }
  };
  renderPadSurface = (obj) => {
    const { mode, dragging } = this.state;
    const s = { height: "152px", borderRadius: "4px", backgroundColor: dragging ? "#3A4842" : "#4F4F4F", border: dragging ? "2px solid #1EE39A" : "2px solid #191919", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "grab", touchAction: "none", position: "relative", overflow: "hidden" };
    if (mode === "rotate") {
      const rot = obj.rotation || 0;
      const dot = React.createElement("div", { style: { position: "absolute", top: "-5px", width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "#1EE39A", border: "2px solid #191919" } });
      const line = React.createElement("div", { style: { position: "absolute", top: "4px", width: "2px", height: "48px", backgroundColor: "#1EE39A" } });
      const dial = React.createElement("div", { style: { width: "114px", height: "114px", borderRadius: "50%", border: "3px dashed #888888", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", transform: "rotate(" + rot + "deg)" } }, dot, line);
      const badge = React.createElement("div", { style: { position: "absolute", fontSize: "14px", fontWeight: "800", color: "#FFFFFF", backgroundColor: "rgba(30,30,30,0.82)", padding: "2px 7px", borderRadius: "4px" } }, Math.round(rot) + "°");
      return React.createElement("div", { ref: this.padRef, onMouseDown: this.handlePointerDown, onTouchStart: this.handlePointerDown, style: s }, dial, badge);
    }
    if (mode === "scale") {
      const bw = Math.max(26, Math.min(130, Math.round(62 * (obj.scaleX || 1)))), bh = Math.max(26, Math.min(112, Math.round(54 * (obj.scaleY || 1))));
      const c = (t, l, r, b) => React.createElement("div", { style: { position: "absolute", top: t, left: l, right: r, bottom: b, width: "6px", height: "6px", backgroundColor: "#1EE39A" } });
      const box = React.createElement("div", { style: { width: bw + "px", height: bh + "px", border: "2px solid #1EE39A", backgroundColor: "rgba(30,227,154,0.16)", position: "relative" } }, c("-4px","-4px",null,null), c("-4px",null,"-4px",null), c(null,"-4px",null,"-4px"), c(null,null,"-4px","-4px"));
      const lbl = React.createElement("div", { style: { position: "absolute", bottom: "6px", fontSize: "12px", fontWeight: "700", color: "#FFFFFF", backgroundColor: "rgba(30,30,30,0.8)", padding: "1px 6px", borderRadius: "3px" } }, (Number(obj.scaleX ?? (obj.transformation && obj.transformation.scaleX) ?? 1)).toFixed(2) + " × " + (Number(obj.scaleY ?? (obj.transformation && obj.transformation.scaleY) ?? 1)).toFixed(2));
      return React.createElement("div", { ref: this.padRef, onMouseDown: this.handlePointerDown, onTouchStart: this.handlePointerDown, style: s }, box, lbl);
    }
    const rp = (this.props.project && this.props.project.selection && this.props.project.selection.relativePivot) || { x: 0, y: 0 };
    const txt = mode === "move" ? "X: " + Math.round(obj.x) + "   Y: " + Math.round(obj.y) : "Pivot X: " + Math.round(rp.x) + "   Pivot Y: " + Math.round(rp.y);
    return React.createElement("div", { ref: this.padRef, onMouseDown: this.handlePointerDown, onTouchStart: this.handlePointerDown, style: s }, React.createElement("div", { style: { fontSize: "14px", fontWeight: "700", color: "#FFFFFF", marginBottom: "4px" } }, txt), React.createElement("div", { style: { fontSize: "11px", color: "#BDBDBD" } }, "Drag pad to " + mode));
  };
  render() {
    if (!(typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateAlightPads") === "true")) return null;
    const obj = this.getSelectedObject();
    if (!obj) return null;
    const activeTween = this.getActiveTween(obj), { mode, uniformScale, posX, posY } = this.state;
    const easingOptions = (window.Wick && window.Wick.Tween && window.Wick.Tween.VALID_EASING_TYPES) || ["none", "in", "out", "in-out"];
    const tabBtn = (id, label) => React.createElement("button", { type: "button", onClick: () => this.setState({ mode: id }), style: { flex: 1, padding: "6px 4px", fontSize: "12px", fontWeight: "700", border: "1px solid #191919", borderRadius: "4px", cursor: "pointer", backgroundColor: mode === id ? "#1EE39A" : "#4A4A4A", color: mode === id ? "#191919" : "#FFFFFF" } }, label);
    const posStyle = posX !== null && posY !== null ? { position: "fixed", left: posX + "px", top: posY + "px" } : { position: "absolute", bottom: "54px", right: "14px" };
    const hdr = React.createElement("div", { onMouseDown: this.startPanelDrag, onTouchStart: this.startPanelDrag, title: "Drag to move panel", style: { backgroundColor: "#3B3B3B", borderBottom: "3px solid #191919", padding: "7px 10px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "move", touchAction: "none" } }, React.createElement("span", { style: { fontSize: "13px", fontWeight: "700", color: "#FFFFFF" } }, "⠿ Transform Pad"), React.createElement("button", { type: "button", onClick: this.toggleTweenKeyframe, style: { backgroundColor: activeTween ? "#1EE39A" : "#4F4F4F", color: activeTween ? "#191919" : "#FFFFFF", border: "1px solid #191919", borderRadius: "4px", padding: "3px 9px", fontSize: "12px", fontWeight: "700", cursor: "pointer" } }, activeTween ? "◆ Keyed" : "◇ + Tween"));
    const tabs = React.createElement("div", { style: { display: "flex", gap: "5px", marginBottom: "9px" } }, tabBtn("move", "Move"), tabBtn("rotate", "Rotate"), tabBtn("scale", "Scale"), tabBtn("pivot", "Pivot"));
    const uni = mode === "scale" ? React.createElement("label", { style: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", marginTop: "8px", cursor: "pointer", color: "#FFFFFF" } }, React.createElement("input", { type: "checkbox", checked: uniformScale, onChange: (e) => this.setState({ uniformScale: e.target.checked }) }), "Uniform Scale") : null;
    const tw = activeTween ? React.createElement("div", { style: { marginTop: "10px", paddingTop: "8px", borderTop: "2px solid #191919", display: "flex", flexDirection: "column", gap: "7px" } }, React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" } }, React.createElement("span", { style: { fontSize: "12px", fontWeight: "700", color: "#FFFFFF" } }, "Easing Type"), React.createElement("select", { value: activeTween.easingType || "none", onChange: this.setEasing, style: { width: "135px", backgroundColor: "#4F4F4F", color: "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", fontSize: "12px", padding: "3px 6px" } }, easingOptions.map(opt => React.createElement("option", { key: opt, value: opt }, opt)))), React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" } }, React.createElement("span", { style: { fontSize: "12px", fontWeight: "700", color: "#FFFFFF" } }, "Full Rotations"), React.createElement("input", { type: "number", value: activeTween.fullRotations || 0, onChange: this.setFullRotations, style: { width: "65px", backgroundColor: "#4F4F4F", color: "#FFFFFF", border: "2px solid #191919", borderRadius: "4px", fontSize: "12px", padding: "3px 6px" } }))) : null;
    const body = React.createElement("div", { style: { padding: "10px" } }, tabs, this.renderPadSurface(obj), uni, tw);
    return React.createElement("div", { ref: this.panelRef, onMouseDown: (e) => e.stopPropagation(), onTouchStart: (e) => e.stopPropagation(), style: { ...posStyle, width: "272px", backgroundColor: "#303030", border: "3px solid #191919", borderRadius: "6px", zIndex: 900, color: "#FFFFFF", fontFamily: "Nunito Sans, sans-serif", userSelect: "none", overflow: "hidden" } }, hdr, body);
  }
}
export default AlightTransformPad;
