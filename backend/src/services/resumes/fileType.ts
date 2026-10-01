import { ResumeFileType } from "../../domain/resumes/types";
import { findZipEntry } from "./zip";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export const MIME_TYPES: Record<ResumeFileType, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  TXT: "text/plain; charset=utf-8",
};

export type FileTypeResult = { ok: true; type: ResumeFileType } | { ok: false; reason: string };

/**
 * Identifies the upload by its bytes, never by the client's file name or
 * Content-Type, so a renamed executable or HTML page is refused.
 */
export function detectResumeFileType(bytes: Buffer): FileTypeResult {
  if (bytes.length === 0) return { ok: false, reason: "The file is empty." };
  if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") return { ok: true, type: "PDF" };
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return findZipEntry(bytes, "word/document.xml")
      ? { ok: true, type: "DOCX" }
      : { ok: false, reason: "This archive isn't a Word document. Upload a PDF, .docx or .txt file." };
  }
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    return { ok: false, reason: "Legacy .doc files aren't supported. Save it as PDF or .docx and upload again." };
  }
  const head = bytes.subarray(0, 8192);
  if (head.includes(0)) {
    return { ok: false, reason: "Unsupported file type. Upload a PDF, .docx or .txt file." };
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, reason: "Text files must be UTF-8 encoded." };
  }
  // Refuse markup disguised as text: it would never be a resume and could be served back later.
  if (/^\s*<(!doctype|html|svg|script|\?xml)/i.test(head.toString("utf8"))) {
    return { ok: false, reason: "Unsupported file type. Upload a PDF, .docx or .txt file." };
  }
  return { ok: true, type: "TXT" };
}

/** Keeps a display-safe base name: no directories, control characters or quotes. */
export function sanitizeFileName(raw: string | undefined, type: ResumeFileType): string {
  const fallback = `resume.${type.toLowerCase()}`;
  if (!raw) return fallback;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // keep the raw header value
  }
  const base = decoded.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "").trim().slice(0, 120);
  return cleaned || fallback;
}
