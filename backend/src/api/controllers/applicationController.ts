import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { CreateApplicationUseCase } from "../../application/applications/createApplicationUseCase";
import { ListApplicationsUseCase } from "../../application/applications/listApplicationsUseCase";
import { GetApplicationUseCase } from "../../application/applications/getApplicationUseCase";
import { UpdateApplicationUseCase } from "../../application/applications/updateApplicationUseCase";
import { ChangeApplicationStatusUseCase } from "../../application/applications/changeApplicationStatusUseCase";
import { DeleteApplicationUseCase } from "../../application/applications/deleteApplicationUseCase";
import {
  AddApplicationActivityUseCase,
  ListApplicationActivitiesUseCase,
} from "../../application/applications/activityUseCases";
import {
  AddApplicationDeadlineUseCase,
  UpdateApplicationDeadlineUseCase,
} from "../../application/applications/deadlineUseCases";
import { GetApplicationAnalyticsUseCase } from "../../application/applications/getApplicationAnalyticsUseCase";
import { UnauthorizedError, ValidationError } from "../../common/errors";

export interface ApplicationControllerDeps {
  createApplicationUseCase: CreateApplicationUseCase;
  listApplicationsUseCase: ListApplicationsUseCase;
  getApplicationUseCase: GetApplicationUseCase;
  updateApplicationUseCase: UpdateApplicationUseCase;
  changeApplicationStatusUseCase: ChangeApplicationStatusUseCase;
  deleteApplicationUseCase: DeleteApplicationUseCase;
  addApplicationActivityUseCase: AddApplicationActivityUseCase;
  listApplicationActivitiesUseCase: ListApplicationActivitiesUseCase;
  addApplicationDeadlineUseCase: AddApplicationDeadlineUseCase;
  updateApplicationDeadlineUseCase: UpdateApplicationDeadlineUseCase;
  getApplicationAnalyticsUseCase: GetApplicationAnalyticsUseCase;
}

function pathParam(req: AuthenticatedRequest, name: string): string {
  const value = req.params[name];
  if (!value || typeof value !== "string") throw new ValidationError(`${name} path parameter is required`);
  return value;
}

/** Every operation acts on req.userId only (SRS-005 §27.3 user isolation). */
export class ApplicationController {
  constructor(private readonly deps: ApplicationControllerDeps) {}

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const application = await this.deps.createApplicationUseCase.execute(req.userId, req.body ?? {});
      res.status(201).json({ data: application, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const page = await this.deps.listApplicationsUseCase.execute(req.userId, req.query as Record<string, unknown>);
      res.status(200).json({ data: page.items, meta: { page: page.page, pageSize: page.pageSize, total: page.total } });
    } catch (err) {
      next(err);
    }
  };

  analytics = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const analytics = await this.deps.getApplicationAnalyticsUseCase.execute(req.userId);
      res.status(200).json({ data: analytics, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  get = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const detail = await this.deps.getApplicationUseCase.execute(req.userId, pathParam(req, "applicationId"));
      res.status(200).json({ data: detail, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const application = await this.deps.updateApplicationUseCase.execute(
        req.userId,
        pathParam(req, "applicationId"),
        req.body ?? {}
      );
      res.status(200).json({ data: application, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  changeStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const application = await this.deps.changeApplicationStatusUseCase.execute(
        req.userId,
        pathParam(req, "applicationId"),
        req.body ?? {}
      );
      res.status(200).json({ data: application, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      await this.deps.deleteApplicationUseCase.execute(req.userId, pathParam(req, "applicationId"));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  addActivity = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const activity = await this.deps.addApplicationActivityUseCase.execute(
        req.userId,
        pathParam(req, "applicationId"),
        req.body ?? {}
      );
      res.status(201).json({ data: activity, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  listActivities = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const activities = await this.deps.listApplicationActivitiesUseCase.execute(req.userId, pathParam(req, "applicationId"));
      res.status(200).json({ data: activities, meta: { count: activities.length } });
    } catch (err) {
      next(err);
    }
  };

  addDeadline = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const result = await this.deps.addApplicationDeadlineUseCase.execute(
        req.userId,
        pathParam(req, "applicationId"),
        req.body ?? {}
      );
      res.status(result.created ? 201 : 200).json({ data: result.deadline, meta: { created: result.created } });
    } catch (err) {
      next(err);
    }
  };

  updateDeadline = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const deadline = await this.deps.updateApplicationDeadlineUseCase.execute(
        req.userId,
        pathParam(req, "applicationId"),
        pathParam(req, "deadlineId"),
        req.body ?? {}
      );
      res.status(200).json({ data: deadline, meta: {} });
    } catch (err) {
      next(err);
    }
  };
}
