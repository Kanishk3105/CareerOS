import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { UnauthorizedError, ValidationError } from "../../common/errors";
import { InterviewService } from "../../application/interviews/interviewUseCases";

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

/** Interview preparation (SRS-006). Every route acts on the caller's own preparations. */
export class InterviewController {
  constructor(private readonly interviews: InterviewService) {}

  list = handle(async (req, res) => {
    const preps = await this.interviews.list(req.userId);
    res.status(200).json({ data: preps, meta: { count: preps.length } });
  });

  create = handle(async (req, res) => {
    res.status(201).json({ data: await this.interviews.create(req.userId, req.body), meta: {} });
  });

  get = handle(async (req, res) => {
    res.status(200).json({ data: await this.interviews.detail(req.userId, param(req, "prepId")), meta: {} });
  });

  update = handle(async (req, res) => {
    res.status(200).json({ data: await this.interviews.update(req.userId, param(req, "prepId"), req.body), meta: {} });
  });

  remove = handle(async (req, res) => {
    await this.interviews.remove(req.userId, param(req, "prepId"));
    res.status(204).end();
  });

  addQuestion = handle(async (req, res) => {
    res.status(201).json({ data: await this.interviews.addQuestion(req.userId, param(req, "prepId"), req.body), meta: {} });
  });

  setQuestionHidden = handle(async (req, res) => {
    res.status(200).json({ data: await this.interviews.setQuestionHidden(req.userId, param(req, "prepId"), param(req, "questionId"), req.body), meta: {} });
  });

  practise = handle(async (req, res) => {
    res.status(201).json({ data: await this.interviews.practise(req.userId, param(req, "prepId"), param(req, "questionId"), req.body), meta: {} });
  });

  rate = handle(async (req, res) => {
    res.status(200).json({ data: await this.interviews.rate(req.userId, param(req, "prepId"), param(req, "attemptId"), req.body), meta: {} });
  });

  startMock = handle(async (req, res) => {
    res.status(201).json({ data: await this.interviews.startMock(req.userId, param(req, "prepId"), req.body), meta: {} });
  });

  completeMock = handle(async (req, res) => {
    res.status(200).json({ data: await this.interviews.completeMock(req.userId, param(req, "prepId"), param(req, "mockId")), meta: {} });
  });
}
