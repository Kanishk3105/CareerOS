import { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { AppError } from "../common/errors";

/**
 * Centralized error handling (ARCH-003 §12). Internal implementation
 * details are never exposed to clients (ARCH-003 §11).
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const requestId = randomUUID();
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        request_id: requestId,
      },
    });
    return;
  }
  // body-parser failures are the client's, not ours.
  const type = (err as { type?: unknown } | null)?.type;
  if (type === "entity.too.large") {
    res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The request body is too large", request_id: requestId } });
    return;
  }
  if (type === "entity.parse.failed" || type === "encoding.unsupported" || type === "charset.unsupported") {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: "The request body could not be read", request_id: requestId } });
    return;
  }
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred", request_id: requestId },
  });
}
