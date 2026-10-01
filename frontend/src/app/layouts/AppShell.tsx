import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Button, LoadingBlock, OrbitMark } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { useAuth } from "../../features/auth/AuthProvider";
import { authApi } from "../../features/auth/api";
import { useApiHealth } from "../../features/dashboard/api";
import { userMessage } from "../../services/api/errors";
import "./shell.css";

/** Grouped by what you are doing: steering, who you are, finding roles, acting, understanding. */
const NAV_GROUPS: Array<{ group: string; items: Array<{ to: string; label: string; end: boolean }> }> = [
  { group: "Control", items: [{ to: "/app", label: "Control", end: true }] },
  {
    group: "Me",
    items: [
      { to: "/app/profile", label: "Profile", end: false },
      { to: "/app/memory", label: "Memory", end: false },
    ],
  },
  {
    group: "Discover",
    items: [
      { to: "/app/recommendations", label: "Recommended", end: false },
      { to: "/app/jobs", label: "Jobs", end: false },
    ],
  },
  {
    group: "Act",
    items: [
      { to: "/app/applications", label: "Applications", end: false },
      { to: "/app/interviews", label: "Interviews", end: false },
      { to: "/app/agent", label: "Agents", end: false },
    ],
  },
  { group: "Understand", items: [{ to: "/app/analytics", label: "Analytics", end: false }] },
];

function ApiStatus() {
  const health = useApiHealth();
  const online = health.isSuccess && !health.isError;
  return (
    <p className="shell__status label" aria-live="off">
      <span className={`shell__status-dot ${online ? "is-online" : health.isError ? "is-down" : ""}`} aria-hidden="true" />
      {health.isPending ? "API —" : online ? `API ${health.data.latencyMs} ms` : "API offline"}
    </p>
  );
}

function VerifyBanner() {
  const { session } = useAuth();
  const { notify } = useToast();
  const [sending, setSending] = useState(false);
  if (!session || session.emailVerified) return null;

  async function resend() {
    setSending(true);
    try {
      await authApi.resendVerification();
      notify("Verification email sent.");
    } catch (err) {
      notify(userMessage(err), "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="shell__banner" role="status">
      <OrbitMark size={14} />
      <span>Verify your email to secure your account.</span>
      <Button variant="quiet" size="s" onClick={resend} loading={sending}>
        Resend link
      </Button>
    </div>
  );
}

export function AppShell() {
  const { signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const lastPath = useRef(location.pathname);

  // Close the mobile menu on navigation and move focus to the new page's
  // heading so screen-reader users hear where they landed. Not on the
  // first load: then focus must start at the top, where the skip link is.
  // (Comparing paths rather than a "first render" flag stays correct when
  // StrictMode runs this effect twice on mount.)
  useEffect(() => {
    setMenuOpen(false);
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    // A #section link focuses that section instead (ScrollToHash).
    if (location.hash) return;
    // Pages load on demand, so the heading may appear a moment after the route changes.
    let tries = 0;
    let timer = 0;
    // During a view transition the outgoing page's heading can still be in the DOM; if the one we
    // focused is then removed, focus would fall to <body>, so check again and retry.
    const focusHeading = () => {
      const heading = document.querySelector<HTMLElement>("main h1");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
        timer = window.setTimeout(() => {
          if (!heading.isConnected && tries++ < 40) focusHeading();
        }, 250);
      } else if (tries++ < 40) {
        timer = window.setTimeout(focusHeading, 50);
      }
    };
    focusHeading();
    return () => window.clearTimeout(timer);
  }, [location.pathname, location.hash]);

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="shell__header">
        <Link to="/app" viewTransition className="shell__brand" aria-label="CareerOS control center">
          <OrbitMark size={20} />
          <span className="label label--paper">CareerOS</span>
        </Link>
        <button
          type="button"
          className="shell__menu-btn"
          aria-expanded={menuOpen}
          aria-controls="primary-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="label label--paper">{menuOpen ? "Close" : "Menu"}</span>
        </button>
        <nav id="primary-nav" className={`shell__nav ${menuOpen ? "is-open" : ""}`} aria-label="Primary">
          <ul className="shell__groups">
            {NAV_GROUPS.map(({ group, items }) => (
              <li key={group} className="shell__group">
                <span className="shell__group-label" aria-hidden="true">
                  {group}
                </span>
                <ul aria-label={group}>
                  {items.map((item) => (
                    <li key={item.to}>
                      <NavLink to={item.to} end={item.end} viewTransition className="shell__link">
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <button type="button" className="shell__signout label" onClick={() => void signOut()}>
            Sign out
          </button>
        </nav>
        <ApiStatus />
      </header>
      <VerifyBanner />
      <main id="main" className="shell__main">
        <Suspense fallback={<LoadingBlock label="Loading" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
