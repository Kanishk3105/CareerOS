import { useEffect } from "react";

/** Records where the user last pressed, so the route transition can open from that point. */
export function TransitionOrigin() {
  useEffect(() => {
    const root = document.documentElement;
    const onDown = (e: PointerEvent) => {
      root.style.setProperty("--vt-x", `${e.clientX}px`);
      root.style.setProperty("--vt-y", `${e.clientY}px`);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const el = document.activeElement?.getBoundingClientRect();
      if (!el) return;
      root.style.setProperty("--vt-x", `${el.left + el.width / 2}px`);
      root.style.setProperty("--vt-y", `${el.top + el.height / 2}px`);
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return null;
}
