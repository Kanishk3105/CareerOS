import { createHash, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { Role } from "../../domain/auth/types";

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  jti: string;
  exp: number;
  iat: number;
}

export interface SignedAccessToken {
  token: string;
  jti: string;
  expiresAt: string;
}

/**
 * Access tokens are short-lived signed JWTs (ARCH-007 §19). Refresh and
 * verification tokens are opaque random strings: only their SHA-256
 * hash is ever persisted (ARCH-007 §20, §28), so a database read alone
 * can never yield a usable credential.
 */
export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly accessTokenTtlSeconds: number
  ) {}

  signAccessToken(userId: string, role: Role): SignedAccessToken {
    const jti = randomUUID();
    const token = jwt.sign({ role, jti }, this.secret, {
      subject: userId,
      expiresIn: this.accessTokenTtlSeconds,
    });
    const decoded = jwt.decode(token) as { exp: number };
    return { token, jti, expiresAt: new Date(decoded.exp * 1000).toISOString() };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    const payload = jwt.verify(token, this.secret);
    if (typeof payload === "string" || !payload.sub || !payload.jti) {
      throw new Error("Invalid token payload");
    }
    return {
      sub: String(payload.sub),
      role: payload.role as Role,
      jti: String(payload.jti),
      exp: Number(payload.exp),
      iat: Number(payload.iat),
    };
  }

  generateOpaqueToken(): string {
    return randomBytes(32).toString("hex");
  }

  hashOpaqueToken(rawToken: string): string {
    return createHash("sha256").update(rawToken).digest("hex");
  }
}
