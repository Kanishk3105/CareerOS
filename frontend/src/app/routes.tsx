import { lazy, Suspense } from "react";
import { createBrowserRouter, isRouteErrorResponse, Link, Outlet, RouteObject, useRouteError } from "react-router";
import { LoadingBlock, OrbitMark } from "../components/ui/primitives";
import { AppShell } from "./layouts/AppShell";
import { ScrollToHash, ScrollToTopOnNavigate, SmoothScrollProvider } from "../components/experience/SmoothScroll";
import { CursorLayer } from "../components/experience/CursorLayer";
import { TransitionOrigin } from "../components/experience/TransitionOrigin";
import { Spotlight } from "../components/experience/Spotlight";
import { RequireAuth } from "../features/auth/RequireAuth";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from "../features/auth/RecoveryPages";
import { DashboardPage } from "../features/dashboard/DashboardPage";

// App pages load on demand; Control (the landing route after sign-in) stays in the main bundle.
const ApplicationsPage = lazy(() => import("../features/applications/ApplicationsPage").then((m) => ({ default: m.ApplicationsPage })));
const ApplicationDetailRoute = lazy(() => import("../features/applications/ApplicationDetailPage").then((m) => ({ default: m.ApplicationDetailRoute })));
const MemoryPage = lazy(() => import("../features/career-memory/MemoryPage").then((m) => ({ default: m.MemoryPage })));
const ProfilePage = lazy(() => import("../features/profile/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const JobsPage = lazy(() => import("../features/jobs/JobsPage").then((m) => ({ default: m.JobsPage })));
const JobDetailRoute = lazy(() => import("../features/jobs/JobDetailPage").then((m) => ({ default: m.JobDetailRoute })));
const AgentPage = lazy(() => import("../features/agent/AgentPage").then((m) => ({ default: m.AgentPage })));
const AnalyticsPage = lazy(() => import("../features/analytics/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })));
const RecommendationsPage = lazy(() => import("../features/recommendations/RecommendationsPage").then((m) => ({ default: m.RecommendationsPage })));
const EasyApplyRoute = lazy(() => import("../features/apply/EasyApplyPage").then((m) => ({ default: m.EasyApplyRoute })));
const ResumeReviewPage = lazy(() => import("../features/resumes/ResumeReviewPage").then((m) => ({ default: m.ResumeReviewPage })));
const InterviewsPage = lazy(() => import("../features/interviews/InterviewsPage").then((m) => ({ default: m.InterviewsPage })));
const InterviewPrepRoute = lazy(() => import("../features/interviews/InterviewPrepPage").then((m) => ({ default: m.InterviewPrepRoute })));
const OnboardingPage = lazy(() => import("../features/onboarding/OnboardingPage").then((m) => ({ default: m.OnboardingPage })));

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
      <ScrollToHash />
      <TransitionOrigin />
      <CursorLayer />
      <Spotlight />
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
          { path: "welcome", element: <OnboardingPage /> },
          { path: "recommendations", element: <RecommendationsPage /> },
          { path: "applications", element: <ApplicationsPage /> },
          { path: "applications/:applicationId", element: <ApplicationDetailRoute /> },
          { path: "memory", element: <MemoryPage /> },
          { path: "profile", element: <ProfilePage /> },
          { path: "profile/resume/:resumeId", element: <ResumeReviewPage /> },
          { path: "jobs", element: <JobsPage /> },
          { path: "jobs/:jobId", element: <JobDetailRoute /> },
          { path: "jobs/:jobId/apply", element: <EasyApplyRoute /> },
          { path: "interviews", element: <InterviewsPage /> },
          { path: "interviews/new", element: <InterviewsPage /> },
          { path: "interviews/:prepId", element: <InterviewPrepRoute /> },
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
