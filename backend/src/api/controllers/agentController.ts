import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { UnauthorizedError, ValidationError } from "../../common/errors";
import { AgentService } from "../../application/agents/agentUseCases";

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

/** The user's agents, their runs, and the proposals waiting for approval. All scoped to req.userId. */
export class AgentController {
  constructor(private readonly agents: AgentService) {}

  list = handle(async (req, res) => {
    const agents = await this.agents.list(req.userId);
    res.status(200).json({ data: agents, meta: { count: agents.length } });
  });

  run = handle(async (req, res) => {
    const run = await this.agents.run(req.userId, param(req, "agent"));
    res.status(201).json({ data: run, meta: {} });
  });

  refresh = handle(async (req, res) => {
    const runs = await this.agents.refresh(req.userId);
    res.status(200).json({ data: runs, meta: { count: runs.length } });
  });

  runs = handle(async (req, res) => {
    const runs = await this.agents.runs(req.userId, req.query.limit);
    res.status(200).json({ data: runs, meta: { count: runs.length } });
  });

  approvals = handle(async (req, res) => {
    const approvals = await this.agents.listApprovals(req.userId, req.query.status);
    res.status(200).json({ data: approvals, meta: { count: approvals.length } });
  });

  approve = handle(async (req, res) => {
    res.status(200).json({ data: await this.agents.decide(req.userId, param(req, "approvalId"), "APPROVE"), meta: {} });
  });

  reject = handle(async (req, res) => {
    res.status(200).json({ data: await this.agents.decide(req.userId, param(req, "approvalId"), "REJECT"), meta: {} });
  });
}
