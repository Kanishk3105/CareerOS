import { lazy, Suspense, useMemo, useRef } from "react";
import { Link } from "react-router";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { ButtonLink, OrbitMark } from "../../components/ui/primitives";
import { OrbitSvg } from "../../components/three/PipelineOrbit";
import { layoutOrbit } from "../../components/three/orbitLayout";
import { Magnetic, Reveal, SplitHeadline } from "../../components/experience/motion";
import { useSmoothScroll } from "../../components/experience/SmoothScroll";
import { useIsSmallScreen, useLive3D, useReducedMotion } from "../../hooks/usePreferences";
import { useApiHealth } from "../dashboard/api";
import { useAuth } from "../auth/AuthProvider";
import type { ApplicationStatus } from "../../types/api";
import { Chapter, CHAPTERS, FLOW_CHAPTERS, TRACK_CHAPTERS } from "./chapters";
import { SectionSpec, useChapterProgress } from "./useChapterProgress";
import "./landing.css";

const LandingStage = lazy(() => import("./LandingStage"));

/** Horizontal track geometry, in vw. Panel k is centred exactly while chapter k is active. */
const TRACK = { desktop: { w: 56, g: 4 }, compact: { w: 84, g: 4 } };

const SECTIONS: SectionSpec[] = [
  { id: "career", span: 1, mode: "flow" },
  { id: "record", span: TRACK_CHAPTERS.length, mode: "pin" },
  ...FLOW_CHAPTERS.map((c) => ({ id: c.id, span: 1, mode: "flow" as const })),
  { id: "begin", span: 1, mode: "flow" },
];

/** Illustrative only — shown when WebGL is unavailable, and labelled as such. */
const POSTER_BODIES = layoutOrbit(
  (["PLANNED", "PLANNED", "APPLIED", "APPLIED", "APPLIED", "SCREENING", "SCREENING", "INTERVIEWING", "INTERVIEWING", "OFFER", "APPLIED", "PLANNED"] as ApplicationStatus[]).map(
    (status, i) => ({ id: `poster-${i}`, status, priority: i % 4 === 0 ? "HIGH" : "MEDIUM", label: "" })
  ),
  new Set(["poster-3"])
);

function StatusTag({ status }: { status: Chapter["status"] }) {
  return <span className={`status-tag status-tag--${status.replace(" ", "-").toLowerCase()}`}>{status}</span>;
}

function Facts({ facts }: { facts: string[] }) {
  return (
    <ul className="chapter__facts">
      {facts.map((f) => (
        <li key={f}>
          <OrbitMark size={12} /> {f}
        </li>
      ))}
    </ul>
  );
}

/** Small example records inside the track panels — labelled "Example", never real data. */
function Specimen({ id }: { id: string }) {
  switch (id) {
    case "education":
      return (
        <div className="specimen">
          <p className="label">Example record</p>
          <p className="specimen__title">BSc Computer Science</p>
          <p className="muted">Northfield University · 2014 — 2018</p>
          <p className="specimen__meta label">Field · Distributed systems</p>
        </div>
      );
    case "experience":
      return (
        <div className="specimen">
          <p className="label">Example timeline</p>
          <ol className="specimen__timeline">
            <li>
              <span className="num">2022 — now</span> Senior Backend Engineer <span className="muted">· Lumen Freight</span>
            </li>
            <li>
              <span className="num">2019 — 22</span> Backend Engineer <span className="muted">· Pebble Finance</span>
            </li>
            <li>
              <span className="num">2018 — 19</span> Graduate Engineer <span className="muted">· Kestrel Travel</span>
            </li>
          </ol>
        </div>
      );
    case "skills":
      return (
        <div className="specimen">
          <p className="label">Example skills</p>
          <ul className="specimen__chips">
            {["Go", "TypeScript", "PostgreSQL", "Kubernetes", "Kafka", "System design"].map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      );
    default:
      return (
        <div className="specimen">
          <p className="label">Example memory · achievement</p>
          <p className="specimen__title">Realtime freight tracker</p>
          <p className="muted">Cut delivery-status latency from minutes to seconds.</p>
          <p className="specimen__meta label">Added by you · private</p>
        </div>
      );
  }
}

function RecordTrack({ reduced, compact }: { reduced: boolean; compact: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { w, g } = compact ? TRACK.compact : TRACK.desktop;
  const distance = TRACK_CHAPTERS.length * (w + g);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], ["0vw", `-${distance}vw`]);
  const bar = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });

  return (
    <section
      id="record"
      ref={ref}
      className={`record ${reduced ? "record--static" : ""}`}
      aria-label="Your career record"
      style={reduced ? undefined : ({ "--w": `${w}vw`, "--g": `${g}vw`, height: `calc(100vh + ${distance}vw)` } as React.CSSProperties)}
    >
      <div className="record__sticky">
        <p className="label record__eyebrow">
          The career record <span className="num">· 01 — 04</span>
        </p>
        <motion.ol className="record__track" style={reduced ? undefined : { x }}>
          {TRACK_CHAPTERS.map((c, i) => (
            <li key={c.id} id={c.id} className="record__panel" aria-labelledby={`${c.id}-title`}>
              <div className="record__text">
                <p className="label chapter__label">
                  <span className="num signal">{String(i + 1).padStart(2, "0")}</span>
                  <span className="chapter__rule" aria-hidden="true" />
                  {c.label}
                  <StatusTag status={c.status} />
                </p>
                <h2 id={`${c.id}-title`} className="display display-m record__title">
                  {c.title}
                </h2>
                <p className="record__body">{c.body}</p>
                <Facts facts={c.facts} />
              </div>
              <Specimen id={c.id} />
            </li>
          ))}
        </motion.ol>
        {!reduced && <motion.div className="record__progress" style={{ scaleX: bar }} aria-hidden="true" />}
      </div>
    </section>
  );
}

function FlowChapter({ chapter, number }: { chapter: Chapter; number: number }) {
  return (
    <section id={chapter.id} className="chapter" aria-labelledby={`${chapter.id}-title`}>
      <Reveal className="chapter__text">
        <p className="label chapter__label">
          <span className="num signal">{String(number).padStart(2, "0")}</span>
          <span className="chapter__rule chapter__rule--in" aria-hidden="true" />
          {chapter.label}
          <StatusTag status={chapter.status} />
        </p>
        <SplitHeadline as="h2" id={`${chapter.id}-title`} text={chapter.title} className="display display-l chapter__title" />
        <p className="lede chapter__body">{chapter.body}</p>
        <Facts facts={chapter.facts} />
      </Reveal>
    </section>
  );
}

function ChapterRail({ active, onJump }: { active: number; onJump: (index: number) => void }) {
  return (
    <nav className="rail" aria-label="Journey chapters">
      <ol>
        {CHAPTERS.map((c, i) => (
          <li key={c.id}>
            <button
              type="button"
              className={`rail__stop ${active === i ? "is-active" : ""} ${active > i ? "is-past" : ""}`}
              aria-current={active === i ? "step" : undefined}
              onClick={() => onJump(i)}
            >
              <span className="rail__label">{c.label}</span>
              <span className="num rail__num">{String(i).padStart(2, "0")}</span>
              <span className="rail__tick" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function HeroReadouts() {
  const health = useApiHealth();
  return (
    <dl className="hero__readouts">
      <div>
        <dt className="label">System</dt>
        <dd className="label label--paper">
          <span className={`hero__dot ${health.isSuccess ? "is-on" : health.isError ? "is-off" : ""}`} aria-hidden="true" />
          {health.isPending ? "Checking API…" : health.isSuccess ? `API online · ${health.data.latencyMs} ms` : "API unreachable"}
        </dd>
      </div>
      <div>
        <dt className="label">Build</dt>
        <dd className="label label--paper">v{__APP_VERSION__}</dd>
      </div>
      <div className="hero__scroll">
        <dt className="visually-hidden">Hint</dt>
        <dd className="label">Scroll to go deeper ↓</dd>
      </div>
    </dl>
  );
}

export function LandingPage() {
  const { status } = useAuth();
  const live = useLive3D();
  const reduced = useReducedMotion();
  const compact = useIsSmallScreen();
  const specs = useMemo(() => SECTIONS, []);
  const { chapter, active } = useChapterProgress(specs);
  const { scrollTo } = useSmoothScroll();
  const signedIn = status === "authenticated";
  const current = CHAPTERS[Math.min(active, CHAPTERS.length - 1)]!;

  function jump(index: number) {
    const c = CHAPTERS[index]!;
    if (c.track && !reduced) {
      // Inside the pinned track, chapter k is centred at (k + 0.5) / n of the pinned scroll.
      const section = document.getElementById("record")!;
      const k = TRACK_CHAPTERS.findIndex((t) => t.id === c.id);
      const travel = section.offsetHeight - window.innerHeight;
      scrollTo(section.offsetTop + ((k + 0.5) / TRACK_CHAPTERS.length) * travel);
      return;
    }
    scrollTo(document.getElementById(c.id)!);
  }

  return (
    <div className="landing">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <div className="landing__stage" aria-hidden="true">
        {live ? (
          <Suspense fallback={null}>
            <div className="landing__canvas">
              <LandingStage chapter={chapter} compact={compact} />
            </div>
          </Suspense>
        ) : (
          <div className="landing__poster">
            <OrbitSvg bodies={POSTER_BODIES} />
          </div>
        )}
        <div className="landing__scrim" />
        <div className="hairline-grid" />
      </div>

      <header className="landing__header">
        <Link to="/" className="landing__brand" aria-label="CareerOS home">
          <OrbitMark size={20} />
          <span className="label label--paper">CareerOS</span>
        </Link>
        <p className="label landing__now" aria-hidden="true">
          <span className="num signal">{String(Math.min(active, 12)).padStart(2, "0")}</span>
          <span className="landing__now-rule" />
          <span className="num">12</span>
          <span className="landing__now-label">{active > 12 ? "Begin" : current.label}</span>
        </p>
        <div className="landing__cta-mini">
          {signedIn ? (
            <ButtonLink to="/app" variant="primary" size="s" cursorLabel="Enter">
              Open control center
            </ButtonLink>
          ) : (
            <>
              <Link to="/login" viewTransition className="label label--paper landing__signin">
                Sign in
              </Link>
              <Magnetic>
                <ButtonLink to="/register" variant="primary" size="s" cursorLabel="Begin">
                  Get started
                </ButtonLink>
              </Magnetic>
            </>
          )}
        </div>
      </header>

      <ChapterRail active={active} onJump={jump} />

      <main id="main">
        <section id="career" className="hero" aria-labelledby="hero-title">
          <p className="label hero__eyebrow">A career operating system</p>
          <SplitHeadline id="hero-title" text="Your career, held in one orbit." accent={["one", "orbit"]} className="display display-xl hero__title" />
          <p className="lede hero__lede">{CHAPTERS[0]!.body}</p>
          <div className="row wrap hero__actions">
            <Magnetic>
              <ButtonLink to={signedIn ? "/app" : "/register"} variant="signal" size="l" cursorLabel="Begin">
                {signedIn ? "Open your control center" : "Start your career record"}
              </ButtonLink>
            </Magnetic>
            <button type="button" className="label label--paper hero__how" onClick={() => jump(1)}>
              Enter the journey
            </button>
          </div>
          <svg className="hero__arc" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 110 C 300 110, 700 100, 1200 10" />
          </svg>
          <HeroReadouts />
        </section>

        <RecordTrack reduced={reduced} compact={compact} />

        {FLOW_CHAPTERS.map((c) => (
          <FlowChapter key={c.id} chapter={c} number={CHAPTERS.indexOf(c)} />
        ))}

        <section id="begin" className="begin" aria-labelledby="begin-title">
          <SplitHeadline as="h2" id="begin-title" text="Bring your career into view." accent={["into", "view."]} className="display display-xl begin__title" />
          <div className="row wrap" style={{ gap: 16 }}>
            <Magnetic>
              <ButtonLink to={signedIn ? "/app" : "/register"} variant="signal" size="l" cursorLabel="Begin">
                {signedIn ? "Open control center" : "Create your account"}
              </ButtonLink>
            </Magnetic>
            {!signedIn && (
              <ButtonLink to="/login" variant="ghost" size="l">
                Sign in
              </ButtonLink>
            )}
          </div>
          <p className="label begin__note">The scenes on this page use illustrative data — your own orbit is built from your records.</p>
        </section>
      </main>

      <footer className="landing__footer">
        <div className="landing__footer-grid">
          <div>
            <p className="label label--paper">
              <OrbitMark size={12} /> Live today
            </p>
            <ul>
              {CHAPTERS.filter((c) => c.status === "Live" && c.id !== "career").map((c) => (
                <li key={c.id}>{c.label}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label label--paper">
              <OrbitMark size={12} /> Being built
            </p>
            <ul>
              {CHAPTERS.filter((c) => c.status !== "Live").map((c) => (
                <li key={c.id}>
                  {c.label} <span className="muted">· {c.status.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label label--paper">
              <OrbitMark size={12} /> Account
            </p>
            <ul>
              <li>
                <Link to="/login">Sign in</Link>
              </li>
              <li>
                <Link to="/register">Create account</Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="landing__wordmark display" aria-hidden="true">
          Career<span>OS</span>
        </p>
      </footer>
    </div>
  );
}
