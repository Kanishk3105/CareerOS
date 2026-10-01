import { createContext, ReactNode, useContext, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useLocation } from "react-router";
import { useReducedMotion } from "../../hooks/usePreferences";

interface SmoothScrollApi {
  /** Scroll to an element, selector or offset — inertial when enabled, instant otherwise. */
  scrollTo: (target: HTMLElement | string | number, opts?: { offset?: number; immediate?: boolean }) => void;
  /** Pause while a modal is open so the page behind it doesn't move. */
  setPaused: (paused: boolean) => void;
}

const SmoothScrollContext = createContext<SmoothScrollApi>({
  scrollTo: (target) => {
    if (typeof target === "number") window.scrollTo({ top: target });
    else (typeof target === "string" ? document.querySelector(target) : target)?.scrollIntoView();
  },
  setPaused: () => undefined,
});

/**
 * Inertial page scrolling (Lenis). It still drives the real document
 * scroll — keyboard, find-in-page, screen readers and scrollbars keep
 * working — and it is skipped entirely under prefers-reduced-motion.
 * Scrollable regions opt out with `data-lenis-prevent`.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const [api] = useState<SmoothScrollApi>(() => ({
    scrollTo: (target, opts = {}) => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, { offset: opts.offset ?? 0, immediate: opts.immediate ?? false, duration: 1.4 });
        return;
      }
      const el = typeof target === "number" ? null : typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
      const top = typeof target === "number" ? target : el ? el.getBoundingClientRect().top + window.scrollY + (opts.offset ?? 0) : 0;
      window.scrollTo({ top });
    },
    setPaused: (paused) => {
      const lenis = lenisRef.current;
      if (!lenis) return;
      if (paused) lenis.stop();
      else lenis.start();
    },
  }));

  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.085, wheelMultiplier: 0.9, anchors: false });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduced]);

  // In-page anchors (#chapter links, skip links) go through the same scroller.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const id = link.getAttribute("href")!.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      e.preventDefault();
      api.scrollTo(target);
      // Move focus too, so keyboard and screen-reader users land where they asked.
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      history.replaceState(null, "", `#${id}`);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [api]);

  return <SmoothScrollContext.Provider value={api}>{children}</SmoothScrollContext.Provider>;
}

export function useSmoothScroll(): SmoothScrollApi {
  return useContext(SmoothScrollContext);
}

/**
 * In-app links to a section (`/app/profile#resume`) scroll to it once it
 * has rendered — data-driven sections may appear a moment after the route.
 * Focus moves there too, so keyboard users land where the link pointed.
 */
export function ScrollToHash() {
  const { pathname, hash } = useLocation();
  const { scrollTo } = useSmoothScroll();
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (!id) return;
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      const target = document.getElementById(id);
      if (target) {
        const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 64;
        scrollTo(target, { offset: -(header + 20) });
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      } else if (tries++ < 30) {
        timer = window.setTimeout(attempt, 100);
      }
    };
    timer = window.setTimeout(attempt, 60);
    return () => window.clearTimeout(timer);
  }, [pathname, hash, scrollTo]);
  return null;
}

/**
 * New route → start at the top (instantly; the view transition covers the
 * jump). Not on first load, and not for #hash links: the browser already
 * placed the page correctly, and resetting it would break deep links.
 */
export function ScrollToTopOnNavigate() {
  const { pathname, hash } = useLocation();
  const { scrollTo } = useSmoothScroll();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (!hash) scrollTo(0, { immediate: true });
  }, [pathname, hash, scrollTo]);
  return null;
}
