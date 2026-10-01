import { ContentSource, InterviewType, PrepTopic, TopicKind } from "../../domain/interviews/types";
import { canonicalSkill } from "../resumes/skillVocabulary";

/**
 * Builds an interview preparation plan from what CareerOS actually knows:
 * the posting's listed skills, the user's own roles and projects, and the
 * interview type. Questions come from a fixed, curated bank (system-
 * provided) or are phrased around the user's real profile entries — no
 * fact about the user or the company is invented. Deterministic: the same
 * context always yields the same plan.
 */

export interface PlanContext {
  company: string;
  role: string;
  interviewType: InterviewType;
  requiredSkills: string[];
  preferredSkills: string[];
  profile: {
    skills: string[];
    experience: Array<{ role: string; organization: string }>;
    projects: Array<{ name: string }>;
    achievements: string[];
  } | null;
}

export interface PlannedQuestion {
  topicKey: string;
  text: string;
  source: ContentSource;
  hint: string | null;
}

const BEHAVIORAL = [
  "Tell me about yourself.",
  "Describe a project you're most proud of. What was your part in it?",
  "Tell me about a time you disagreed with a teammate. How did you handle it?",
  "Tell me about a time you made a mistake. What did you do next?",
  "Describe a time you had to deliver under a tight deadline.",
  "Tell me about a time you influenced a decision without having authority.",
  "Describe a time you received difficult feedback and what you changed.",
  "Tell me about a time you made something complex simpler.",
];

const SCREENING = [
  "What are you looking for in your next role?",
  "Why are you looking to leave your current role?",
  "What is your availability or notice period?",
];

const MANAGEMENT = [
  "How do you handle a team member who is underperforming?",
  "How do you prioritise when everything seems urgent?",
  "Tell me about a hire you made. How did you assess them?",
  "How do you give critical feedback to a senior engineer?",
];

const SYSTEM_DESIGN = [
  "Design a URL shortener. Cover requirements, the data model, and how it scales.",
  "Design a rate limiter for a public API.",
  "Design a notification service that sends email and push messages at scale.",
  "Design a background job queue with retries and idempotency.",
  "Design a news feed: storage, fan-out and caching.",
];

const CODING = [
  "Find the first non-repeating character in a string. State the time and space complexity.",
  "Merge overlapping intervals in a list of [start, end] pairs.",
  "Detect whether a linked list has a cycle.",
  "Return the k most frequent elements of an array.",
  "Check whether a binary tree is a valid binary search tree.",
];

const SKILL_TEMPLATES = [
  "How have you used {skill} in real work? What went wrong, and how did you fix it?",
  "What are the trade-offs of {skill} compared with an alternative you know?",
  "How would you explain {skill} to a new teammate?",
];

const GAP_TEMPLATE = "{skill} isn't on your profile. If asked about it, how would you show you can learn it quickly — and what related experience do you have?";

function key(kind: TopicKind, name?: string): string {
  return name ? `${kind.toLowerCase()}:${name.toLowerCase().replace(/\s+/g, "-")}` : kind.toLowerCase();
}

const has = (types: InterviewType[], t: InterviewType) => types.includes(t) || t === "MIXED";

export function buildPlan(ctx: PlanContext): { topics: PrepTopic[]; questions: PlannedQuestion[] } {
  const topics: PrepTopic[] = [];
  const questions: PlannedQuestion[] = [];
  const t = ctx.interviewType;
  const profileSkills = new Set((ctx.profile?.skills ?? []).map((s) => (canonicalSkill(s) ?? s).toLowerCase()));

  // Screening / HR: the conversation every process starts with.
  if (has(["SCREENING", "BEHAVIORAL"], t)) {
    topics.push({ key: key("SCREENING"), kind: "SCREENING", title: "Motivation and logistics", reason: "Screening calls cover why you're looking and when you could start.", source: "INTERVIEW_TYPE" });
    for (const q of SCREENING) questions.push({ topicKey: key("SCREENING"), text: q, source: "SYSTEM", hint: null });
  }

  // Company: always — and honest that CareerOS has no verified company information.
  topics.push({ key: key("COMPANY"), kind: "COMPANY", title: `Why ${ctx.company}`, reason: `Almost every interview asks why you want to work at ${ctx.company}.`, source: "COMPANY" });
  questions.push({
    topicKey: key("COMPANY"),
    text: `Why do you want to work at ${ctx.company} as a ${ctx.role}?`,
    source: "COMPANY",
    hint: `CareerOS has no verified information about ${ctx.company}. Research its product, customers and recent news yourself.`,
  });

  // The user's real experience and projects (only what is on their profile).
  const experience = (ctx.profile?.experience ?? []).slice(0, 3);
  const projects = (ctx.profile?.projects ?? []).slice(0, 3);
  const achievements = (ctx.profile?.achievements ?? []).slice(0, 2);
  if (experience.length || projects.length || achievements.length) {
    topics.push({ key: key("EXPERIENCE"), kind: "EXPERIENCE", title: "Your experience and projects", reason: "Interviewers dig into what's on your resume — have a story ready for each entry.", source: "PROFILE" });
    for (const e of experience) questions.push({ topicKey: key("EXPERIENCE"), text: `Walk me through your work as ${e.role} at ${e.organization}. What did you own?`, source: "PROFILE", hint: null });
    for (const p of projects) questions.push({ topicKey: key("EXPERIENCE"), text: `Tell me about ${p.name}: what was your part, and what would you do differently?`, source: "PROFILE", hint: null });
    for (const a of achievements) questions.push({ topicKey: key("EXPERIENCE"), text: `Your profile mentions “${a}”. How did you achieve it?`, source: "PROFILE", hint: null });
  }

  if (has(["BEHAVIORAL", "MANAGERIAL"], t)) {
    topics.push({ key: key("BEHAVIORAL"), kind: "BEHAVIORAL", title: "Behavioural stories (STAR)", reason: "Prepare 3–5 stories you can adapt: situation, task, action, result.", source: "INTERVIEW_TYPE" });
    for (const q of BEHAVIORAL) questions.push({ topicKey: key("BEHAVIORAL"), text: q, source: "SYSTEM", hint: "Structure it as Situation, Task, Action, Result — and end with a measurable result." });
  }

  if (has(["MANAGERIAL"], t) && t !== "MIXED") {
    topics.push({ key: key("MANAGEMENT"), kind: "MANAGEMENT", title: "Leading people", reason: "Management interviews focus on how you grow, prioritise and give feedback.", source: "INTERVIEW_TYPE" });
    for (const q of MANAGEMENT) questions.push({ topicKey: key("MANAGEMENT"), text: q, source: "SYSTEM", hint: null });
  }

  // Skills from the posting: what you have, and gaps to prepare for honestly.
  if (has(["TECHNICAL"], t)) {
    const required = ctx.requiredSkills.slice(0, 5);
    for (const skill of required) {
      const inProfile = profileSkills.has((canonicalSkill(skill) ?? skill).toLowerCase());
      const topicKey = key("SKILL", skill);
      topics.push({
        key: topicKey,
        kind: "SKILL",
        title: skill,
        reason: inProfile ? `The posting requires ${skill}, and it's on your profile — expect depth questions.` : `The posting requires ${skill}, and it isn't on your profile — prepare to address the gap.`,
        source: "JOB_POSTING",
        inProfile,
      });
      if (inProfile) for (const tpl of SKILL_TEMPLATES) questions.push({ topicKey, text: tpl.replace("{skill}", skill), source: "SYSTEM", hint: null });
      else questions.push({ topicKey, text: GAP_TEMPLATE.replace("{skill}", skill), source: "SYSTEM", hint: "Be honest about the gap; point to related experience and how you learn." });
    }
  }

  if (has(["SYSTEM_DESIGN"], t)) {
    topics.push({ key: key("SYSTEM_DESIGN"), kind: "SYSTEM_DESIGN", title: "System design", reason: "Show how you go from requirements to a design and its trade-offs.", source: "INTERVIEW_TYPE" });
    for (const q of SYSTEM_DESIGN) questions.push({ topicKey: key("SYSTEM_DESIGN"), text: q, source: "SYSTEM", hint: "Clarify requirements, sketch the API and data model, then scale it and name the failure modes." });
  }

  if (has(["CODING"], t)) {
    topics.push({ key: key("CODING"), kind: "CODING", title: "Coding problems", reason: "Explain your approach out loud and state the complexity.", source: "INTERVIEW_TYPE" });
    for (const q of CODING) questions.push({ topicKey: key("CODING"), text: q, source: "SYSTEM", hint: "Describe the approach, the edge cases and the time/space complexity." });
  }

  return { topics, questions };
}
