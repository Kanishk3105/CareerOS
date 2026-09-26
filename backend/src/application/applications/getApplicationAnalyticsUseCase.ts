import { ApplicationAnalytics, computeApplicationAnalytics } from "../../services/applications/analyticsService";
import { ApplicationDeps } from "./deps";

/** SRS-005 §21: computed from the requesting user's own live applications only (§21.3). */
export class GetApplicationAnalyticsUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string): Promise<ApplicationAnalytics> {
    const [applications, history] = await Promise.all([
      this.deps.jobApplicationRepository.listAllForUser(userId),
      this.deps.jobApplicationRepository.listStatusHistoryForUser(userId),
    ]);
    return computeApplicationAnalytics(applications, history);
  }
}
