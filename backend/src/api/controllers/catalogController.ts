import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { GetJobUseCase, ListJobsUseCase, ListMatchesUseCase } from "../../application/matching/jobCatalogUseCases";
import { ListActivityUseCase } from "../../application/activity/listActivityUseCase";
import { UnauthorizedError, ValidationError } from "../../common/errors";

export interface CatalogControllerDeps {
  listJobsUseCase: ListJobsUseCase;
  getJobUseCase: GetJobUseCase;
  listMatchesUseCase: ListMatchesUseCase;
  listActivityUseCase: ListActivityUseCase;
}

/** Read-only browsing endpoints: job catalog, the caller's match history and activity trail. */
export class CatalogController {
  constructor(private readonly deps: CatalogControllerDeps) {}

  listJobs = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const page = await this.deps.listJobsUseCase.execute(req.query as Record<string, unknown>);
      res.status(200).json({ data: page.items, meta: { page: page.page, pageSize: page.pageSize, total: page.total } });
    } catch (err) {
      next(err);
    }
  };

  getJob = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const jobId = req.params.jobId;
      if (!jobId || typeof jobId !== "string") throw new ValidationError("jobId path parameter is required");
      res.status(200).json({ data: await this.deps.getJobUseCase.execute(jobId), meta: {} });
    } catch (err) {
      next(err);
    }
  };

  listMatches = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const matches = await this.deps.listMatchesUseCase.execute(req.userId, req.query.limit);
      res.status(200).json({ data: matches, meta: { count: matches.length } });
    } catch (err) {
      next(err);
    }
  };

  listActivity = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const entries = await this.deps.listActivityUseCase.execute(req.userId, req.query.limit);
      res.status(200).json({ data: entries, meta: { count: entries.length } });
    } catch (err) {
      next(err);
    }
  };
}
