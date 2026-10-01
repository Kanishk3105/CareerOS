import { useEffect } from "react";

/**
 * A soft light that follows the pointer across interactive cards
 * (`data-spotlight`), so it's clear which card you're on and that it
 * responds. Fine pointers only; nothing at all under reduced motion or
 * on touch. One delegated listener, one animation frame per move.
 */
export function Spotlight() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let current: HTMLElement | null = null;
    let x = 0;
    let y = 0;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-spotlight]") as HTMLElement | null;
      if (current && current !== el) current.style.setProperty("--spot-o", "0");
      current = el;
      if (!el) return;
      x = e.clientX;
      y = e.clientY;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${x - r.left}px`);
        el.style.setProperty("--my", `${y - r.top}px`);
        el.style.setProperty("--spot-o", "1");
      });
    };
    const onLeave = () => current?.style.setProperty("--spot-o", "0");
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return null;
}
