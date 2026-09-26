import Database from "better-sqlite3";
import { AccountStatus, Role, User } from "../../domain/auth/types";
import { UserRepository } from "../auth/types";

interface Row {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: string;
  status: string;
  email_verified: number;
  failed_login_count: number;
  locked_until: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

function toDomain(row: Row): User {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role as Role,
    status: row.status as AccountStatus,
    emailVerified: row.email_verified === 1,
    failedLoginCount: row.failed_login_count,
    lockedUntil: row.locked_until,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Emails are matched case-insensitively but stored as supplied, since
 * SRS-001-FR-003 requires uniqueness without mandating case folding of
 * the display value.
 */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: Database.Database) {}

  async findById(userId: string): Promise<User | null> {
    const row = this.db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = this.db
      .prepare("SELECT * FROM users WHERE LOWER(email) = ?")
      .get(normalizeEmail(email)) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async insert(user: User): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO users (id, full_name, email, password_hash, role, status, email_verified, failed_login_count, locked_until, version, created_at, updated_at)
         VALUES (@id, @fullName, @email, @passwordHash, @role, @status, @emailVerified, @failedLoginCount, @lockedUntil, @version, @createdAt, @updatedAt)`
      )
      .run(this.toRow(user));
  }

  async update(user: User): Promise<void> {
    this.db
      .prepare(
        `UPDATE users SET
           full_name = @fullName,
           email = @email,
           password_hash = @passwordHash,
           role = @role,
           status = @status,
           email_verified = @emailVerified,
           failed_login_count = @failedLoginCount,
           locked_until = @lockedUntil,
           version = @version,
           updated_at = @updatedAt
         WHERE id = @id`
      )
      .run(this.toRow(user));
  }

  private toRow(user: User) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified ? 1 : 0,
      failedLoginCount: user.failedLoginCount,
      lockedUntil: user.lockedUntil,
      version: user.version,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
