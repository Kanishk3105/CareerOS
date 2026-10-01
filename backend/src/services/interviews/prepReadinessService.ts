import { InterviewPrep, MockInterview, PracticeAttempt, PrepQuestion } from "../../domain/interviews/types";
import { Readiness, ReadinessCheck } from "../readiness/readinessService";

export interface TopicProgress {
  key: string;
  questions: number;
  practised: number;
  /** Highest self-rated confidence on any of the topic's questions (latest attempt per question). */
  bestConfidence: number | null;
}

/** The latest attempt per question. */
export function latestAttempts(attempts: PracticeAttempt[]): Map<string, PracticeAttempt> {
  const latest = new Map<string, PracticeAttempt>();
  for (const a of attempts) {
    const prev = latest.get(a.questionId);
    if (!prev || a.createdAt > prev.createdAt || (a.createdAt === prev.createdAt && a.id > prev.id)) latest.set(a.questionId, a);
  }
  return latest;
}

export function topicProgress(prep: InterviewPrep, questions: PrepQuestion[], attempts: PracticeAttempt[]): TopicProgress[] {
  const latest = latestAttempts(attempts);
  return prep.topics.map((t) => {
    const qs = questions.filter((q) => q.topicKey === t.key && !q.hidden);
    const done = qs.map((q) => latest.get(q.id)).filter((a): a is PracticeAttempt => !!a);
    const conf = done.map((a) => a.confidence).filter((c): c is number => c !== null);
    return { key: t.key, questions: qs.length, practised: done.length, bestConfidence: conf.length ? Math.max(...conf) : null };
  });
}

/**
 * Interview readiness as named checks on real practice (SRS-006 §20, §49):
 * coverage, practice volume, STAR stories, the user's own confidence, a
 * completed mock. It describes preparation, never predicts an outcome.
 */
export function prepReadiness(prep: InterviewPrep, questions: PrepQuestion[], attempts: PracticeAttempt[], mocks: MockInterview[]): Readiness {
  const visible = questions.filter((q) => !q.hidden);
  const latest = latestAttempts(attempts.filter((a) => visible.some((q) => q.id === a.questionId)));
  const progress = topicProgress(prep, visible, attempts);
  const coveredTopics = progress.filter((p) => p.practised > 0).length;
  const target = Math.min(8, visible.length);
  const checks: ReadinessCheck[] = [
    {
      key: "topics",
      label: "Every topic practised",
      met: progress.length > 0 && coveredTopics === progress.length,
      why: "Gaps in coverage are where interviews surprise you.",
      detail: `${coveredTopics} of ${progress.length} topics`,
      fixPath: "#plan",
    },
    {
      key: "volume",
      label: `${target} different questions answered`,
      met: latest.size >= target && target > 0,
      why: "Answering out loud (or in writing) is what makes answers come easily on the day.",
      detail: `${latest.size} answered`,
      fixPath: "#practice",
    },
  ];
  if (prep.topics.some((t) => t.kind === "BEHAVIORAL" || t.kind === "EXPERIENCE")) {
    const storyTopics = new Set(prep.topics.filter((t) => t.kind === "BEHAVIORAL" || t.kind === "EXPERIENCE").map((t) => t.key));
    const stories = [...latest.values()].filter((a) => {
      const q = visible.find((x) => x.id === a.questionId);
      return q && storyTopics.has(q.topicKey) && a.feedback.checks.some((c) => c.key === "star" && c.status === "GOOD");
    }).length;
    checks.push({ key: "stories", label: "3 complete STAR stories", met: stories >= 3, why: "Three adaptable stories cover most behavioural questions.", detail: `${stories} with situation, action and result`, fixPath: "#practice" });
  }
  const rated = [...latest.values()].filter((a) => a.confidence !== null);
  const confident = rated.filter((a) => (a.confidence ?? 0) >= 4).length;
  checks.push({
    key: "confidence",
    label: "Confident on most answers",
    met: rated.length > 0 && confident / rated.length >= 0.6,
    why: "Your own rating: the answers you'd be happy to give tomorrow.",
    detail: rated.length ? `${confident} of ${rated.length} rated 4 or 5` : "No answers rated yet",
    fixPath: "#practice",
  });
  const gaps = prep.topics.filter((t) => t.kind === "SKILL" && t.inProfile === false);
  if (gaps.length) {
    const prepared = gaps.filter((g) => (progress.find((p) => p.key === g.key)?.practised ?? 0) > 0).length;
    checks.push({ key: "gaps", label: "Skill gaps addressed", met: prepared === gaps.length, why: "The posting asks for skills your profile doesn't show — have an honest answer ready.", detail: `${prepared} of ${gaps.length}: ${gaps.map((g) => g.title).join(", ")}`, fixPath: "#plan" });
  }
  const mocksDone = mocks.filter((m) => m.status === "COMPLETED").length;
  checks.push({ key: "mock", label: "A full mock interview", met: mocksDone > 0, why: "Answering several questions back to back, against the clock, is different from practising one.", detail: mocksDone ? `${mocksDone} completed` : null, fixPath: "#mock" });
  checks.push({ key: "date", label: "Interview date set", met: prep.interviewAt !== null, why: "So CareerOS can tell you how much time is left.", detail: prep.interviewAt, fixPath: "#details" });
  const met = checks.filter((c) => c.met).length;
  return { score: Math.round((met / checks.length) * 100), met, total: checks.length, checks };
}
