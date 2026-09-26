import Database from "better-sqlite3";
import { VerificationToken, VerificationTokenType } from "../../domain/auth/types";
import { VerificationTokenRepository } from "../auth/types";

interface Row {
  id: string;
  user_id: string;
  type: string;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

function toDomain(row: Row): VerificationToken {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as VerificationTokenType,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    createdAt: row.created_at,
  };
}

export class SqliteVerificationTokenRepository implements VerificationTokenRepository {
  constructor(private readonly db: Database.Database) {}

  async insert(token: VerificationToken): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO verification_tokens (id, user_id, type, token_hash, expires_at, used_at, created_at)
         VALUES (@id, @userId, @type, @tokenHash, @expiresAt, @usedAt, @createdAt)`
      )
      .run(token);
  }

  async findByTokenHash(tokenHash: string, type: VerificationTokenType): Promise<VerificationToken | null> {
    const row = this.db
      .prepare("SELECT * FROM verification_tokens WHERE token_hash = ? AND type = ?")
      .get(tokenHash, type) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async markUsed(tokenId: string, usedAt: string): Promise<void> {
    this.db.prepare("UPDATE verification_tokens SET used_at = ? WHERE id = ?").run(usedAt, tokenId);
  }
}
