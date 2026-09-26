import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { Button, Field, Notice } from "../../components/ui/primitives";
import { userMessage } from "../../services/api/errors";
import { authApi } from "./api";
import { useAuth } from "./AuthProvider";
import { AuthLayout } from "./AuthLayout";
import { PasswordChecklist } from "./PasswordChecklist";
import { PASSWORD_RULES } from "./api";

export function RegisterPage() {
  const { signIn, status } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === "authenticated") return <Navigate to="/app" replace />;

  const passwordOk = PASSWORD_RULES.every((r) => r.test(password));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authApi.register({ fullName: fullName.trim(), email: email.trim(), password });
    } catch (err) {
      setError(userMessage(err));
      setSubmitting(false);
      return;
    }
    // The backend allows sign-in before verification, so continue straight
    // into the app; the shell nudges the user to verify.
    try {
      await signIn(email.trim(), password);
      navigate("/app/profile?welcome=1", { replace: true, viewTransition: true });
    } catch {
      navigate("/login?registered=1", { replace: true });
    }
  }

  return (
    <AuthLayout
      eyebrow="Create account"
      title={<>Start your career record.</>}
      aside={
        <p className="display display-m">
          Your profile, memory and applications — <em>held in one place</em>, owned by you.
        </p>
      }
    >
      <form className="auth__form" onSubmit={onSubmit} noValidate>
        <Field label="Full name" required>
          <input className="input" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Email" required>
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" required hint={<PasswordChecklist password={password} />}>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="signal" size="l" loading={submitting} disabled={!fullName || !email || !passwordOk}>
          Create account
        </Button>
      </form>
      <div className="auth__links">
        <span>
          Already have an account?{" "}
          <Link to="/login" viewTransition>
            Sign in
          </Link>
        </span>
      </div>
    </AuthLayout>
  );
}
