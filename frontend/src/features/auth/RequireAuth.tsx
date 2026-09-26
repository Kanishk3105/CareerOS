import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "./AuthProvider";
import { LoadingBlock } from "../../components/ui/primitives";

/**
 * Keeps unauthenticated visitors out of app routes. This is UX only: the
 * backend authorizes every request regardless (ARCH-002 §34).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "restoring") {
    return (
      <main id="main" className="page" style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}>
        <LoadingBlock label="Restoring your session" />
      </main>
    );
  }
  if (status !== "authenticated") {
    const params = new URLSearchParams({ next: location.pathname + location.search });
    if (status === "expired") params.set("expired", "1");
    return <Navigate to={`/login?${params.toString()}`} replace />;
  }
  return <>{children}</>;
}
