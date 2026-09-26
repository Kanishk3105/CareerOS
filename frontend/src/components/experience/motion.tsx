import { createElement, Fragment, ReactNode, useEffect, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";

const EASE = [0.2, 0.7, 0, 1] as const;

/** Section reveal: rises into place once, when scrolled into view. Static under reduced motion. */
export function Reveal({ children, delay = 0, className, as = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "section" | "li" }) {
  const reduced = useReducedMotion();
  if (reduced) return createElement(as, { className }, children);
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}

/**
 * Display headline whose words rise in sequence. Screen readers get the
 * plain sentence (visually hidden); the animated words are aria-hidden,
 * so assistive tech never reads the text word-by-word.
 */
export function SplitHeadline({
  text,
  as: Tag = "h1",
  className,
  accent,
  id,
}: {
  text: string;
  as?: "h1" | "h2";
  className?: string;
  /** Words (exact match) to render in the italic accent style. */
  accent?: string[];
  id?: string;
}) {
  const reduced = useReducedMotion();
  const words = text.split(" ");
  return (
    <Tag id={id} className={className}>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true" className="split">
        {words.map((word, i) => {
          const accented = accent?.includes(word.replace(/[.,]$/, ""));
          const content = accented ? <em>{word}</em> : word;
          // The space sits *between* masks: a trailing space inside an
          // inline-block is collapsed, which glued the words together.
          return (
            <Fragment key={`${word}-${i}`}>
              <span className="split__mask">
                {reduced ? (
                  <span className="split__word">{content}</span>
                ) : (
                  <motion.span
                    className="split__word"
                    initial={{ y: "105%" }}
                    whileInView={{ y: "0%" }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, delay: 0.05 + i * 0.06, ease: EASE }}
                  >
                    {content}
                  </motion.span>
                )}
              </span>
              {i < words.length - 1 ? " " : null}
            </Fragment>
          );
        })}
      </span>
    </Tag>
  );
}

/**
 * Magnetic pull: the child drifts toward the pointer while it is near,
 * then springs back. Pointer-only and off under reduced motion; the
 * element's hit area never moves out from under a keyboard focus ring.
 */
export function Magnetic({ children, strength = 0.28, className }: { children: ReactNode; strength?: number; className?: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 18, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 18, mass: 0.4 });

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || typeof window.matchMedia !== "function" || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const reach = Math.max(r.width, r.height) * 0.9;
      if (Math.hypot(dx, dy) < reach) {
        x.set(dx * strength);
        y.set(dy * strength);
      } else {
        x.set(0);
        y.set(0);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced, strength, x, y]);

  return (
    <motion.span ref={ref} className={`magnetic ${className ?? ""}`} style={reduced ? undefined : { x: sx, y: sy }}>
      {children}
    </motion.span>
  );
}
