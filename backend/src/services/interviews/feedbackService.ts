import { AnswerFeedback, FeedbackCheck, TopicKind } from "../../domain/interviews/types";

export const FEEDBACK_METHOD = "structure-check-v1";

const WORDS_PER_MINUTE = 150;

/**
 * Rule-based structure check for a practice answer (SRS-006 §13–§14, §18).
 * It looks for the parts strong interview answers usually have — length,
 * STAR structure, a measurable result, personal ownership, complexity or
 * trade-offs — and says what seems missing. It cannot tell whether an
 * answer is correct or convincing, and the UI says so. Deterministic.
 */
export function checkAnswer(answer: string, ctx: { kind: TopicKind; skill?: string | undefined }): AnswerFeedback {
  const text = answer.trim();
  const words = text ? text.split(/\s+/).length : 0;
  const estimatedSeconds = Math.round((words / WORDS_PER_MINUTE) * 60);
  const checks: FeedbackCheck[] = [];

  if (words < 40) {
    checks.push({ key: "length", label: "Length", status: "IMPROVE", detail: `About ${estimatedSeconds} seconds spoken. Strong answers usually run 1–2 minutes (150–300 words).` });
  } else if (words > 350) {
    checks.push({ key: "length", label: "Length", status: "IMPROVE", detail: `About ${Math.round(estimatedSeconds / 60)} minutes spoken — trim it to the essentials; interviewers ask follow-ups.` });
  } else {
    checks.push({ key: "length", label: "Length", status: "GOOD", detail: `About ${estimatedSeconds} seconds spoken.` });
  }

  const story = ctx.kind === "BEHAVIORAL" || ctx.kind === "EXPERIENCE" || ctx.kind === "MANAGEMENT";
  if (story) {
    const situation = /\b(when|while|at (my|our|a|the)|in (my|our) (last|previous|current)|we were|there was|the team|our team|the company|last year)\b/i.test(text);
    const action = /\bI (built|led|decided|designed|wrote|created|proposed|fixed|organi[sz]ed|talked|spoke|changed|implemented|migrated|reduced|introduced|set up|started|asked|worked|chose|took|ran|coached|pushed|negotiated|refactored|automated)\b/i.test(text);
    const result = /\b(result|outcome|so that|which (led|meant)|led to|reduced|increased|improved|saved|cut|grew|shipped|launched|delivered)\b|%|\d/i.test(text);
    const missing = [!situation && "the situation", !action && "what you did", !result && "the result"].filter(Boolean) as string[];
    checks.push(
      missing.length
        ? { key: "star", label: "STAR structure", status: "IMPROVE", detail: `Couldn't find ${missing.join(", ")}. Situation → Task → Action → Result keeps a story easy to follow.` }
        : { key: "star", label: "STAR structure", status: "GOOD", detail: "Has a situation, your actions and a result." }
    );
    checks.push(
      /\d/.test(text)
        ? { key: "numbers", label: "Measurable result", status: "GOOD", detail: "Includes a number — results with numbers are easier to believe." }
        : { key: "numbers", label: "Measurable result", status: "IMPROVE", detail: "Add a number if you have one (time saved, users, %, size of the team)." }
    );
    const i = (text.match(/\bI\b/g) ?? []).length;
    const we = (text.match(/\bwe\b/gi) ?? []).length;
    checks.push(
      we > Math.max(2, i * 2)
        ? { key: "ownership", label: "Your part", status: "IMPROVE", detail: `Mostly “we” (${we}×) and little “I” (${i}×). Say what you did.` }
        : { key: "ownership", label: "Your part", status: "GOOD", detail: "Clear about your own contribution." }
    );
  }

  if (ctx.kind === "SKILL" && ctx.skill) {
    const named = new RegExp(`\\b${ctx.skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
    checks.push(named ? { key: "skill", label: `Names ${ctx.skill}`, status: "GOOD", detail: `You talk about ${ctx.skill} directly.` } : { key: "skill", label: `Names ${ctx.skill}`, status: "IMPROVE", detail: `You never mention ${ctx.skill} by name.` });
    const tradeoffs = /\b(trade-?offs?|instead|however|but|downside|cost|depends|versus|vs\.?|compared)\b/i.test(text);
    checks.push(
      tradeoffs
        ? { key: "tradeoffs", label: "Trade-offs", status: "GOOD", detail: "Weighs alternatives — interviewers look for that." }
        : { key: "tradeoffs", label: "Trade-offs", status: "INFO", detail: "Consider naming a trade-off or an alternative you rejected." }
    );
  }

  if (ctx.kind === "CODING") {
    const complexity = /\bO\(|complexity|linear|quadratic|logarithmic|constant time/i.test(text);
    checks.push(complexity ? { key: "complexity", label: "Complexity", status: "GOOD", detail: "States the complexity." } : { key: "complexity", label: "Complexity", status: "IMPROVE", detail: "State the time and space complexity." });
    const edges = /\b(edge case|empty|null|duplicate|negative|overflow|single (element|item))\b/i.test(text);
    checks.push(edges ? { key: "edges", label: "Edge cases", status: "GOOD", detail: "Mentions edge cases." } : { key: "edges", label: "Edge cases", status: "IMPROVE", detail: "Mention the edge cases you'd handle (empty input, duplicates…)." });
  }

  if (ctx.kind === "SYSTEM_DESIGN") {
    const parts: Array<[string, RegExp]> = [
      ["requirements", /\b(requirement|users?|traffic|read|write|latency|availability|scale|qps|rps)\b/i],
      ["data model", /\b(schema|table|database|data model|store|storage|key)\b/i],
      ["API", /\b(api|endpoint|request|response|interface)\b/i],
      ["scaling", /\b(cache|shard|partition|replica|queue|load balanc|horizontal|cdn)\b/i],
      ["failure modes", /\b(fail|retry|timeout|outage|consisten|idempoten|backpressure|fallback)\b/i],
    ];
    const missing = parts.filter(([, re]) => !re.test(text)).map(([name]) => name);
    checks.push(
      missing.length
        ? { key: "coverage", label: "Design coverage", status: missing.length > 2 ? "IMPROVE" : "INFO", detail: `Not covered yet: ${missing.join(", ")}.` }
        : { key: "coverage", label: "Design coverage", status: "GOOD", detail: "Covers requirements, data model, API, scaling and failure modes." }
    );
  }

  return { method: FEEDBACK_METHOD, words, estimatedSeconds, checks };
}
