import { ResumeFileType } from "../../domain/resumes/types";
import { readZipEntry } from "./zip";

const XML_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : "";
    }
    return XML_ENTITIES[code.toLowerCase()] ?? "";
  });
}

/** WordprocessingML → plain text, one paragraph per line. */
export function docxXmlToText(xml: string): string {
  const out: string[] = [];
  // Text runs, tabs, line breaks and paragraph ends — everything else is layout.
  for (const m of xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br[^>]*\/>|<\/w:p>/g)) {
    if (m[1] !== undefined) out.push(decodeXml(m[1]));
    else out.push(m[0] === "<w:tab/>" ? "\t" : "\n");
  }
  return out.join("");
}

async function pdfToText(bytes: Buffer): Promise<string> {
  // unpdf ships a serverless pdf.js build (no canvas, no workers).
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  try {
    const { text } = await extractText(pdf, { mergePages: false });
    return (text as string[]).join("\n");
  } finally {
    await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
  }
}

export interface TextExtractionResult {
  text: string;
  error: string | null;
}

/** Reads the text layer of an already type-checked resume file. */
export async function extractResumeText(bytes: Buffer, type: ResumeFileType): Promise<TextExtractionResult> {
  try {
    let text: string;
    if (type === "PDF") {
      text = await pdfToText(bytes);
    } else if (type === "DOCX") {
      const xml = readZipEntry(bytes, "word/document.xml");
      if (!xml) return { text: "", error: "The Word document couldn't be opened." };
      text = docxXmlToText(xml.toString("utf8"));
    } else {
      text = bytes.toString("utf8").replace(/^﻿/, "");
    }
    return { text: normalizeText(text), error: null };
  } catch {
    return { text: "", error: "The file couldn't be read. It may be damaged or password-protected." };
  }
}

export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[   ]/g, " ")
    .replace(/[ \t]+/g, (m) => (m.includes("\t") ? "\t" : " "))
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
