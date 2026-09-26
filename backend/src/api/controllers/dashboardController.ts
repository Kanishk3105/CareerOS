import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { GetDashboardUseCase } from "../../application/dashboard/getDashboardUseCase";
import { UnauthorizedError } from "../../common/errors";

export class DashboardController {
  constructor(private readonly getDashboardUseCase: GetDashboardUseCase) {}

  get = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const dashboard = await this.getDashboardUseCase.execute(req.userId);
      res.status(200).json({ data: dashboard, meta: {} });
    } catch (err) {
      next(err);
    }
  };
}
