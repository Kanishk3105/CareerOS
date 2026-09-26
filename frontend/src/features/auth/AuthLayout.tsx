import { ReactNode } from "react";
import { Link } from "react-router";
import { OrbitMark } from "../../components/ui/primitives";
import "./auth.css";

export function AuthLayout({ eyebrow, title, children, aside }: { eyebrow: string; title: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="auth">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="auth__aside" aria-label="About CareerOS">
        <Link to="/" viewTransition className="auth__brand">
          <OrbitMark size={22} />
          <span className="label label--paper">CareerOS</span>
        </Link>
        <div className="auth__orbit" aria-hidden="true">
          <svg viewBox="0 0 400 400">
            {[170, 128, 88, 50].map((r, i) => (
              <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="currentColor" strokeOpacity={0.12 + i * 0.06} />
            ))}
            <circle className="auth__node auth__node--a" cx="370" cy="200" r="5" />
            <circle className="auth__node auth__node--b" cx="200" cy="72" r="4" />
            <circle className="auth__node auth__node--c" cx="112" cy="200" r="6" />
            <circle cx="200" cy="200" r="10" fill="var(--paper)" />
          </svg>
        </div>
        <div className="auth__aside-copy">
          {aside ?? (
            <p className="display display-m">
              One system for the <em>whole</em> career.
            </p>
          )}
        </div>
      </aside>
      <main id="main" className="auth__main">
        <div className="auth__form-wrap">
          <p className="label">{eyebrow}</p>
          <h1 className="display display-l auth__title">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Only same-site paths are accepted as post-login destinations (no open redirect). */
export function safeNext(raw: string | null, fallback = "/app"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}
