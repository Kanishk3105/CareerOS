import { NextFunction, Response } from "express";
import { MatchJobUseCase } from "../../application/matching/matchJobUseCase";
import { AuthenticatedRequest } from "../middleware/auth";
import { UnauthorizedError, ValidationError } from "../../common/errors";

/**
 * Controllers stay thin: no business rules, only request/response
 * plumbing (ARCH-003 §14).
 */
export class JobMatchingController {
  constructor(private readonly useCase: MatchJobUseCase) {}

  matchJob = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        throw new UnauthorizedError();
      }
      const jobId = req.params.jobId;
      if (!jobId || typeof jobId !== "string") {
        throw new ValidationError("jobId path parameter is required");
      }
      const match = await this.useCase.execute(req.userId, jobId);
      res.status(200).json({ data: match, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  getMatch = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        throw new UnauthorizedError();
      }
      const matchId = req.params.matchId;
      if (!matchId || typeof matchId !== "string") {
        throw new ValidationError("matchId path parameter is required");
      }
      const match = await this.useCase.getById(req.userId, matchId);
      res.status(200).json({ data: match, meta: {} });
    } catch (err) {
      next(err);
    }
  };
}
