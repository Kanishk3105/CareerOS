import {
  ExtractedEducation,
  ExtractedExperience,
  ExtractedProject,
  ExtractedValue,
  ResumeExtraction,
} from "../../domain/resumes/types";
import { canonicalSkill, skillsMentionedIn } from "./skillVocabulary";

export const RESUME_PARSER_VERSION = "resume-parser-v1";

type Section = "SUMMARY" | "EXPERIENCE" | "EDUCATION" | "SKILLS" | "PROJECTS" | "CERTIFICATIONS" | "ACHIEVEMENTS" | "OTHER";

const HEADINGS: Array<[Section, string[]]> = [
  ["SUMMARY", ["summary", "professional summary", "profile", "about", "about me", "objective", "career objective", "overview"]],
  [
    "EXPERIENCE",
    ["experience", "work experience", "professional experience", "employment", "employment history", "work history", "career history", "relevant experience"],
  ],
  ["EDUCATION", ["education", "academic background", "academics", "education and training", "qualifications"]],
  ["SKILLS", ["skills", "technical skills", "core skills", "key skills", "technologies", "tech stack", "competencies", "core competencies", "tools", "skills & tools", "skills and tools", "languages & tools"]],
  ["PROJECTS", ["projects", "personal projects", "selected projects", "side projects", "key projects", "academic projects", "open source"]],
  ["CERTIFICATIONS", ["certifications", "certificates", "licenses & certifications", "licenses and certifications", "certifications & licenses"]],
  ["ACHIEVEMENTS", ["achievements", "awards", "honors", "honours", "awards & honors", "awards and honors", "accomplishments", "publications", "awards & achievements"]],
  ["OTHER", ["interests", "hobbies", "references", "volunteering", "volunteer experience", "languages", "activities", "leadership"]],
];

const HEADING_LOOKUP = new Map<string, Section>();
for (const [section, names] of HEADINGS) for (const name of names) HEADING_LOOKUP.set(name, section);

function headingOf(line: string): Section | null {
  const key = line
    .replace(/[:\-–—_|•·]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (key.length === 0 || key.length > 40) return null;
  return HEADING_LOOKUP.get(key) ?? null;
}

const BULLET = /^[•●▪‣◦·\-–—*>✓]\s*/;
const isBullet = (line: string) => BULLET.test(line);
const stripBullet = (line: string) => line.replace(BULLET, "").trim();

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?\d[\d\s().-]{6,}\d)/g;
const URL = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s|,;)]*)?/gi;

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DATE = `(?:${MONTH}\\s+\\d{4}|\\d{1,2}[/.]\\d{4}|\\d{4})`;
const END = `(?:${DATE}|present|current|now|today|ongoing)`;
const RANGE = new RegExp(`(${DATE})\\s*(?:-|–|—|to|until)\\s*(${END})`, "i");
const SINGLE_YEAR = /\b(19[5-9]\d|20\d{2})\b/g;

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** "Mar 2021" → "2021-03", "03/2021" → "2021-03", "2021" → "2021". Null for present/unknown. */
export function toIsoMonth(raw: string): string | null {
  const text = raw.trim().toLowerCase();
  const named = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(text);
  if (named) {
    const month = MONTHS[named[1]!];
    return month ? `${named[2]}-${String(month).padStart(2, "0")}` : named[2]!;
  }
  const numeric = /^(\d{1,2})[/.](\d{4})$/.exec(text);
  if (numeric) {
    const month = Number(numeric[1]);
    return month >= 1 && month <= 12 ? `${numeric[2]}-${String(month).padStart(2, "0")}` : numeric[2]!;
  }
  return /^\d{4}$/.test(text) ? text : null;
}

const isPresent = (raw: string) => /^(present|current|now|today|ongoing)$/i.test(raw.trim());

const ROLE_WORDS =
  /\b(engineer|developer|programmer|manager|intern|analyst|scientist|designer|lead|architect|consultant|director|specialist|researcher|administrator|head|officer|associate|coordinator|founder|co-founder|cto|ceo|vp|president|technician|writer|editor|assistant|advisor|strategist|owner|fellow|instructor|teacher|professor|sre|devops|product|recruiter|operator|contractor|freelancer)\b/i;
const INSTITUTION_WORDS = /\b(university|college|institute|school|academy|polytechnic|universit[éa]|iit|nit|mit|conservatory|bootcamp)\b/i;
const DEGREE_WORDS =
  /\b(bachelor|master|ph\.?\s?d|doctor(?:ate)?|associate(?:'s)? degree|diploma|mba|b\.?\s?s\.?c?|m\.?\s?s\.?c?|b\.?\s?a\.?|m\.?\s?a\.?|b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?|m\.?\s?e\.?|b\.?\s?eng|m\.?\s?eng|bca|mca|high school|certificate in)\b/i;

function value(v: string, evidence: string): ExtractedValue<string> {
  return { value: v, evidence: evidence.trim() };
}

/** Splits "a | b • c" style header lines into parts. */
function parts(line: string): string[] {
  return line
    .split(/\s*[|•·●▪]\s*|\s{2,}|\t/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.replace(/[.,;:]+$/, "");
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function splitHeader(text: string): { role: string | null; organization: string | null; uncertain: boolean } {
  const cleaned = text.replace(/[,|–—-]+\s*$/, "").trim();
  if (!cleaned) return { role: null, organization: null, uncertain: true };
  const at = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(cleaned);
  if (at) return { role: at[1]!.trim(), organization: at[2]!.trim(), uncertain: false };
  const pieces = cleaned
    .split(/\s*(?:\||–|—|\s-\s|,)\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (pieces.length === 1) {
    return ROLE_WORDS.test(pieces[0]!)
      ? { role: pieces[0]!, organization: null, uncertain: false }
      : { role: null, organization: pieces[0]!, uncertain: true };
  }
  const [a, b] = [pieces[0]!, pieces[1]!];
  const aRole = ROLE_WORDS.test(a);
  const bRole = ROLE_WORDS.test(b);
  if (aRole && !bRole) return { role: a, organization: b, uncertain: false };
  if (bRole && !aRole) return { role: b, organization: a, uncertain: false };
  return { role: a, organization: b, uncertain: true };
}

interface Block {
  section: Section;
  lines: string[];
}

function splitSections(lines: string[]): { top: string[]; blocks: Block[] } {
  const top: string[] = [];
  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of lines) {
    const heading = headingOf(line);
    if (heading) {
      current = { section: heading, lines: [] };
      blocks.push(current);
      continue;
    }
    if (current) current.lines.push(line);
    else top.push(line);
  }
  return { top, blocks };
}

function linesOf(blocks: Block[], section: Section): string[] {
  return blocks.filter((b) => b.section === section).flatMap((b) => b.lines);
}

function parseExperience(lines: string[]): ExtractedExperience[] {
  const entries: ExtractedExperience[] = [];
  let header: string[] = [];
  let current: ExtractedExperience | null = null;

  for (const line of lines) {
    if (!line) continue;
    const range = RANGE.exec(line);
    if (range) {
      const rest = line.replace(range[0], "").replace(/[()[\]]/g, "").trim();
      const headerText = [...header, rest].filter(Boolean);
      // Header lines sit above the dates: "Role", "Company" or "Role | Company".
      const split = splitHeader(headerText.length > 1 ? `${headerText[0]} | ${headerText.slice(1).join(" ")}` : headerText[0] ?? "");
      current = {
        role: split.role,
        organization: split.organization,
        startDate: toIsoMonth(range[1]!),
        endDate: isPresent(range[2]!) ? null : toIsoMonth(range[2]!),
        current: isPresent(range[2]!),
        bullets: [],
        uncertain: split.uncertain,
        evidence: [...header, line].join(" / "),
      };
      entries.push(current);
      header = [];
      continue;
    }
    if (isBullet(line) && current) {
      current.bullets.push(stripBullet(line));
    } else if (current && current.bullets.length > 0 && !ROLE_WORDS.test(line) && line.length > 60) {
      // A wrapped bullet continues the previous one.
      current.bullets[current.bullets.length - 1] += ` ${line}`;
    } else {
      header.push(line);
      if (header.length > 2) header.shift();
    }
  }
  return entries.slice(0, 20);
}

function parseEducation(lines: string[]): ExtractedEducation[] {
  const entries: ExtractedEducation[] = [];
  let current: ExtractedEducation | null = null;
  for (const raw of lines) {
    const line = stripBullet(raw);
    if (!line) continue;
    const isInstitution = INSTITUTION_WORDS.test(line);
    const isDegree = DEGREE_WORDS.test(line);
    if (!isInstitution && !isDegree && !SINGLE_YEAR.test(line)) {
      SINGLE_YEAR.lastIndex = 0;
      continue;
    }
    SINGLE_YEAR.lastIndex = 0;
    const startsNew = !current || (isInstitution && current.institution !== null) || (isDegree && current.degree !== null && !isInstitution);
    if (startsNew) {
      current = { institution: null, degree: null, fieldOfStudy: null, startDate: null, completionDate: null, evidence: "" };
      entries.push(current);
    }
    const entry = current!;
    entry.evidence = entry.evidence ? `${entry.evidence} / ${line}` : line;
    const range = RANGE.exec(line);
    const withoutDates = line.replace(range?.[0] ?? "", "").replace(/[()]/g, "").trim();
    if (range) {
      entry.startDate = toIsoMonth(range[1]!);
      entry.completionDate = isPresent(range[2]!) ? null : toIsoMonth(range[2]!);
    } else {
      const years = [...line.matchAll(SINGLE_YEAR)].map((m) => m[1]!);
      if (years.length === 1 && !entry.completionDate) entry.completionDate = years[0]!;
    }
    for (const rawPiece of withoutDates.split(/\s*(?:\||,\s(?=[A-Z])|–|—|\s-\s)\s*/)) {
      const piece = rawPiece.replace(/[,;:]+$/, "").trim();
      if (!piece) continue;
      if (!entry.institution && INSTITUTION_WORDS.test(piece)) entry.institution = piece.trim();
      else if (!entry.degree && DEGREE_WORDS.test(piece)) {
        const field = /\b(?:in|of)\s+(.+)$/i.exec(piece);
        entry.degree = piece.trim();
        if (field) entry.fieldOfStudy = field[1]!.trim();
      }
    }
  }
  return entries.filter((e) => e.institution || e.degree).slice(0, 10);
}

function parseSkillsSection(lines: string[]): Array<ExtractedValue<string>> {
  const out: Array<ExtractedValue<string>> = [];
  for (const raw of lines) {
    const line = stripBullet(raw);
    // "Languages: Go, Python" → drop the label.
    const body = /^[A-Za-z &/]{2,30}:\s*(.+)$/.exec(line)?.[1] ?? line;
    for (const piece of body.split(/\s*(?:,|;|\||•|·|●|\t|\s\/\s)\s*/)) {
      const term = piece.replace(/\(.*?\)/g, "").replace(/\.$/, "").trim();
      if (term.length < 1 || term.length > 40 || term.split(/\s+/).length > 4) continue;
      if (/^(and|etc|others?)$/i.test(term)) continue;
      out.push(value(canonicalSkill(term) ?? term, raw));
    }
  }
  return out;
}

function parseProjects(lines: string[]): ExtractedProject[] {
  const projects: ExtractedProject[] = [];
  let current: ExtractedProject | null = null;
  for (const line of lines) {
    if (!line) continue;
    const tech = /^(?:tech(?:nologies)?|stack|built with|tools)\s*:\s*(.+)$/i.exec(stripBullet(line));
    if (current && tech) {
      for (const t of tech[1]!.split(/\s*[,|;]\s*/)) {
        const name = canonicalSkill(t) ?? t.trim();
        if (name && !current.technologies.includes(name)) current.technologies.push(name);
      }
      current.evidence += ` / ${line}`;
      continue;
    }
    if (!isBullet(line) || !current) {
      const [namePart, ...descParts] = line.split(/\s(?:–|—|-|\|)\s|:\s/);
      current = { name: (namePart ?? line).trim().slice(0, 120), description: descParts.join(" — ").trim() || null, url: null, technologies: [], evidence: line };
      projects.push(current);
    } else {
      const bullet = stripBullet(line);
      current.evidence += ` / ${line}`;
      if (/^(https?:\/\/)?\S+\.[a-z]{2,}(\/\S*)?$/i.test(bullet)) {
        current.url ??= normalizeUrl(bullet);
        continue;
      }
      current.description = current.description ? `${current.description} ${bullet}` : bullet;
    }
    const url = line.match(URL)?.find((u) => /[/.]/.test(u) && !EMAIL.test(u));
    if (url && !current.url) current.url = normalizeUrl(url);
    for (const skill of skillsMentionedIn(line)) if (!current.technologies.includes(skill)) current.technologies.push(skill);
  }
  return projects.filter((p) => p.name.length > 1).slice(0, 15);
}

/** Years covered by the date ranges (end month inclusive), overlaps merged, rounded to half years. */
export function yearsFromRanges(entries: ExtractedExperience[], now: Date): number | null {
  const toMonths = (iso: string) => {
    const [y, m] = iso.split("-").map(Number);
    return y! * 12 + ((m ?? 1) - 1);
  };
  const nowMonths = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const spans = entries
    .filter((e) => e.startDate)
    .map((e) => [toMonths(e.startDate!), e.current ? nowMonths + 1 : e.endDate ? toMonths(e.endDate) + (e.endDate.length === 4 ? 12 : 1) : NaN] as const)
    .filter(([s, e]) => Number.isFinite(e) && e >= s && s <= nowMonths)
    .sort((a, b) => a[0] - b[0]);
  if (spans.length === 0) return null;
  let total = 0;
  let [start, end] = spans[0]!;
  for (const [s, e] of spans.slice(1)) {
    if (s <= end) end = Math.max(end, e);
    else {
      total += end - start;
      [start, end] = [s, e];
    }
  }
  total += end - start;
  return Math.round((total / 12) * 2) / 2;
}

/**
 * Reads structured career data out of resume text. Deterministic: the
 * same text always yields the same result, and every value is quoted
 * from the text (`evidence`) — nothing is inferred beyond the dates
 * arithmetic in `yearsOfExperience`.
 */
export function parseResume(text: string, now: Date): ResumeExtraction {
  const lines = text.split("\n").map((l) => l.trim());
  const { top, blocks } = splitSections(lines);
  const warnings: string[] = [];
  const nonEmptyTop = top.filter(Boolean);

  const email = (() => {
    for (const line of lines) {
      const m = EMAIL.exec(line);
      if (m) return value(m[0], line);
    }
    return null;
  })();

  const phone = (() => {
    for (const line of lines.slice(0, 15)) {
      for (const m of line.matchAll(PHONE)) {
        const digits = m[0].replace(/\D/g, "");
        // Skip date ranges like "2019 - 2021" and bare years.
        if (digits.length >= 7 && digits.length <= 15 && !RANGE.test(m[0])) return value(m[0].trim(), line);
      }
    }
    return null;
  })();

  const links = { linkedin: null as ExtractedValue<string> | null, github: null as ExtractedValue<string> | null, portfolio: null as ExtractedValue<string> | null };
  for (const line of lines) {
    for (const raw of line.match(URL) ?? []) {
      if (EMAIL.test(line) && line.includes(`@${raw}`)) continue;
      const lower = raw.toLowerCase();
      if (/linkedin\.com\/(in|pub)\//.test(lower)) links.linkedin ??= value(normalizeUrl(raw), line);
      else if (/github\.com\/[\w-]+/.test(lower)) links.github ??= value(normalizeUrl(raw), line);
      else if (!links.portfolio && nonEmptyTop.includes(line) && /\.(dev|io|me|com|net|org|app|site|page|xyz|ai)(\/|$)/.test(lower) && !/linkedin|github|gmail|outlook|yahoo|hotmail/.test(lower)) {
        links.portfolio = value(normalizeUrl(raw), line);
      }
    }
  }

  // Name: the first short line at the top made only of name-like words.
  let nameIndex = -1;
  const name = (() => {
    for (let i = 0; i < Math.min(nonEmptyTop.length, 5); i++) {
      const line = nonEmptyTop[i]!;
      const words = line.split(/\s+/);
      if (words.length >= 2 && words.length <= 4 && /^[\p{L}][\p{L}.'’-]*(\s[\p{L}][\p{L}.'’-]*){1,3}$/u.test(line) && !ROLE_WORDS.test(line)) {
        nameIndex = i;
        const titled = line === line.toUpperCase() ? line.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase()) : line;
        return value(titled, line);
      }
    }
    return null;
  })();

  const headline = (() => {
    const start = nameIndex >= 0 ? nameIndex + 1 : 0;
    for (const line of nonEmptyTop.slice(start, start + 3)) {
      if (EMAIL.test(line) || line.match(PHONE) || line.length > 90) continue;
      const first = parts(line)[0] ?? line;
      if (ROLE_WORDS.test(first)) return value(first, line);
    }
    return null;
  })();

  const location = (() => {
    for (const line of nonEmptyTop.slice(0, 6)) {
      for (const part of parts(line)) {
        if (EMAIL.test(part) || /\d{3}/.test(part) || /https?:|www\.|\.com/i.test(part)) continue;
        if (/^[\p{Lu}][\p{L} .'-]+,\s?[\p{Lu}][\p{L} .'-]+$/u.test(part) && part.length <= 50 && !ROLE_WORDS.test(part)) return value(part, line);
        if (/^remote$/i.test(part)) return value("Remote", line);
      }
    }
    return null;
  })();

  const summaryLines = linesOf(blocks, "SUMMARY").filter(Boolean);
  const summary = summaryLines.length > 0 ? value(summaryLines.join(" ").slice(0, 2000), summaryLines[0]!) : null;

  const experience = parseExperience(linesOf(blocks, "EXPERIENCE"));
  const education = parseEducation(linesOf(blocks, "EDUCATION"));
  const projects = parseProjects(linesOf(blocks, "PROJECTS"));
  const certifications = linesOf(blocks, "CERTIFICATIONS")
    .filter(Boolean)
    .map((line) =>
      value(
        stripBullet(line)
          .replace(RANGE, "")
          .replace(/[,(]?\s*\b(?:19|20)\d{2}\)?\s*$/, "")
          .replace(/\(\s*\)|[,–—-]\s*$/g, "")
          .trim(),
        line
      )
    )
    .filter((c) => c.value.length > 2)
    .slice(0, 20);
  const achievements = linesOf(blocks, "ACHIEVEMENTS")
    .filter(Boolean)
    .map((line) => value(stripBullet(line), line))
    .filter((a) => a.value.length > 3)
    .slice(0, 20);

  // Skills: the Skills section first, then known skills mentioned anywhere else.
  const skills: Array<ExtractedValue<string>> = [];
  const seen = new Set<string>();
  const addSkill = (s: ExtractedValue<string>) => {
    const key = s.value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    skills.push(s);
  };
  parseSkillsSection(linesOf(blocks, "SKILLS")).forEach(addSkill);
  for (const line of lines) for (const skill of skillsMentionedIn(line)) addSkill(value(skill, line));

  const sectionsFound = [...new Set(blocks.map((b) => b.section).filter((s) => s !== "OTHER"))];
  if (!text.trim()) warnings.push("No text could be read from this file.");
  else {
    if (!sectionsFound.includes("EXPERIENCE")) warnings.push("No Experience section was recognised — add your roles on the profile if they're missing.");
    if (experience.some((e) => e.uncertain)) warnings.push("Some roles and employers may be swapped — check each experience entry.");
    if (!email) warnings.push("No email address was found.");
  }

  return {
    parserVersion: RESUME_PARSER_VERSION,
    name,
    headline,
    email,
    phone,
    location,
    links,
    summary,
    skills: skills.slice(0, 80),
    experience,
    education,
    projects,
    certifications,
    achievements,
    yearsOfExperience: yearsFromRanges(experience, now),
    sectionsFound,
    warnings,
  };
}
