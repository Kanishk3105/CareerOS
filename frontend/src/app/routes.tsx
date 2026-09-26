import { lazy, Suspense } from "react";
import { createBrowserRouter, isRouteErrorResponse, Link, Outlet, RouteObject, useRouteError } from "react-router";
import { LoadingBlock, OrbitMark } from "../components/ui/primitives";
import { AppShell } from "./layouts/AppShell";
import { ScrollToTopOnNavigate, SmoothScrollProvider } from "../components/experience/SmoothScroll";
import { CursorLayer } from "../components/experience/CursorLayer";
import { TransitionOrigin } from "../components/experience/TransitionOrigin";
import { RequireAuth } from "../features/auth/RequireAuth";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from "../features/auth/RecoveryPages";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { ApplicationsPage } from "../features/applications/ApplicationsPage";
import { ApplicationDetailPage } from "../features/applications/ApplicationDetailPage";
import { MemoryPage } from "../features/career-memory/MemoryPage";
import { ProfilePage } from "../features/profile/ProfilePage";
import { JobsPage } from "../features/jobs/JobsPage";
import { JobDetailPage } from "../features/jobs/JobDetailPage";
import { AgentPage } from "../features/agent/AgentPage";
import { AnalyticsPage } from "../features/analytics/AnalyticsPage";

// The landing page carries the heaviest visual code; it loads on its own
// so the app routes never wait for it (ARCH-002 §39).
const LandingPage = lazy(() => import("../features/landing/LandingPage").then((m) => ({ default: m.LandingPage })));

function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return <Fallback title={notFound ? "Nothing orbits here." : "Something broke on this page."} body={notFound ? "That page doesn't exist." : "The rest of CareerOS is fine — go back and try again."} />;
}

function Fallback({ title, body }: { title: string; body: string }) {
  return (
    <main id="main" className="page" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", gap: 24 }}>
      <OrbitMark size={32} />
      <h1 className="display display-l">{title}</h1>
      <p className="muted">{body}</p>
      <p>
        <Link to="/" className="label label--paper">
          ← Back to CareerOS
        </Link>
      </p>
    </main>
  );
}

/**
 * Centralized route table (ARCH-002 §8): path, element, auth requirement
 * (RequireAuth), layout (AppShell), loading (Suspense) and error
 * behaviour (errorElement) are all declared here.
 */
/** Experience layer shared by every page: inertial scroll, cursor, transition origin. */
function RootLayout() {
  return (
    <SmoothScrollProvider>
      <ScrollToTopOnNavigate />
      <TransitionOrigin />
      <CursorLayer />
      <Outlet />
    </SmoothScrollProvider>
  );
}

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        path: "/",
        element: (
          <Suspense fallback={<LoadingBlock label="Loading" />}>
            <LandingPage />
          </Suspense>
        ),
      },
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
      { path: "/verify-email", element: <VerifyEmailPage /> },
      {
        path: "/app",
        element: (
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        ),
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "applications", element: <ApplicationsPage /> },
          { path: "applications/:applicationId", element: <ApplicationDetailPage /> },
          { path: "memory", element: <MemoryPage /> },
          { path: "profile", element: <ProfilePage /> },
          { path: "jobs", element: <JobsPage /> },
          { path: "jobs/:jobId", element: <JobDetailPage /> },
          { path: "analytics", element: <AnalyticsPage /> },
          { path: "agent", element: <AgentPage /> },
        ],
      },
      { path: "*", element: <Fallback title="Nothing orbits here." body="That page doesn't exist." /> },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
