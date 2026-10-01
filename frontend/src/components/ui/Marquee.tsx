import { ReactNode, useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "../../hooks/usePreferences";
import "./marquee.css";

const SPEED_PX_PER_S = 28;
const RESUME_AFTER_MS = 2200;

/**
 * A slow, looping row (used for skills). Calm by design:
 * - pauses while hovered, focused, dragged, off-screen or in a hidden tab;
 * - drag or swipe to move it by hand; arrow keys move it when focused;
 * - a visible Pause/Play control;
 * - under reduced motion it never moves — items simply wrap.
 * Screen readers get the list once; the looping copy is aria-hidden.
 */
export function Marquee<T>({ items, render, label, getKey }: { items: T[]; render: (item: T) => ReactNode; label: string; getKey: (item: T) => string }) {
  const reduced = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLUListElement>(null);
  const offset = useRef(0);
  const hold = useRef({ hover: false, focus: false, drag: false, offscreen: false, until: 0 });
  const [playing, setPlaying] = useState(true);
  const [overflowing, setOverflowing] = useState(false);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const hintId = useId();

  // Only loop when the items don't already fit.
  useEffect(() => {
    const viewport = viewportRef.current;
    const first = firstRef.current;
    if (!viewport || !first) return;
    // Natural (unwrapped) width: the static layout wraps, so the list's own width can't tell us.
    const measure = () => {
      const gap = parseFloat(getComputedStyle(first).columnGap) || 0;
      const natural = Array.from(first.children).reduce((w, child) => w + (child as HTMLElement).offsetWidth + gap, 0);
      setOverflowing(natural > viewport.clientWidth + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(viewport);
    ro.observe(first);
    return () => ro.disconnect();
  }, [items]);

  const animate = !reduced && overflowing;

  useEffect(() => {
    if (!animate) {
      offset.current = 0;
      if (trackRef.current) trackRef.current.style.transform = "";
      return;
    }
    const viewport = viewportRef.current!;
    const io = new IntersectionObserver(([entry]) => (hold.current.offscreen = !entry?.isIntersecting));
    io.observe(viewport);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      const h = hold.current;
      const moving = playingRef.current && !h.hover && !h.focus && !h.drag && !h.offscreen && !document.hidden && now > h.until;
      if (moving) offset.current += SPEED_PX_PER_S * dt;
      apply();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [animate]);

  function apply() {
    const width = firstRef.current?.offsetWidth ?? 0;
    if (!width || !trackRef.current) return;
    offset.current = ((offset.current % width) + width) % width;
    trackRef.current.style.transform = `translate3d(${-offset.current}px, 0, 0)`;
  }

  function nudge(px: number) {
    offset.current += px;
    hold.current.until = performance.now() + RESUME_AFTER_MS;
    apply();
  }

  // Drag / swipe to move by hand.
  const drag = useRef<{ x: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!animate) return;
    drag.current = { x: e.clientX, id: e.pointerId };
    hold.current.drag = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    nudge(drag.current.x - e.clientX);
    drag.current.x = e.clientX;
  };
  const endDrag = () => {
    drag.current = null;
    hold.current.drag = false;
    hold.current.until = performance.now() + RESUME_AFTER_MS;
  };

  return (
    <div className={`marquee ${animate ? "is-animated" : "is-static"}`}>
      <div
        ref={viewportRef}
        className="marquee__viewport"
        role="region"
        aria-label={label}
        aria-describedby={animate ? hintId : undefined}
        tabIndex={animate ? 0 : undefined}
        onMouseEnter={() => (hold.current.hover = true)}
        onMouseLeave={() => (hold.current.hover = false)}
        onFocus={() => (hold.current.focus = true)}
        onBlur={() => (hold.current.focus = false)}
        onKeyDown={(e) => {
          if (!animate) return;
          if (e.key === "ArrowRight") nudge(80);
          else if (e.key === "ArrowLeft") nudge(-80);
          else return;
          e.preventDefault();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={trackRef} className="marquee__track">
          <ul ref={firstRef} className="marquee__list">
            {items.map((item) => (
              <li key={getKey(item)}>{render(item)}</li>
            ))}
          </ul>
          {animate && (
            <ul className="marquee__list" aria-hidden="true">
              {items.map((item) => (
                <li key={getKey(item)}>{render(item)}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {animate && (
        <div className="marquee__controls">
          <span id={hintId} className="visually-hidden">
            Scrolls slowly. Focus it and use the arrow keys, or drag, to move it yourself.
          </span>
          <button type="button" className="marquee__toggle label" aria-pressed={!playing} onClick={() => setPlaying((p) => !p)}>
            {playing ? "Pause" : "Play"}
          </button>
        </div>
      )}
    </div>
  );
}
