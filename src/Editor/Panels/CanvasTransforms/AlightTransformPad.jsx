import React, { Component } from "react";
class AlightTransformPad extends Component {
  constructor(props) {
    super(props);
    this.state = { mode: "move", dragging: false, panelDragging: false, posX: null, posY: null, dragOffsetX: 0, dragOffsetY: 0, lastX: 0, lastY: 0, rawPivotX: 0, rawPivotY: 0, snapLabel: "", tick: 0 };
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
  startPadDrag = (e) => {
    e.preventDefault(); e.stopPropagation();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    const sel = this.getSelection();
    const rp = (sel && sel.relativePivot) || { x: 0, y: 0 };
    this.setState({ dragging: true, lastX: cx, lastY: cy, rawPivotX: rp.x || 0, rawPivotY: rp.y || 0, snapLabel: "" });
    window.addEventListener("mousemove", this.handlePointerMove); window.addEventListener("mouseup", this.handlePointerUp);
    window.addEventListener("touchmove", this.handlePointerMove, { passive: false }); window.addEventListener("touchend", this.handlePointerUp);
  };
  snapPivot = (rx, ry, sel) => {
    const hw = Math.round(((sel.width || 0) / 2) * 10) / 10;
    const hh = Math.round(((sel.height || 0) / 2) * 10) / 10;
    const thresh = 8;
    const snapAxis = (val, targets) => {
      for (let i = 0; i < targets.length; i++) {
        if (Math.abs(val - targets[i].v) <= thresh) return targets[i];
      }
      return { v: Math.round(val * 10) / 10, name: "" };
    };
    const sx = snapAxis(rx, [{ v: 0, name: "Center X" }, { v: -hw, name: "Left" }, { v: hw, name: "Right" }]);
    const sy = snapAxis(ry, [{ v: 0, name: "Center Y" }, { v: -hh, name: "Top" }, { v: hh, name: "Bottom" }]);
    const label = sx.v === 0 && sy.v === 0 ? "Center" : [sx.name, sy.name].filter(Boolean).join(" • ");
    return { x: sx.v, y: sy.v, label };
  };
  handlePointerMove = (e) => {
    if (!this.state.dragging) return;
    if (e.cancelable) e.preventDefault();
    const cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = cx - this.state.lastX, dy = cy - this.state.lastY;
    const sel = this.getSelection(), proj = this.props.project;
    if (!sel || !proj) return;
    if (this.state.mode === "move") {
      sel.x = Math.round((sel.x + dx) * 10) / 10;
      sel.y = Math.round((sel.y + dy) * 10) / 10;
    } else if (this.state.mode === "pivot" && sel.relativePivot) {
      const nextRawX = this.state.rawPivotX + dx, nextRawY = this.state.rawPivotY + dy;
      const snapped = this.snapPivot(nextRawX, nextRawY, sel);
      sel.relativePivot = { x: snapped.x, y: snapped.y };
      this.setState({ rawPivotX: nextRawX, rawPivotY: nextRawY, snapLabel: snapped.label });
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
  render() {
    if (!(typeof window !== "undefined" && window.localStorage && localStorage.getItem("wickAnimateAlightPads") === "true")) return null;
    const sel = this.getSelection();
    if (!sel) return null;
    const activeTween = this.getActiveTween(), { mode, dragging, snapLabel, posX, posY } = this.state;
    const curEase = (activeTween && activeTween.easingType) || "none";
    const tabBtn = (id, label) => React.createElement("button", { type: "button", onClick: () => this.setState({ mode: id, snapLabel: "" }), style: { flex: 1, padding: "8px 6px", fontSize: "13px", fontWeight: "700", border: "1px solid #191919", borderRadius: "4px", cursor: "pointer", backgroundColor: mode === id ? "#1EE39A" : "#4A4A4A", color: mode === id ? "#191919" : "#FFFFFF" } }, label);
    const easeBtn = (val, label) => React.createElement("button", { type: "button", onClick: () => this.setEasingType(val), style: { flex: 1, padding: "6px 4px", fontSize: "11px", fontWeight: "800", border: "1px solid #191919", borderRadius: "4px", cursor: "pointer", backgroundColor: curEase === val ? "#1EE39A" : "#4A4A4A", color: curEase === val ? "#191919" : "#FFFFFF" } }, label);
    const posStyle = posX !== null && posY !== null ? { position: "fixed", left: posX + "px", top: posY + "px" } : { position: "absolute", bottom: "54px", right: "14px" };
    const rp = sel.relativePivot || { x: 0, y: 0 };
    const txt = mode === "move" ? "X: " + Math.round(sel.x) + "   Y: " + Math.round(sel.y) : "Pivot X: " + Math.round(rp.x) + "   Pivot Y: " + Math.round(rp.y);
    const sub = mode === "pivot" && snapLabel ? "Snapped: " + snapLabel : "Drag pad to " + mode;
    const padStyle = { height: "195px", borderRadius: "4px", backgroundColor: dragging ? "#3A4842" : "#4F4F4F", border: (dragging || (mode === "pivot" && snapLabel)) ? "2px solid #1EE39A" : "2px solid #191919", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "grab", touchAction: "none" };
    const pad = React.createElement("div", { ref: this.padRef, onMouseDown: this.startPadDrag, onTouchStart: this.startPadDrag, style: padStyle }, React.createElement("div", { style: { fontSize: "16px", fontWeight: "800", color: "#FFFFFF", marginBottom: "5px" } }, txt), React.createElement("div", { style: { fontSize: "12px", fontWeight: snapLabel ? "700" : "400", color: snapLabel ? "#1EE39A" : "#BDBDBD" } }, sub));
    const hdr = React.createElement("div", { onMouseDown: this.startPanelDrag, onTouchStart: this.startPanelDrag, title: "Drag to move panel", style: { backgroundColor: "#3B3B3B", borderBottom: "3px solid #191919", padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "move", touchAction: "none" } }, React.createElement("span", { style: { fontSize: "14px", fontWeight: "700", color: "#FFFFFF" } }, "⠿ Transform Pad"), React.createElement("button", { type: "button", onClick: this.toggleTweenKeyframe, style: { backgroundColor: activeTween ? "#1EE39A" : "#4F4F4F", color: activeTween ? "#191919" : "#FFFFFF", border: "1px solid #191919", borderRadius: "4px", padding: "4px 10px", fontSize: "12px", fontWeight: "700", cursor: "pointer" } }, activeTween ? "◆ Keyed" : "◇ + Tween"));
    const tabs = React.createElement("div", { style: { display: "flex", gap: "6px", marginBottom: "10px" } }, tabBtn("move", "Move"), tabBtn("pivot", "Pivot"));
    const twRow = activeTween ? React.createElement("div", { style: { display: "flex", gap: "5px", marginTop: "10px", paddingTop: "9px", borderTop: "2px solid #191919" } }, easeBtn("in-out", "In n Out"), easeBtn("in", "Ease In"), easeBtn("out", "Ease Out"), easeBtn("none", "None")) : null;
    const body = React.createElement("div", { style: { padding: "12px" } }, tabs, pad, twRow);
    return React.createElement("div", { ref: this.panelRef, onMouseDown: (e) => e.stopPropagation(), onTouchStart: (e) => e.stopPropagation(), style: { ...posStyle, width: "336px", backgroundColor: "#303030", border: "3px solid #191919", borderRadius: "6px", zIndex: 900, color: "#FFFFFF", fontFamily: "Nunito Sans, sans-serif", userSelect: "none", overflow: "hidden" } }, hdr, body);
  }
}
export default AlightTransformPad;
