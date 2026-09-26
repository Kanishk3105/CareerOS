import { NextFunction, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { CreateMemoryItemUseCase } from "../../application/memory/createMemoryItemUseCase";
import { ListMemoryItemsUseCase } from "../../application/memory/listMemoryItemsUseCase";
import { UpdateMemoryItemUseCase } from "../../application/memory/updateMemoryItemUseCase";
import { DeleteMemoryItemUseCase } from "../../application/memory/deleteMemoryItemUseCase";
import { UnauthorizedError, ValidationError } from "../../common/errors";

export interface MemoryControllerDeps {
  createMemoryItemUseCase: CreateMemoryItemUseCase;
  listMemoryItemsUseCase: ListMemoryItemsUseCase;
  updateMemoryItemUseCase: UpdateMemoryItemUseCase;
  deleteMemoryItemUseCase: DeleteMemoryItemUseCase;
}

/** Every operation acts on req.userId only (SRS-009-SEC-003 user isolation). */
export class MemoryController {
  constructor(private readonly deps: MemoryControllerDeps) {}

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const item = await this.deps.createMemoryItemUseCase.execute(req.userId, req.body ?? {});
      res.status(201).json({ data: item, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const category = req.query.category;
      if (category !== undefined && typeof category !== "string") {
        throw new ValidationError("category must be a single string value");
      }
      const items = await this.deps.listMemoryItemsUseCase.execute(req.userId, { category });
      res.status(200).json({ data: items, meta: { count: items.length } });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const itemId = req.params.itemId;
      if (!itemId || typeof itemId !== "string") throw new ValidationError("itemId path parameter is required");
      const item = await this.deps.updateMemoryItemUseCase.execute(req.userId, itemId, req.body ?? {});
      res.status(200).json({ data: item, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) throw new UnauthorizedError();
      const itemId = req.params.itemId;
      if (!itemId || typeof itemId !== "string") throw new ValidationError("itemId path parameter is required");
      await this.deps.deleteMemoryItemUseCase.execute(req.userId, itemId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
