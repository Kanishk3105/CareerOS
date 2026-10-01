import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { UnauthorizedError, ValidationError } from "../../common/errors";
import {
  DeleteResumeUseCase,
  GetResumeFileUseCase,
  GetResumeUseCase,
  ListResumesUseCase,
  UpdateResumeUseCase,
  UploadResumeUseCase,
} from "../../application/resumes/resumeUseCases";
import { ApplyResumeToProfileUseCase } from "../../application/resumes/applyResumeToProfileUseCase";

export interface ResumeControllerDeps {
  uploadResumeUseCase: UploadResumeUseCase;
  listResumesUseCase: ListResumesUseCase;
  getResumeUseCase: GetResumeUseCase;
  getResumeFileUseCase: GetResumeFileUseCase;
  updateResumeUseCase: UpdateResumeUseCase;
  deleteResumeUseCase: DeleteResumeUseCase;
  applyResumeToProfileUseCase: ApplyResumeToProfileUseCase;
}

type Handler = (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;

function handle(fn: (req: AuthenticatedRequest & { userId: string }, res: Response) => Promise<void>): Handler {
  return async (req, res, next) => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      await fn(req as AuthenticatedRequest & { userId: string }, res);
    } catch (err) {
      next(err);
    }
  };
}

function resumeId(req: AuthenticatedRequest): string {
  const id = req.params.resumeId;
  if (!id || typeof id !== "string") throw new ValidationError("resumeId path parameter is required");
  return id;
}

/** Every route acts on the caller's own resumes (req.userId); ids of other users' resumes 404. */
export class ResumeController {
  constructor(private readonly deps: ResumeControllerDeps) {}

  upload = handle(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new ValidationError("Send the file as the request body (PDF, .docx or .txt).");
    }
    const header = req.header("X-File-Name");
    const label = typeof req.query.label === "string" ? req.query.label : undefined;
    const resume = await this.deps.uploadResumeUseCase.execute(req.userId, {
      bytes: req.body,
      fileName: header,
      label,
      makePrimary: req.query.primary === "true",
    });
    res.status(201).json({ data: resume, meta: {} });
  });

  list = handle(async (req, res) => {
    const resumes = await this.deps.listResumesUseCase.execute(req.userId);
    res.status(200).json({ data: resumes, meta: { count: resumes.length } });
  });

  get = handle(async (req, res) => {
    const result = await this.deps.getResumeUseCase.execute(req.userId, resumeId(req));
    res.status(200).json({ data: result, meta: {} });
  });

  file = handle(async (req, res) => {
    const { resume, content } = await this.deps.getResumeFileUseCase.execute(req.userId, resumeId(req));
    res.setHeader("Content-Type", resume.mimeType);
    res.setHeader("Content-Length", String(content.length));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Disposition", `attachment; filename="${resume.fileName.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(resume.fileName)}`);
    res.status(200).end(content);
  });

  update = handle(async (req, res) => {
    const resume = await this.deps.updateResumeUseCase.execute(req.userId, resumeId(req), req.body);
    res.status(200).json({ data: resume, meta: {} });
  });

  remove = handle(async (req, res) => {
    await this.deps.deleteResumeUseCase.execute(req.userId, resumeId(req));
    res.status(204).end();
  });

  applyToProfile = handle(async (req, res) => {
    const result = await this.deps.applyResumeToProfileUseCase.execute(req.userId, resumeId(req), req.body);
    res.status(200).json({ data: result, meta: {} });
  });
}
