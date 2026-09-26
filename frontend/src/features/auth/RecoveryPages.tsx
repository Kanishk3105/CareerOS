import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Button, ButtonLink, Field, LoadingBlock, Notice } from "../../components/ui/primitives";
import { userMessage } from "../../services/api/errors";
import { authApi, PASSWORD_RULES } from "./api";
import { AuthLayout } from "./AuthLayout";
import { PasswordChecklist } from "./PasswordChecklist";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await authApi.requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(userMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout eyebrow="Password recovery" title={<>Reset your password.</>}>
      {sent ? (
        // Same message whether or not the account exists (no account enumeration).
        <Notice tone="ok">If an account exists for that address, a reset link is on its way.</Notice>
      ) : (
        <form className="auth__form" onSubmit={onSubmit} noValidate>
          <Field label="Email" required>
            <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" variant="signal" size="l" loading={submitting} disabled={!email}>
            Send reset link
          </Button>
        </form>
      )}
      <div className="auth__links">
        <Link to="/login" viewTransition>
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const ok = PASSWORD_RULES.every((r) => r.test(password));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await authApi.confirmPasswordReset(token, password);
      setDone(true);
    } catch (err) {
      setError(userMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout eyebrow="Password recovery" title={<>Choose a new password.</>}>
      {!token ? (
        <Notice tone="error">This reset link is incomplete. Request a new one.</Notice>
      ) : done ? (
        <>
          <Notice tone="ok">Password updated. Every other session has been signed out.</Notice>
          <ButtonLink to="/login" variant="signal" size="l">
            Sign in
          </ButtonLink>
        </>
      ) : (
        <form className="auth__form" onSubmit={onSubmit} noValidate>
          <Field label="New password" required hint={<PasswordChecklist password={password} />}>
            <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" variant="signal" size="l" loading={submitting} disabled={!ok}>
            Update password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<"pending" | "ok" | "error">("pending");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single-use: guard against StrictMode's double effect run.
    if (!token || started.current) return;
    started.current = true;
    authApi
      .verifyEmail(token)
      .then(() => setState("ok"))
      .catch((err) => {
        setError(userMessage(err));
        setState("error");
      });
  }, [token]);

  return (
    <AuthLayout eyebrow="Email verification" title={<>Confirming your email.</>}>
      {!token ? (
        <Notice tone="error">This verification link is incomplete.</Notice>
      ) : state === "pending" ? (
        <LoadingBlock label="Verifying" />
      ) : state === "ok" ? (
        <>
          <Notice tone="ok">Your email is verified.</Notice>
          <ButtonLink to="/app" variant="signal" size="l">
            Continue to CareerOS
          </ButtonLink>
        </>
      ) : (
        <Notice tone="error">{error}</Notice>
      )}
    </AuthLayout>
  );
}
