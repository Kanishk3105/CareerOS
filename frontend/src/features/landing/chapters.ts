/**
 * The CareerOS journey, one source for the landing copy, the chapter
 * rail and the 3D stage. Every chapter states honestly whether it is
 * live today — the story never claims a capability that isn't built.
 */
export type ChapterStatus = "Live" | "Partial" | "In development" | "Next";

export interface Chapter {
  id: string;
  label: string;
  title: string;
  body: string;
  facts: string[];
  status: ChapterStatus;
  /** Rendered inside the horizontal "career record" track rather than as its own vertical section. */
  track?: boolean;
}

export const CHAPTERS: Chapter[] = [
  {
    id: "career",
    label: "Career",
    title: "Your career, held in one orbit.",
    body: "CareerOS keeps your profile, your long-term memory and every application in one system — and shows you what needs doing next.",
    facts: [],
    status: "Live",
  },
  {
    id: "education",
    label: "Education",
    title: "Where you learned.",
    body: "Degrees, fields and dates, kept in your master profile — the first layer every other part of CareerOS builds on.",
    facts: ["Institution, degree, field and dates", "Counted in profile completeness"],
    status: "Live",
    track: true,
  },
  {
    id: "experience",
    label: "Experience",
    title: "What you’ve done.",
    body: "Every role on one timeline: organisation, title, dates, current or past. One record instead of five out-of-date CVs.",
    facts: ["Roles on a single dated timeline", "Read by matching and your dashboard"],
    status: "Live",
    track: true,
  },
  {
    id: "skills",
    label: "Skills",
    title: "What you can do.",
    body: "The skills you name are the skills matching measures against. Nothing is inferred behind your back.",
    facts: ["Named by you, used for matching", "Visible, editable, never guessed"],
    status: "Live",
    track: true,
  },
  {
    id: "projects",
    label: "Projects",
    title: "What you’ve built.",
    body: "Today, projects live in Career Memory as dated achievements with provenance. A dedicated project record is on the way.",
    facts: ["Captured as achievements in memory", "Dedicated project records in development"],
    status: "Partial",
    track: true,
  },
  {
    id: "memory",
    label: "Career memory",
    title: "It remembers, so you don’t have to.",
    body: "Goals, decisions and hard-won facts, kept as small dated memories. Each records where it came from and who may use it. Editing never erases what came before.",
    facts: ["Provenance on every fact", "Private by default — you choose what matching may use"],
    status: "Live",
  },
  {
    id: "universe",
    label: "Job universe",
    title: "A universe of roles, in view.",
    body: "Browse the job catalog as one searchable field of opportunities. Connecting outside job boards is the next step.",
    facts: ["Searchable catalog of active postings", "External job sources in development"],
    status: "Partial",
  },
  {
    id: "matching",
    label: "Job matching",
    title: "See why a role fits — and where it doesn’t.",
    body: "Matching explains itself: the requirements you meet, the ones you don’t, and how sure it is. The same inputs always give the same answer.",
    facts: ["Matched and missing requirements, side by side", "Deterministic, with full provenance"],
    status: "Live",
  },
  {
    id: "agent",
    label: "AI agent",
    title: "An agent that works for you — with your say-so.",
    body: "The CareerOS agent will draft follow-ups, flag deadlines and prepare applications. Nothing it proposes happens until you approve it.",
    facts: ["Every proposed action waits for approval", "Activity trail of everything done on your behalf"],
    status: "In development",
  },
  {
    id: "applications",
    label: "Applications",
    title: "Every application, in orbit.",
    body: "Each application sits on the ring for its stage — the closer to the centre, the closer to an offer. Deadlines surface before they’re missed.",
    facts: ["Ten lifecycle stages with enforced transitions", "Deadlines, follow-ups and an append-only timeline"],
    status: "Live",
  },
  {
    id: "interviews",
    label: "Interviews",
    title: "Closer in, where it counts.",
    body: "Interview stages and dates are tracked on every application today. A dedicated preparation workspace is being built.",
    facts: ["Interview stages, dates and outcomes tracked", "Preparation workspace in development"],
    status: "Partial",
  },
  {
    id: "analytics",
    label: "Analytics",
    title: "Your search, measured honestly.",
    body: "Response, interview and offer rates from your own history — never predictions dressed up as facts.",
    facts: ["Rates from real outcomes only", "Funnel, stages and monthly activity"],
    status: "Live",
  },
  {
    id: "future",
    label: "Future",
    title: "Built for the whole career, not one search.",
    body: "Resumes, cover letters, interview practice and a career coach are next — all reading from the same record you start today.",
    facts: ["One record, many tools", "Yours to keep, export and delete"],
    status: "Next",
  },
];

export const TRACK_CHAPTERS = CHAPTERS.filter((c) => c.track);
export const FLOW_CHAPTERS = CHAPTERS.filter((c) => !c.track && c.id !== "career");
