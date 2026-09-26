import {
  ButtonHTMLAttributes,
  forwardRef,
  ReactNode,
  useEffect,
  useId,
  useRef,
  cloneElement,
  isValidElement,
  ReactElement,
} from "react";
import { Link } from "react-router";
import { useInView } from "../../hooks/useInView";
import { useSmoothScroll } from "../experience/SmoothScroll";
import "./ui.css";

/** The CareerOS mark: a node on an orbit. Also used as bullet and loader. */
export function OrbitMark({ size = 18, spinning = false, className = "" }: { size?: number; spinning?: boolean; className?: string }) {
  return (
    <svg
      className={`orbit-mark ${spinning ? "orbit-mark--spin" : ""} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle className="orbit-mark__node" cx="17.3" cy="6.7" r="2.6" fill="var(--signal)" />
    </svg>
  );
}

type ButtonVariant = "primary" | "signal" | "ghost" | "danger" | "quiet";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "s" | "m" | "l";
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "m", loading = false, icon, children, className = "", disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      className={`btn btn--${variant} btn--${size} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <OrbitMark size={14} spinning /> : icon}
      <span>{children}</span>
    </button>
  );
});

export function ButtonLink({
  to,
  variant = "primary",
  size = "m",
  children,
  className = "",
  cursorLabel,
}: {
  to: string;
  variant?: ButtonVariant;
  size?: "s" | "m" | "l";
  children: ReactNode;
  className?: string;
  /** Verb shown inside the custom cursor while hovering. */
  cursorLabel?: string;
}) {
  return (
    <Link to={to} viewTransition className={`btn btn--${variant} btn--${size} ${className}`} data-cursor-label={cursorLabel}>
      <span>{children}</span>
    </Link>
  );
}

/**
 * Wires label, hint and error to the control via ids, so screen readers
 * announce the hint and the error with the field (ARCH-002 §19–20).
 */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  children: ReactElement<Record<string, unknown>>;
  className?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
        required,
      })
    : children;

  return (
    <div className={`field ${error ? "field--error" : ""} ${className}`}>
      <label htmlFor={id} className="field__label label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {control}
      {hint && (
        // A div, not a p: hints may contain block content (e.g. the password checklist).
        <div id={hintId} className="field__hint">
          {hint}
        </div>
      )}
      {error && (
        <p id={errorId} className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Section header: LABEL ————— meta ◉. The rule draws in when scrolled into view. */
export function SectionRule({
  label,
  meta,
  as: Tag = "h2",
  id,
}: {
  label: string;
  meta?: ReactNode;
  as?: "h1" | "h2" | "h3";
  id?: string;
}) {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`section-rule ${inView ? "is-in" : ""}`}>
      <Tag id={id} className="label label--paper section-rule__label">
        {label}
      </Tag>
      <span className="section-rule__line" aria-hidden="true" />
      {meta !== undefined && <span className="label section-rule__meta">{meta}</span>}
      <OrbitMark size={14} />
    </div>
  );
}

export function Readout({ label, value, tone }: { label: string; value: ReactNode; tone?: "signal" | "flare" | "muted" }) {
  return (
    <div className="readout">
      <dt className="label">{label}</dt>
      <dd className={`readout__value num ${tone ? tone : ""}`}>{value}</dd>
    </div>
  );
}

export function Chip({
  pressed,
  onToggle,
  children,
}: {
  pressed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`chip ${pressed ? "chip--on" : ""}`} aria-pressed={pressed} onClick={onToggle}>
      <span className="chip__dot" aria-hidden="true" />
      {children}
    </button>
  );
}

export function Skeleton({ lines = 3, height }: { lines?: number; height?: number }) {
  if (height) return <div className="skeleton" style={{ height }} aria-hidden="true" />;
  return (
    <div className="stack" style={{ gap: 10 }} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" style={{ width: `${92 - i * 14}%` }} />
      ))}
    </div>
  );
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <OrbitMark size={18} spinning />
      <span className="label">{label}…</span>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <OrbitMark size={28} />
      <p className="empty-state__title display display-m">{title}</p>
      {body && <p className="muted">{body}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <p className="label flare">Couldn’t load</p>
      <p>{message}</p>
      {onRetry && (
        <Button variant="ghost" size="s" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: ReactNode }) {
  return (
    <div className={`notice notice--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

/**
 * Native <dialog> with showModal(): the browser supplies focus trapping,
 * Escape-to-close, inert background and focus return.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { setPaused } = useSmoothScroll();

  useEffect(() => {
    if (!open) return;
    setPaused(true);
    return () => setPaused(false);
  }, [open, setPaused]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? "dialog--wide" : ""}`}
      aria-labelledby={titleId}
      data-lenis-prevent
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog__inner">
        <header className="dialog__header">
          <h2 id={titleId} className="display display-m">
            {title}
          </h2>
          <button type="button" className="dialog__close" onClick={onClose} aria-label="Close dialog">
            <span aria-hidden="true">×</span>
          </button>
        </header>
        {open && children}
      </div>
    </dialog>
  );
}
