import { useEffect, useState } from "react";

function useMediaQuery(query: string): boolean {
  const get = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** OS-level reduced motion preference (re-exported for landing/experience code). */
export function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function useIsSmallScreen(): boolean {
  return useMediaQuery("(max-width: 720px)");
}

let webglSupport: boolean | null = null;

/** Probes once per page load; a failed probe means "use the static fallback". */
export function supportsWebGL(): boolean {
  if (webglSupport !== null) return webglSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    webglSupport = !!gl;
    (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

export type DeviceTier = "high" | "standard" | "low";

/**
 * A coarse device class from what the browser reports (memory, cores, data
 * saver). High-end devices get the full scenes; standard ones a lighter
 * version (fewer particles, lower pixel ratio); low-end ones the static
 * fallbacks. Browsers that don't report memory are treated by their cores.
 */
export function deviceTier(): DeviceTier {
  if (typeof navigator === "undefined") return "standard";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return "low";
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  if (memory <= 2 || cores <= 2) return "low";
  if (memory <= 4 || cores <= 4) return "standard";
  return "high";
}

/** Lighter 3D (fewer particles, capped pixel ratio): small screens and non-high-end devices. */
export function useLighter3D(): boolean {
  const small = useIsSmallScreen();
  return small || deviceTier() !== "high";
}

/**
 * Whether to render a live 3D scene. Honours reduced motion and data
 * saver, and requires WebGL; everything else gets the static fallback.
 */
export function useLive3D(): boolean {
  const reduced = useReducedMotion();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    setOk(!reduced && !saveData && deviceTier() !== "low" && supportsWebGL());
  }, [reduced]);
  return ok;
}
