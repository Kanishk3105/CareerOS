import {
  AuditEvent,
  RefreshToken,
  RevokedAccessToken,
  User,
  VerificationToken,
  VerificationTokenType,
} from "../../domain/auth/types";

export interface UserRepository {
  findById(userId: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  insert(user: User): Promise<void>;
  update(user: User): Promise<void>;
}

export interface RefreshTokenRepository {
  insert(token: RefreshToken): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<RefreshToken | null>;
  revoke(tokenId: string, revokedAt: string, replacedByTokenId: string | null): Promise<void>;
  revokeFamily(familyId: string, revokedAt: string): Promise<void>;
  revokeAllForUser(userId: string, revokedAt: string): Promise<void>;
}

export interface VerificationTokenRepository {
  insert(token: VerificationToken): Promise<void>;
  findByTokenHash(tokenHash: string, type: VerificationTokenType): Promise<VerificationToken | null>;
  markUsed(tokenId: string, usedAt: string): Promise<void>;
}

export interface RevokedAccessTokenRepository {
  insert(entry: RevokedAccessToken): Promise<void>;
  isRevoked(jti: string): Promise<boolean>;
}

export interface AuditEventRepository {
  insert(event: AuditEvent): Promise<void>;
  /** The user's own events, newest first. */
  listByUser(userId: string, limit: number): Promise<AuditEvent[]>;
}
