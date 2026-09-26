import Database from "better-sqlite3";
import { RefreshToken } from "../../domain/auth/types";
import { RefreshTokenRepository } from "../auth/types";

interface Row {
  id: string;
  user_id: string;
  token_hash: string;
  family_id: string;
  expires_at: string;
  revoked_at: string | null;
  replaced_by_token_id: string | null;
  created_at: string;
}

function toDomain(row: Row): RefreshToken {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    familyId: row.family_id,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    replacedByTokenId: row.replaced_by_token_id,
    createdAt: row.created_at,
  };
}

export class SqliteRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly db: Database.Database) {}

  async insert(token: RefreshToken): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, expires_at, revoked_at, replaced_by_token_id, created_at)
         VALUES (@id, @userId, @tokenHash, @familyId, @expiresAt, @revokedAt, @replacedByTokenId, @createdAt)`
      )
      .run(token);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const row = this.db.prepare("SELECT * FROM refresh_tokens WHERE token_hash = ?").get(tokenHash) as
      | Row
      | undefined;
    return row ? toDomain(row) : null;
  }

  async revoke(tokenId: string, revokedAt: string, replacedByTokenId: string | null): Promise<void> {
    this.db
      .prepare("UPDATE refresh_tokens SET revoked_at = ?, replaced_by_token_id = ? WHERE id = ?")
      .run(revokedAt, replacedByTokenId, tokenId);
  }

  async revokeFamily(familyId: string, revokedAt: string): Promise<void> {
    this.db
      .prepare("UPDATE refresh_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL")
      .run(revokedAt, familyId);
  }

  async revokeAllForUser(userId: string, revokedAt: string): Promise<void> {
    this.db
      .prepare("UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
      .run(revokedAt, userId);
  }
}
