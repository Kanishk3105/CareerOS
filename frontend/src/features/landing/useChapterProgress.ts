import { useEffect, useRef, useState } from "react";

export interface SectionSpec {
  id: string;
  /** How many chapters this section covers (the pinned horizontal track covers several). */
  span: number;
  /** "pin": progress = how far through a sticky section you've scrolled; "flow": position of the reading line. */
  mode: "flow" | "pin";
}

export interface MeasuredSection {
  top: number;
  height: number;
  span: number;
  mode: "flow" | "pin";
}

/**
 * Scroll position → a continuous chapter value (0 = first chapter …).
 * Pure, so it's unit-tested without a browser.
 */
export function chapterAt(sections: MeasuredSection[], anchor: number, viewportHeight: number): number {
  let index = 0;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i]!.top <= anchor) index = i;
  }
  const s = sections[index]!;
  const before = sections.slice(0, index).reduce((sum, x) => sum + x.span, 0);
  const fraction =
    s.mode === "pin"
      ? Math.min(1, Math.max(0, -s.top / Math.max(s.height - viewportHeight, 1)))
      : Math.min(1, Math.max(0, (anchor - s.top) / Math.max(s.height, 1)));
  return before + fraction * s.span;
}

/**
 * The float goes into a ref for the render loop (no React renders while
 * scrolling); React state only changes when the active chapter changes.
 */
export function useChapterProgress(specs: SectionSpec[]) {
  const chapter = useRef(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const measured: MeasuredSection[] = [];
      for (const spec of specs) {
        const el = document.getElementById(spec.id);
        if (!el) return;
        const r = el.getBoundingClientRect();
        measured.push({ top: r.top, height: r.height, span: spec.span, mode: spec.mode });
      }
      const c = chapterAt(measured, window.innerHeight * 0.55, window.innerHeight);
      chapter.current = c;
      const idx = Math.floor(c);
      setActive((prev) => (prev === idx ? prev : idx));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [specs]);

  return { chapter, active };
}
