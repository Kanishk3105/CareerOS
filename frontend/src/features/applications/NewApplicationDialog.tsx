import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, Dialog, Field, Notice } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { ApiError, userMessage } from "../../services/api/errors";
import { PRIORITY_LABEL } from "../../utils/format";
import type { ApplicationPriority } from "../../types/api";
import { useCreateApplication } from "./api";
import "./applications.css";

const INITIAL_STATUSES = [
  ["PLANNED", "Planned — not applied yet"],
  ["DRAFT", "Draft — preparing"],
  ["APPLIED", "Applied — already submitted"],
  ["SCREENING", "Screening"],
  ["INTERVIEWING", "Interviewing"],
  ["OFFER", "Offer received"],
] as const;

export function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function NewApplicationDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Track an application" wide>
      <NewApplicationForm onDone={onClose} />
    </Dialog>
  );
}

function NewApplicationForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const create = useCreateApplication();
  const [form, setForm] = useState({
    companyName: "",
    jobTitle: "",
    status: "PLANNED",
    priority: "MEDIUM" as ApplicationPriority,
    workArrangement: "",
    jobLocation: "",
    jobUrl: "",
    tags: "",
    notes: "",
  });
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(allowDuplicate: boolean) {
    setError(null);
    const body: Record<string, unknown> = {
      companyName: form.companyName || undefined,
      jobTitle: form.jobTitle || undefined,
      status: form.status,
      priority: form.priority,
      workArrangement: form.workArrangement || undefined,
      jobLocation: form.jobLocation || undefined,
      jobUrl: form.jobUrl || undefined,
      tags: parseTags(form.tags),
      notes: form.notes || undefined,
    };
    if (allowDuplicate) body.allowDuplicate = true;
    try {
      const created = await create.mutateAsync(body);
      notify(`Tracking ${created.companyName ?? created.jobTitle}.`);
      onDone();
      navigate(`/app/applications/${created.id}`, { viewTransition: true });
    } catch (err) {
      if (err instanceof ApiError && err.kind === "conflict" && typeof err.details?.existingApplicationId === "string") {
        setDuplicateOf(err.details.existingApplicationId);
        return;
      }
      setError(userMessage(err));
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void submit(false);
  }

  const missingIdentity = !form.companyName.trim() && !form.jobTitle.trim();

  return (
    <form className="app-form" onSubmit={onSubmit} noValidate>
      <div className="app-form__grid">
        <Field label="Company" hint="Company or job title is required.">
          <input className="input" value={form.companyName} onChange={set("companyName")} autoFocus />
        </Field>
        <Field label="Job title">
          <input className="input" value={form.jobTitle} onChange={set("jobTitle")} />
        </Field>
        <Field label="Where it stands">
          <select className="input" value={form.status} onChange={set("status")}>
            {INITIAL_STATUSES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select className="input" value={form.priority} onChange={set("priority")}>
            {(Object.keys(PRIORITY_LABEL) as ApplicationPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Work arrangement">
          <select className="input" value={form.workArrangement} onChange={set("workArrangement")}>
            <option value="">Not specified</option>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ONSITE">On-site</option>
          </select>
        </Field>
        <Field label="Location">
          <input className="input" value={form.jobLocation} onChange={set("jobLocation")} />
        </Field>
        <Field label="Job posting URL" className="app-form__wide">
          <input className="input" type="url" inputMode="url" placeholder="https://" value={form.jobUrl} onChange={set("jobUrl")} />
        </Field>
        <Field label="Tags" hint="Comma separated, e.g. Backend, Remote" className="app-form__wide">
          <input className="input" value={form.tags} onChange={set("tags")} />
        </Field>
        <Field label="Private notes" hint="Only you can see these." className="app-form__wide">
          <textarea className="input" value={form.notes} onChange={set("notes")} />
        </Field>
      </div>

      {duplicateOf && (
        <Notice tone="warn">
          You're already tracking this role.{" "}
          <Link to={`/app/applications/${duplicateOf}`} onClick={onDone} viewTransition>
            Open the existing application
          </Link>{" "}
          or{" "}
          <button type="button" className="link-button" onClick={() => void submit(true)}>
            track it again anyway
          </button>
          .
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="app-form__actions">
        <Button type="button" variant="quiet" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="signal" loading={create.isPending} disabled={missingIdentity}>
          Track application
        </Button>
      </div>
    </form>
  );
}
