import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { restoreSession, tokenStore } from "../../services/api/client";
import type { Session } from "../../types/api";
import { authApi } from "./api";

/** ARCH-002 §9: "restoring" is the Loading state while the refresh cookie is tried on page load. */
export type AuthStatus = "restoring" | "unauthenticated" | "authenticated" | "expired";

interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reloadSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>(tokenStore.get() ? "authenticated" : "restoring");
  const [session, setSession] = useState<Session | null>(null);

  const reloadSession = useCallback(async () => {
    setSession(await authApi.session());
  }, []);

  useEffect(
    () =>
      tokenStore.subscribe((event) => {
        if (event === "signed-in") setStatus("authenticated");
        if (event === "signed-out" || event === "expired") {
          setSession(null);
          // Drop every cached server response: the next user must never see it.
          queryClient.clear();
          setStatus(event === "expired" ? "expired" : "unauthenticated");
        }
      }),
    [queryClient]
  );

  // Page load: silently restore the session from the HttpOnly refresh cookie.
  useEffect(() => {
    if (tokenStore.get()) return;
    let cancelled = false;
    restoreSession()
      .then(async (restored) => {
        if (cancelled) return;
        if (!restored) {
          setStatus("unauthenticated");
          return;
        }
        await reloadSession().catch(() => undefined);
      })
      .catch(() => !cancelled && setStatus("unauthenticated"));
    return () => {
      cancelled = true;
    };
  }, [reloadSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const grant = await authApi.login({ email, password });
      tokenStore.set(grant);
      await reloadSession();
    },
    [reloadSession]
  );

  const signOut = useCallback(async () => {
    try {
      if (tokenStore.get()) await authApi.logout();
    } catch {
      // The local sign-out must succeed even if the server call fails.
    } finally {
      tokenStore.clear("signed-out");
    }
  }, []);

  const value = useMemo(() => ({ status, session, signIn, signOut, reloadSession }), [status, session, signIn, signOut, reloadSession]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
