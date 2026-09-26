import { ApplicationActivity } from "../../domain/applications/types";
import { ValidationError } from "../../common/errors";
import { validateActivity } from "../../services/applications/validation";
import { assertNotArchived, auditApplicationEvent, loadOwnedApplication } from "./access";
import { ApplicationDeps } from "./deps";

/**
 * SRS-005-FR-006, §11. Activities are append-only history (§22.2): no
 * edit or delete path. Recording an activity never changes the
 * application's status on its own — "Offer received" is a fact the
 * user logs; moving to OFFER is a separate, explicit decision (§24.5).
 */
export class AddApplicationActivityUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string, input: unknown): Promise<ApplicationActivity> {
    const now = this.deps.clock();
    const { problems, value } = validateActivity(input, now);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const application = await loadOwnedApplication(this.deps, userId, applicationId);
    assertNotArchived(application);

    const timestamp = now.toISOString();
    const activity: ApplicationActivity = {
      id: this.deps.idGenerator(),
      applicationId: application.id,
      userId,
      type: value.type,
      occurredAt: value.occurredAt ?? timestamp,
      notes: value.notes,
      contactName: value.contactName,
      createdAt: timestamp,
    };

    await this.deps.jobApplicationRepository.addActivity(activity);
    await auditApplicationEvent(this.deps, "APPLICATION_ACTIVITY_ADDED", userId, {
      applicationId,
      activityId: activity.id,
      type: activity.type,
    });
    return activity;
  }
}

/** SRS-005 §11.4: chronological by when it happened, then by when it was recorded. */
export class ListApplicationActivitiesUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string): Promise<ApplicationActivity[]> {
    const application = await loadOwnedApplication(this.deps, userId, applicationId);
    return this.deps.jobApplicationRepository.listActivities(application.id);
  }
}
