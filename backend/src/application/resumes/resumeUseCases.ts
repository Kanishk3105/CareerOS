import { createHash } from "node:crypto";
import { Resume, ResumeUsage } from "../../domain/resumes/types";
import { ConflictError, NotFoundError, ValidationError } from "../../common/errors";
import { ResumeRepository } from "../../repositories/resumes/types";
import { AuditEventRepository } from "../../repositories/auth/types";
import { writeAudit } from "../auth/audit";
import { detectResumeFileType, MAX_RESUME_BYTES, MIME_TYPES, sanitizeFileName } from "../../services/resumes/fileType";
import { extractResumeText } from "../../services/resumes/textExtraction";
import { parseResume } from "../../services/resumes/resumeParser";

export interface ResumeDeps {
  resumeRepository: ResumeRepository;
  auditEventRepository: AuditEventRepository;
  clock: () => Date;
  idGenerator: () => string;
}

/** What the API returns for a resume: never the raw file, and the text only on the detail view. */
export type ResumeView = Omit<Resume, "text" | "userId" | "deletedAt"> & { usedByCount: number };

export function toView(resume: Resume, usedByCount: number): ResumeView {
  const { text: _text, userId: _userId, deletedAt: _deletedAt, ...rest } = resume;
  return { ...rest, usedByCount };
}

/** Same 404 for missing, deleted and someone else's resume (no id probing). */
export async function loadOwnedResume(deps: ResumeDeps, userId: string, resumeId: string): Promise<Resume> {
  const resume = await deps.resumeRepository.findById(resumeId);
  if (!resume || resume.userId !== userId || resume.deletedAt !== null) throw new NotFoundError("Resume not found");
  return resume;
}

async function audit(deps: ResumeDeps, eventType: string, userId: string, metadata: Record<string, unknown>) {
  await writeAudit(deps.auditEventRepository, deps.idGenerator, deps.clock, { eventType, userId, outcome: "success", metadata });
}

const MAX_RESUMES_PER_USER = 20;

/**
 * Stores an uploaded resume and reads it. The file type comes from the
 * bytes; the first resume (or `makePrimary`) becomes the primary one used
 * for applications. Uploading the exact same file twice is refused with
 * the existing id so the client can open it instead.
 */
export class UploadResumeUseCase {
  constructor(private readonly deps: ResumeDeps) {}

  async execute(userId: string, input: { bytes: Buffer; fileName?: string | undefined; label?: string | undefined; makePrimary?: boolean }): Promise<ResumeView> {
    const { bytes } = input;
    if (bytes.length > MAX_RESUME_BYTES) throw new ValidationError("Resumes must be 5 MB or smaller.");
    const detected = detectResumeFileType(bytes);
    if (!detected.ok) throw new ValidationError(detected.reason);

    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const duplicate = await this.deps.resumeRepository.findLiveBySha(userId, sha256);
    if (duplicate) throw new ConflictError("You've already uploaded this file", { existingResumeId: duplicate.id });

    const existing = await this.deps.resumeRepository.listByUser(userId);
    if (existing.length >= MAX_RESUMES_PER_USER) throw new ValidationError(`You can keep up to ${MAX_RESUMES_PER_USER} resumes. Delete an old one first.`);

    const now = this.deps.clock();
    const { text, error } = await extractResumeText(bytes, detected.type);
    const extractionStatus = error ? "FAILED" : text.length < 20 ? "NO_TEXT" : "EXTRACTED";
    const extraction = extractionStatus === "EXTRACTED" ? parseResume(text, now) : null;
    const fileName = sanitizeFileName(input.fileName, detected.type);
    const label = input.label?.trim().slice(0, 80) || fileName.replace(/\.[a-z0-9]+$/i, "");

    const resume: Resume = {
      id: this.deps.idGenerator(),
      userId,
      label,
      fileName,
      fileType: detected.type,
      mimeType: MIME_TYPES[detected.type],
      sizeBytes: bytes.length,
      sha256,
      isPrimary: existing.length === 0 || input.makePrimary === true,
      extractionStatus,
      extraction,
      text: extractionStatus === "EXTRACTED" ? text : null,
      reviewStatus: "PENDING",
      appliedToProfileAt: null,
      version: 1,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deletedAt: null,
    };
    await this.deps.resumeRepository.create(resume, bytes);
    await audit(this.deps, "RESUME_UPLOADED", userId, { resumeId: resume.id, fileType: resume.fileType, extractionStatus, sizeBytes: bytes.length });
    return toView(resume, 0);
  }
}

export class ListResumesUseCase {
  constructor(private readonly deps: ResumeDeps) {}

  async execute(userId: string): Promise<ResumeView[]> {
    const [resumes, counts] = await Promise.all([this.deps.resumeRepository.listByUser(userId), this.deps.resumeRepository.usageCounts(userId)]);
    return resumes.map((r) => toView(r, counts.get(r.id) ?? 0));
  }
}

export class GetResumeUseCase {
  constructor(private readonly deps: ResumeDeps) {}

  async execute(userId: string, resumeId: string): Promise<{ resume: ResumeView; text: string | null; usedBy: ResumeUsage[] }> {
    const resume = await loadOwnedResume(this.deps, userId, resumeId);
    const usedBy = await this.deps.resumeRepository.usage(userId, resumeId);
    return { resume: toView(resume, usedBy.length), text: resume.text, usedBy };
  }
}

export class GetResumeFileUseCase {
  constructor(private readonly deps: ResumeDeps) {}

  async execute(userId: string, resumeId: string): Promise<{ resume: Resume; content: Buffer }> {
    const resume = await loadOwnedResume(this.deps, userId, resumeId);
    const content = await this.deps.resumeRepository.readFile(resumeId);
    if (!content) throw new NotFoundError("Resume not found");
    return { resume, content };
  }
}

/** Rename, or make this the primary resume. */
export class UpdateResumeUseCase {
  constructor(private readonly deps: ResumeDeps) {}

  async execute(userId: string, resumeId: string, input: unknown): Promise<ResumeView> {
    const body = (input ?? {}) as Record<string, unknown>;
    const unknownKeys = Object.keys(body).filter((k) => !["label", "isPrimary", "version"].includes(k));
    if (unknownKeys.length) throw new ValidationError(`Unknown fields: ${unknownKeys.join(", ")}`);
    if (typeof body.version !== "number") throw new ValidationError("version is required");
    if (body.label !== undefined && (typeof body.label !== "string" || !body.label.trim() || body.label.length > 80)) {
      throw new ValidationError("label must be 1–80 characters");
    }
    if (body.isPrimary !== undefined && body.isPrimary !== true) {
      throw new ValidationError("isPrimary can only be set to true; make another resume primary instead");
    }

    const resume = await loadOwnedResume(this.deps, userId, resumeId);
    if (resume.version !== body.version) throw new ConflictError("This resume changed since you loaded it", { currentVersion: resume.version });
    const updated: Resume = {
      ...resume,
      label: typeof body.label === "string" ? body.label.trim() : resume.label,
      isPrimary: body.isPrimary === true ? true : resume.isPrimary,
      version: resume.version + 1,
      updatedAt: this.deps.clock().toISOString(),
    };
    if (!(await this.deps.resumeRepository.update(updated, resume.version))) {
      throw new ConflictError("This resume changed since you loaded it", { currentVersion: resume.version });
    }
    await audit(this.deps, "RESUME_UPDATED", userId, { resumeId, fields: Object.keys(body).filter((k) => k !== "version") });
    const usedBy = await this.deps.resumeRepository.usage(userId, resumeId);
    return toView(updated, usedBy.length);
  }
}

export class DeleteResumeUseCase {
  constructor(private readonly deps: ResumeDeps) {}

  async execute(userId: string, resumeId: string): Promise<void> {
    const resume = await loadOwnedResume(this.deps, userId, resumeId);
    await this.deps.resumeRepository.delete(resume, this.deps.clock().toISOString());
    await audit(this.deps, "RESUME_DELETED", userId, { resumeId });
  }
}
