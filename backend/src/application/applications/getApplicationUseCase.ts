import {
  ApplicationActivity,
  ApplicationStatus,
  DeadlineView,
  JobApplication,
  StatusChange,
} from "../../domain/applications/types";
import { allowedNextStatuses } from "../../services/applications/statusTransitions";
import { toDeadlineView } from "../../services/applications/deadlines";
import { loadOwnedApplication } from "./access";
import { ApplicationDeps } from "./deps";

export interface ApplicationDetail {
  application: JobApplication;
  statusHistory: StatusChange[];
  activities: ApplicationActivity[];
  deadlines: DeadlineView[];
  /** Lets clients offer only valid status moves (SRS-005 §9.1). */
  allowedNextStatuses: ApplicationStatus[];
}

/** SRS-005-FR-002, §22.3: the application plus its full history, for the owner only. */
export class GetApplicationUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string): Promise<ApplicationDetail> {
    const application = await loadOwnedApplication(this.deps, userId, applicationId);
    const [statusHistory, activities, deadlines] = await Promise.all([
      this.deps.jobApplicationRepository.listStatusHistory(application.id),
      this.deps.jobApplicationRepository.listActivities(application.id),
      this.deps.jobApplicationRepository.listDeadlines(application.id),
    ]);
    const now = this.deps.clock();
    return {
      application,
      statusHistory,
      activities,
      deadlines: deadlines.map((d) => toDeadlineView(d, now)),
      allowedNextStatuses: allowedNextStatuses(application.status, application.archivedFromStatus),
    };
  }
}
