import { DragEvent, FormEvent, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, Dialog, ErrorState, Notice, OrbitMark, Skeleton } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { api } from "../../services/api/client";
import { ApiError, userMessage } from "../../services/api/errors";
import type { Resume } from "../../types/api";
import { formatDate, relativeTime } from "../../utils/format";
import { formatBytes, useDeleteResume, useResumes, useUpdateResume, useUploadResume } from "./api";
import "./resumes.css";

const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
const MAX_BYTES = 5 * 1024 * 1024;

/** The original file, fetched with the session (it isn't a public URL) and saved locally. */
async function download(resume: Resume) {
  const url = URL.createObjectURL(await api.blob(`/api/v1/resumes/${resume.id}/file`));
  const a = document.createElement("a");
  a.href = url;
  a.download = resume.fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function ResumeDropzone({ onUploaded, compact = false }: { onUploaded?: (resume: Resume) => void; compact?: boolean }) {
  const upload = useUploadResume();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<{ message: string; existingId?: string } | null>(null);

  async function send(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) {
      setError({ message: "Resumes must be 5 MB or smaller." });
      return;
    }
    try {
      const resume = await upload.mutateAsync({ file });
      onUploaded?.(resume);
    } catch (err) {
      const existingId = err instanceof ApiError && typeof err.details?.existingResumeId === "string" ? err.details.existingResumeId : undefined;
      setError({ message: existingId ? "You've already uploaded this exact file." : userMessage(err), existingId });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void send(e.dataTransfer.files[0]);
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      <label
        htmlFor={inputId}
        className={`dropzone ${dragging ? "is-dragging" : ""} ${upload.isPending ? "is-busy" : ""} ${compact ? "dropzone--compact" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        data-cursor-label="Upload"
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPT}
          className="dropzone__input"
          disabled={upload.isPending}
          onChange={(e) => void send(e.target.files?.[0])}
        />
        <span className="dropzone__glyph" aria-hidden="true">
          <OrbitMark size={compact ? 22 : 30} spinning={upload.isPending} />
        </span>
        <span className="dropzone__text">
          <span className="dropzone__title">{upload.isPending ? "Reading your resume…" : dragging ? "Drop it here" : "Upload your resume"}</span>
          <span className="dropzone__hint">PDF, Word (.docx) or text · up to 5 MB · drag it here or choose a file</span>
        </span>
      </label>
      {error && (
        <Notice tone="error">
          {error.message} {error.existingId && <Link to={`/app/profile/resume/${error.existingId}`}>Open it</Link>}
        </Notice>
      )}
    </div>
  );
}

function ResumeRow({ resume }: { resume: Resume }) {
  const update = useUpdateResume();
  const del = useDeleteResume();
  const { notify } = useToast();
  const [renaming, setRenaming] = useState(false);
  const [label, setLabel] = useState(resume.label);
  const [confirming, setConfirming] = useState(false);
  const x = resume.extraction;

  async function rename(e: FormEvent) {
    e.preventDefault();
    try {
      await update.mutateAsync({ id: resume.id, version: resume.version, label: label.trim() });
      setRenaming(false);
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <li className={`resume-row ${resume.isPrimary ? "is-primary" : ""}`}>
      <div className="resume-row__main">
        <span className="resume-row__type num" aria-hidden="true">
          {resume.fileType}
        </span>
        <div className="resume-row__title">
          {renaming ? (
            <form className="row" onSubmit={rename}>
              <label className="visually-hidden" htmlFor={`label-${resume.id}`}>
                Resume name
              </label>
              <input id={`label-${resume.id}`} className="input input--compact" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} autoFocus />
              <Button size="s" type="submit" variant="signal" loading={update.isPending} disabled={!label.trim()}>
                Save
              </Button>
              <Button size="s" type="button" variant="quiet" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
            </form>
          ) : (
            <p className="resume-row__label">
              {resume.label}
              {resume.isPrimary && <span className="label signal resume-row__primary">Primary · used for applications</span>}
            </p>
          )}
          <p className="label">
            {resume.fileName} · {formatBytes(resume.sizeBytes)} · uploaded {formatDate(resume.createdAt)}
          </p>
        </div>
      </div>

      <dl className="resume-row__facts">
        <div>
          <dt className="label">Read</dt>
          <dd>
            {resume.extractionStatus === "EXTRACTED" && x
              ? `${x.skills.length} skills · ${x.experience.length} roles · ${x.education.length} education`
              : resume.extractionStatus === "NO_TEXT"
                ? "No text found (scanned?)"
                : "Couldn't be read"}
          </dd>
        </div>
        <div>
          <dt className="label">Profile</dt>
          <dd>
            {resume.reviewStatus === "APPLIED" ? (
              <span title={formatDate(resume.appliedToProfileAt)}>Reviewed {relativeTime(resume.appliedToProfileAt!)}</span>
            ) : resume.extractionStatus === "EXTRACTED" ? (
              <Link to={`/app/profile/resume/${resume.id}`} viewTransition className="signal">
                Waiting for your review →
              </Link>
            ) : (
              <span className="muted">Nothing to review</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="label">Used in</dt>
          <dd>{resume.usedByCount ? `${resume.usedByCount} application${resume.usedByCount === 1 ? "" : "s"}` : "No applications yet"}</dd>
        </div>
      </dl>

      <div className="resume-row__actions">
        {resume.extractionStatus === "EXTRACTED" && (
          <Link to={`/app/profile/resume/${resume.id}`} viewTransition className="btn btn--ghost btn--s">
            <span>{resume.reviewStatus === "APPLIED" ? "Details" : "Review"}</span>
          </Link>
        )}
        {!resume.isPrimary && (
          <Button size="s" variant="quiet" loading={update.isPending} onClick={() => void update.mutateAsync({ id: resume.id, version: resume.version, isPrimary: true }).then(() => notify(`“${resume.label}” is now your primary resume.`)).catch((err) => notify(userMessage(err), "error"))}>
            Make primary
          </Button>
        )}
        <Button size="s" variant="quiet" onClick={() => void download(resume).catch(() => notify("Couldn't download the file.", "error"))}>
          Download
        </Button>
        <Button size="s" variant="quiet" onClick={() => setRenaming(true)}>
          Rename
        </Button>
        <Button size="s" variant="quiet" onClick={() => setConfirming(true)}>
          Delete
        </Button>
      </div>

      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Delete this resume?">
        <div className="stack" style={{ gap: 20 }}>
          <p className="muted">
            The file is erased from CareerOS. Your profile keeps what you already saved from it
            {resume.usedByCount ? `, and the ${resume.usedByCount} application${resume.usedByCount === 1 ? "" : "s"} that used it keep their record of which resume was sent` : ""}.
          </p>
          <div className="app-form__actions">
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={del.isPending}
              onClick={() =>
                void del
                  .mutateAsync(resume.id)
                  .then(() => notify("Resume deleted."))
                  .catch((err) => notify(userMessage(err), "error"))
              }
            >
              Delete
            </Button>
          </div>
        </div>
      </Dialog>
    </li>
  );
}

/** Resumes on the profile: upload, primary, review status, where each was used. */
export function ResumePanel() {
  const resumes = useResumes();
  const navigate = useNavigate();
  return (
    <div className="resume-panel">
      {resumes.isPending ? (
        <Skeleton lines={3} />
      ) : resumes.isError ? (
        <ErrorState message={userMessage(resumes.error)} onRetry={() => resumes.refetch()} />
      ) : (
        <>
          {resumes.data.length > 0 && (
            <ul className="resume-list">
              {resumes.data.map((r) => (
                <ResumeRow key={r.id} resume={r} />
              ))}
            </ul>
          )}
          <ResumeDropzone
            compact={resumes.data.length > 0}
            onUploaded={(r) => (r.extractionStatus === "EXTRACTED" ? navigate(`/app/profile/resume/${r.id}`, { viewTransition: true }) : undefined)}
          />
          {resumes.data.length > 0 && <p className="muted resume-panel__note">Upload a newer version any time — make it primary and applications use it from then on. Older applications keep a record of the resume they were sent with.</p>}
        </>
      )}
    </div>
  );
}
