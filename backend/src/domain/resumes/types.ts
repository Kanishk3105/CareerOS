/**
 * Resume module (PRD resume management; feeds User Profile, matching and
 * Easy Apply). A resume is a user-owned file plus what CareerOS could read
 * from it. Extraction is deterministic and evidence-backed: every value
 * carries the line of the resume it came from, and nothing reaches the
 * profile until the user has reviewed it (apply step).
 */

export type ResumeFileType = "PDF" | "DOCX" | "TXT";

/** EXTRACTED: text was read. NO_TEXT: the file has no text layer (e.g. a scanned PDF). FAILED: the file could not be read. */
export type ResumeExtractionStatus = "EXTRACTED" | "NO_TEXT" | "FAILED";

/** PENDING: waiting for the user to review. APPLIED: the user reviewed it and saved values to their profile. */
export type ResumeReviewStatus = "PENDING" | "APPLIED";

export interface Evidence {
  /** The resume line the value was read from, verbatim (trimmed). */
  evidence: string;
}

export interface ExtractedValue<T> extends Evidence {
  value: T;
}

export interface ExtractedExperience extends Evidence {
  role: string | null;
  organization: string | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  bullets: string[];
  /** The parser couldn't tell which part was the role and which the employer. */
  uncertain: boolean;
}

export interface ExtractedEducation extends Evidence {
  institution: string | null;
  degree: string | null;
  fieldOfStudy: string | null;
  startDate: string | null;
  completionDate: string | null;
}

export interface ExtractedProject extends Evidence {
  name: string;
  description: string | null;
  url: string | null;
  technologies: string[];
}

export interface ResumeExtraction {
  parserVersion: string;
  name: ExtractedValue<string> | null;
  headline: ExtractedValue<string> | null;
  email: ExtractedValue<string> | null;
  phone: ExtractedValue<string> | null;
  location: ExtractedValue<string> | null;
  links: {
    linkedin: ExtractedValue<string> | null;
    github: ExtractedValue<string> | null;
    portfolio: ExtractedValue<string> | null;
  };
  summary: ExtractedValue<string> | null;
  skills: Array<ExtractedValue<string>>;
  experience: ExtractedExperience[];
  education: ExtractedEducation[];
  projects: ExtractedProject[];
  certifications: Array<ExtractedValue<string>>;
  achievements: Array<ExtractedValue<string>>;
  /** Derived from the date ranges in `experience` (overlaps merged); null when there are none. */
  yearsOfExperience: number | null;
  sectionsFound: string[];
  warnings: string[];
}

export interface Resume {
  id: string;
  userId: string;
  label: string;
  fileName: string;
  fileType: ResumeFileType;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  isPrimary: boolean;
  extractionStatus: ResumeExtractionStatus;
  extraction: ResumeExtraction | null;
  text: string | null;
  reviewStatus: ResumeReviewStatus;
  appliedToProfileAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** An application that recorded this resume in its documents. */
export interface ResumeUsage {
  applicationId: string;
  companyName: string | null;
  jobTitle: string | null;
  status: string;
  appliedAt: string | null;
}
