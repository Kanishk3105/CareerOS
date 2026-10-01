import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { UnauthorizedError, ValidationError } from "../../common/errors";
import { GetNextActionsUseCase, GetReadinessUseCase, GetRecommendationsUseCase } from "../../application/career/careerContext";
import { DeleteAnswerUseCase, ListAnswersUseCase, SaveAnswerUseCase } from "../../application/apply/answerUseCases";
import { ListSubmissionsUseCase, PrepareEasyApplyUseCase, SubmitEasyApplyUseCase } from "../../application/apply/easyApplyUseCases";

export interface CareerControllerDeps {
  getReadinessUseCase: GetReadinessUseCase;
  getRecommendationsUseCase: GetRecommendationsUseCase;
  getNextActionsUseCase: GetNextActionsUseCase;
  listAnswersUseCase: ListAnswersUseCase;
  saveAnswerUseCase: SaveAnswerUseCase;
  deleteAnswerUseCase: DeleteAnswerUseCase;
  prepareEasyApplyUseCase: PrepareEasyApplyUseCase;
  submitEasyApplyUseCase: SubmitEasyApplyUseCase;
  listSubmissionsUseCase: ListSubmissionsUseCase;
}

type Req = AuthenticatedRequest & { userId: string };

function handle(fn: (req: Req, res: Response) => Promise<void>) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      await fn(req as Req, res);
    } catch (err) {
      next(err);
    }
  };
}

function param(req: AuthenticatedRequest, name: string): string {
  const value = req.params[name];
  if (!value || typeof value !== "string") throw new ValidationError(`${name} path parameter is required`);
  return value;
}

/** Understanding and acting on the user's career: readiness, recommendations, next actions, Easy Apply. All scoped to req.userId. */
export class CareerController {
  constructor(private readonly deps: CareerControllerDeps) {}

  readiness = handle(async (req, res) => {
    res.status(200).json({ data: await this.deps.getReadinessUseCase.execute(req.userId), meta: {} });
  });

  recommendations = handle(async (req, res) => {
    const { recommendations, profileMissing } = await this.deps.getRecommendationsUseCase.execute(req.userId);
    res.status(200).json({ data: recommendations, meta: { profileMissing } });
  });

  nextActions = handle(async (req, res) => {
    const actions = await this.deps.getNextActionsUseCase.execute(req.userId);
    res.status(200).json({ data: actions, meta: { count: actions.length } });
  });

  listAnswers = handle(async (req, res) => {
    res.status(200).json({ data: await this.deps.listAnswersUseCase.execute(req.userId), meta: {} });
  });

  saveAnswer = handle(async (req, res) => {
    res.status(200).json({ data: await this.deps.saveAnswerUseCase.execute(req.userId, param(req, "questionKey"), req.body), meta: {} });
  });

  deleteAnswer = handle(async (req, res) => {
    await this.deps.deleteAnswerUseCase.execute(req.userId, param(req, "questionKey"));
    res.status(204).end();
  });

  prepareApply = handle(async (req, res) => {
    res.status(200).json({ data: await this.deps.prepareEasyApplyUseCase.execute(req.userId, param(req, "jobId")), meta: {} });
  });

  submitApply = handle(async (req, res) => {
    const result = await this.deps.submitEasyApplyUseCase.execute(req.userId, param(req, "jobId"), req.body);
    res.status(result.replayed ? 200 : 201).json({ data: result, meta: {} });
  });

  listSubmissions = handle(async (req, res) => {
    const submissions = await this.deps.listSubmissionsUseCase.execute(req.userId, param(req, "applicationId"));
    res.status(200).json({ data: submissions, meta: { count: submissions.length } });
  });
}
