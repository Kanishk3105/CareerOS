import {
  ApplicationSummary,
  DashboardAction,
  ProfileSummary,
  CareerGoalSummary,
  RecommendationSummary,
} from "../../domain/dashboard/types";
import { COMPLETE_THRESHOLD_PERCENTAGE } from "../profile/completenessService";

const PRIORITY_RANK: Record<DashboardAction["priority"], number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

/**
 * SRS-003 §14 Action Center: a deterministic, rule-based checklist —
 * no AI involved, so every action is explainable and reproducible
 * from the same inputs (SRS-003 §16 "traceable to authoritative data
 * or documented calculation rules").
 */
export function calculateDashboardActions(
  profile: ProfileSummary | null,
  careerGoals: CareerGoalSummary[],
  recommendations: RecommendationSummary[],
  applications: ApplicationSummary | null = null
): DashboardAction[] {
  const actions: DashboardAction[] = [];
  const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

  // Missed deadlines outrank everything: they're time-critical and
  // the user may still be able to act (SRS-003 §14 urgency ordering).
  if (applications && applications.overdueDeadlines > 0) {
    actions.push({
      category: "APPLICATIONS",
      message: `You have ${plural(applications.overdueDeadlines, "overdue application deadline")}`,
      priority: "HIGH",
    });
  }
  if (applications && applications.openOffers > 0) {
    actions.push({
      category: "APPLICATIONS",
      message: `${plural(applications.openOffers, "offer")} awaiting your decision`,
      priority: "HIGH",
    });
  }
  if (applications && applications.deadlinesDueSoon > 0) {
    actions.push({
      category: "APPLICATIONS",
      message: `${plural(applications.deadlinesDueSoon, "application deadline")} due in the next 3 days`,
      priority: "MEDIUM",
    });
  }

  if (!profile) {
    actions.push({
      category: "PROFILE",
      message: "Create your profile to get personalized recommendations",
      priority: "HIGH",
    });
  } else if (profile.completenessPercentage < COMPLETE_THRESHOLD_PERCENTAGE) {
    actions.push({
      category: "PROFILE",
      message: `Complete your profile (${profile.completenessPercentage}% done)`,
      priority: "MEDIUM",
    });
  }

  if (careerGoals.length === 0) {
    actions.push({
      category: "CAREER_GOALS",
      message: "Set a career goal to guide your job search",
      priority: "MEDIUM",
    });
  }

  if (profile && recommendations.length === 0) {
    actions.push({
      category: "JOB_MATCHING",
      message: "Explore job matches to see how you align with open roles",
      priority: "LOW",
    });
  }

  return actions.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
}
