import { useEffect, useRef, useState } from "react";
import "./cursor.css";

const INTERACTIVE = "a, button, [role='button'], summary, label, select, [data-cursor]";
const TEXT_ENTRY = "input:not([type='checkbox']):not([type='radio']):not([type='range']), textarea, [contenteditable='true']";

function enabledFor(): boolean {
  if (typeof window.matchMedia !== "function") return false;
  return (
    window.matchMedia("(pointer: fine)").matches &&
    window.matchMedia("(hover: hover)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !window.matchMedia("(forced-colors: active)").matches
  );
}

/**
 * The CareerOS cursor: an exact dot plus an orbit ring that trails with
 * inertia, swells over anything interactive and can carry a short label
 * (`data-cursor-label="Open"`). Positions are written straight to the
 * DOM in a rAF loop — no React renders per pointer move.
 *
 * Safeguards (DESIGN.md §3): only for a fine, hovering pointer; never
 * under reduced motion or forced colours (high-contrast modes keep the
 * system cursor); and the native I-beam comes back over text fields,
 * where precise caret placement matters more than style.
 */
export function CursorLayer() {
  const [enabled, setEnabled] = useState(false);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const queries = ["(pointer: fine)", "(hover: hover)", "(prefers-reduced-motion: reduce)", "(forced-colors: active)"].map((q) =>
      typeof window.matchMedia === "function" ? window.matchMedia(q) : null
    );
    const update = () => setEnabled(enabledFor());
    update();
    queries.forEach((q) => q?.addEventListener("change", update));
    return () => queries.forEach((q) => q?.removeEventListener("change", update));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add("has-custom-cursor");

    const target = { x: -100, y: -100 };
    const trail = { x: -100, y: -100 };
    let visible = false;
    let frame = 0;

    const setState = (el: Element | null) => {
      const interactive = el?.closest(INTERACTIVE);
      const text = el?.closest(TEXT_ENTRY);
      const cursorLabel = interactive?.getAttribute("data-cursor-label") ?? "";
      root.dataset.cursor = text ? "text" : cursorLabel ? "label" : interactive ? "hover" : "idle";
      if (label.current) label.current.textContent = cursorLabel;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) {
        visible = true;
        trail.x = target.x;
        trail.y = target.y;
        root.dataset.cursorVisible = "true";
      }
    };
    const onOver = (e: PointerEvent) => setState(e.target as Element);
    const onLeave = () => {
      visible = false;
      root.dataset.cursorVisible = "false";
    };
    const onDown = () => root.classList.add("cursor-pressed");
    const onUp = () => root.classList.remove("cursor-pressed");

    const loop = () => {
      trail.x += (target.x - trail.x) * 0.18;
      trail.y += (target.y - trail.y) * 0.18;
      if (dot.current) dot.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${trail.x}px, ${trail.y}px, 0)`;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      root.classList.remove("has-custom-cursor", "cursor-pressed");
      delete root.dataset.cursor;
      delete root.dataset.cursorVisible;
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div className="cursor" aria-hidden="true">
      <div ref={ring} className="cursor__ring">
        <span ref={label} className="cursor__label" />
      </div>
      <div ref={dot} className="cursor__dot" />
    </div>
  );
}
