import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { Button, Field, Notice } from "../../components/ui/primitives";
import { ApiError, userMessage } from "../../services/api/errors";
import { useAuth } from "./AuthProvider";
import { AuthLayout, safeNext } from "./AuthLayout";

export function LoginPage() {
  const { signIn, status } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const next = safeNext(params.get("next"));

  if (status === "authenticated") return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(next, { replace: true, viewTransition: true });
    } catch (err) {
      // A 401 here means bad credentials, not an expired session. The
      // backend answers identically for every failure reason (unknown
      // email, wrong password, locked), so this message can't leak which.
      setError(err instanceof ApiError && err.kind === "authentication" ? "That email and password don’t match an account." : userMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout eyebrow="Sign in" title={<>Welcome back.</>}>
      {params.get("expired") && <Notice tone="warn">Your session ended. Sign in again to pick up where you left off.</Notice>}
      {params.get("registered") && <Notice tone="ok">Account created. Check your email to verify it, then sign in.</Notice>}
      <form className="auth__form" onSubmit={onSubmit} noValidate>
        <Field label="Email" required>
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" required>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="signal" size="l" loading={submitting} disabled={!email || !password}>
          Sign in
        </Button>
      </form>
      <div className="auth__links">
        <Link to="/forgot-password" viewTransition>
          Forgot your password?
        </Link>
        <span>
          New here?{" "}
          <Link to="/register" viewTransition>
            Create an account
          </Link>
        </span>
      </div>
    </AuthLayout>
  );
}
