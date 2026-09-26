import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../../config";
import { UnauthorizedError } from "../../common/errors";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  role?: string | undefined;
  tokenJti?: string | undefined;
  tokenExpiresAt?: string | undefined;
}

export interface RevokedTokenChecker {
  isRevoked(jti: string): Promise<boolean>;
}

export interface AuthMiddlewareOptions {
  /**
   * When supplied, tokens carrying a `jti` claim are checked against
   * this revocation list (ARCH-007 §22, SRS-001-FR-022). Optional so
   * modules that only need identity establishment, not immediate
   * logout-style revocation, aren't forced to wire a repository.
   */
  revokedAccessTokenRepository?: RevokedTokenChecker;
}

/**
 * Establishes the authenticated identity before any protected operation
 * runs (ARCH-003 §8). Downstream code SHALL consume req.userId rather
 * than any client-supplied identity value. A single implementation is
 * shared across modules (ARCH-007 §43) rather than duplicated per route.
 */
export function createAuthMiddleware(options: AuthMiddlewareOptions = {}) {
  return async function requireAuthMiddleware(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): Promise<void> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing bearer token");
    }
    const token = header.slice("Bearer ".length);

    let payload: jwt.JwtPayload | string;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }
    if (typeof payload === "string" || !payload.sub) {
      throw new UnauthorizedError("Invalid token payload");
    }

    const jti = payload.jti ? String(payload.jti) : undefined;
    if (options.revokedAccessTokenRepository && jti) {
      const revoked = await options.revokedAccessTokenRepository.isRevoked(jti);
      if (revoked) {
        throw new UnauthorizedError("Token has been revoked");
      }
    }

    req.userId = String(payload.sub);
    req.role = payload.role ? String(payload.role) : undefined;
    req.tokenJti = jti;
    req.tokenExpiresAt = payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined;
    next();
  };
}

/** Default middleware: identity establishment only, no revocation check. */
export const requireAuth = createAuthMiddleware();
