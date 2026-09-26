import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { CreateProfileUseCase } from "../../application/profile/createProfileUseCase";
import { GetOwnProfileUseCase } from "../../application/profile/getOwnProfileUseCase";
import { UpdateProfileUseCase } from "../../application/profile/updateProfileUseCase";
import { UnauthorizedError } from "../../common/errors";

export interface ProfileControllerDeps {
  createProfileUseCase: CreateProfileUseCase;
  getOwnProfileUseCase: GetOwnProfileUseCase;
  updateProfileUseCase: UpdateProfileUseCase;
}

/**
 * Every operation here acts on `req.userId` (established by auth
 * middleware) and never on a client-supplied identifier, so there is
 * no route through which one user could read or write another user's
 * profile (SRS-002-FR-002/006/015).
 */
export class ProfileController {
  constructor(private readonly deps: ProfileControllerDeps) {}

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const profile = await this.deps.createProfileUseCase.execute(req.userId, req.body ?? {});
      res.status(201).json({ data: profile, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  getOwn = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const result = await this.deps.getOwnProfileUseCase.execute(req.userId);
      res.status(200).json({
        data: result.profile,
        meta: { completeness: result.completeness },
      });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const profile = await this.deps.updateProfileUseCase.execute(req.userId, req.body ?? {});
      res.status(200).json({ data: profile, meta: {} });
    } catch (err) {
      next(err);
    }
  };
}
