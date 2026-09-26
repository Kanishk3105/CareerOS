import Database from "better-sqlite3";
import { RevokedAccessToken } from "../../domain/auth/types";
import { RevokedAccessTokenRepository } from "../auth/types";

export class SqliteRevokedAccessTokenRepository implements RevokedAccessTokenRepository {
  constructor(private readonly db: Database.Database) {}

  async insert(entry: RevokedAccessToken): Promise<void> {
    this.db
      .prepare("INSERT OR REPLACE INTO revoked_access_tokens (jti, expires_at) VALUES (?, ?)")
      .run(entry.jti, entry.expiresAt);
  }

  async isRevoked(jti: string): Promise<boolean> {
    const row = this.db.prepare("SELECT 1 FROM revoked_access_tokens WHERE jti = ?").get(jti);
    return row !== undefined;
  }
}
