import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteUserRepository } from "../../../src/repositories/sqlite/userRepository";
import { SqliteRefreshTokenRepository } from "../../../src/repositories/sqlite/refreshTokenRepository";
import { SqliteVerificationTokenRepository } from "../../../src/repositories/sqlite/verificationTokenRepository";
import { SqliteRevokedAccessTokenRepository } from "../../../src/repositories/sqlite/revokedAccessTokenRepository";
import { SqliteAuditEventRepository } from "../../../src/repositories/sqlite/auditEventRepository";
import { RefreshToken, User, VerificationToken } from "../../../src/domain/auth/types";

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    passwordHash: "hashed",
    role: "USER",
    status: "PENDING",
    emailVerified: false,
    failedLoginCount: 0,
    lockedUntil: null,
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("SqliteUserRepository", () => {
  let db: Database.Database;
  let repo: SqliteUserRepository;

  beforeEach(() => {
    db = createDatabase(":memory:");
    repo = new SqliteUserRepository(db);
  });

  afterEach(() => db.close());

  it("round-trips a user by id and by email", async () => {
    const user = makeUser();
    await repo.insert(user);
    expect(await repo.findById("user-1")).toEqual(user);
    expect(await repo.findByEmail("ada@example.com")).toEqual(user);
  });

  it("finds a user by email case-insensitively", async () => {
    await repo.insert(makeUser());
    expect(await repo.findByEmail("ADA@EXAMPLE.COM")).not.toBeNull();
  });

  it("enforces email uniqueness at the database level", async () => {
    await repo.insert(makeUser());
    await expect(repo.insert(makeUser({ id: "user-2" }))).rejects.toThrow();
  });

  it("returns null for an unknown id or email", async () => {
    expect(await repo.findById("nope")).toBeNull();
    expect(await repo.findByEmail("nope@example.com")).toBeNull();
  });

  it("persists updates", async () => {
    await repo.insert(makeUser());
    await repo.update(makeUser({ status: "ACTIVE", emailVerified: true, version: 2 }));
    const updated = await repo.findById("user-1");
    expect(updated?.status).toBe("ACTIVE");
    expect(updated?.emailVerified).toBe(true);
    expect(updated?.version).toBe(2);
  });
});

describe("SqliteRefreshTokenRepository", () => {
  let db: Database.Database;
  let userRepo: SqliteUserRepository;
  let repo: SqliteRefreshTokenRepository;

  beforeEach(async () => {
    db = createDatabase(":memory:");
    userRepo = new SqliteUserRepository(db);
    repo = new SqliteRefreshTokenRepository(db);
    await userRepo.insert(makeUser());
  });

  afterEach(() => db.close());

  function makeToken(overrides: Partial<RefreshToken> = {}): RefreshToken {
    return {
      id: "token-1",
      userId: "user-1",
      tokenHash: "hash-1",
      familyId: "family-1",
      expiresAt: "2026-01-08T00:00:00.000Z",
      revokedAt: null,
      replacedByTokenId: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      ...overrides,
    };
  }

  it("round-trips a refresh token by hash", async () => {
    const token = makeToken();
    await repo.insert(token);
    expect(await repo.findByTokenHash("hash-1")).toEqual(token);
  });

  it("revokes a single token and links its replacement", async () => {
    await repo.insert(makeToken());
    await repo.revoke("token-1", "2026-01-02T00:00:00.000Z", "token-2");
    const found = await repo.findByTokenHash("hash-1");
    expect(found?.revokedAt).toBe("2026-01-02T00:00:00.000Z");
    expect(found?.replacedByTokenId).toBe("token-2");
  });

  it("revokes an entire family but leaves other families untouched", async () => {
    await repo.insert(makeToken({ id: "t1", tokenHash: "h1", familyId: "fam-a" }));
    await repo.insert(makeToken({ id: "t2", tokenHash: "h2", familyId: "fam-a" }));
    await repo.insert(makeToken({ id: "t3", tokenHash: "h3", familyId: "fam-b" }));

    await repo.revokeFamily("fam-a", "2026-01-02T00:00:00.000Z");

    expect((await repo.findByTokenHash("h1"))?.revokedAt).not.toBeNull();
    expect((await repo.findByTokenHash("h2"))?.revokedAt).not.toBeNull();
    expect((await repo.findByTokenHash("h3"))?.revokedAt).toBeNull();
  });

  it("revokes all tokens for a user across multiple families", async () => {
    await repo.insert(makeToken({ id: "t1", tokenHash: "h1", familyId: "fam-a" }));
    await repo.insert(makeToken({ id: "t2", tokenHash: "h2", familyId: "fam-b" }));

    await repo.revokeAllForUser("user-1", "2026-01-02T00:00:00.000Z");

    expect((await repo.findByTokenHash("h1"))?.revokedAt).not.toBeNull();
    expect((await repo.findByTokenHash("h2"))?.revokedAt).not.toBeNull();
  });
});

describe("SqliteVerificationTokenRepository", () => {
  let db: Database.Database;
  let repo: SqliteVerificationTokenRepository;

  beforeEach(async () => {
    db = createDatabase(":memory:");
    await new SqliteUserRepository(db).insert(makeUser());
    repo = new SqliteVerificationTokenRepository(db);
  });

  afterEach(() => db.close());

  function makeToken(overrides: Partial<VerificationToken> = {}): VerificationToken {
    return {
      id: "vtoken-1",
      userId: "user-1",
      type: "EMAIL_VERIFICATION",
      tokenHash: "vhash-1",
      expiresAt: "2026-01-02T00:00:00.000Z",
      usedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      ...overrides,
    };
  }

  it("round-trips and distinguishes token type", async () => {
    await repo.insert(makeToken());
    expect(await repo.findByTokenHash("vhash-1", "EMAIL_VERIFICATION")).not.toBeNull();
    expect(await repo.findByTokenHash("vhash-1", "PASSWORD_RESET")).toBeNull();
  });

  it("marks a token used", async () => {
    await repo.insert(makeToken());
    await repo.markUsed("vtoken-1", "2026-01-01T12:00:00.000Z");
    const found = await repo.findByTokenHash("vhash-1", "EMAIL_VERIFICATION");
    expect(found?.usedAt).toBe("2026-01-01T12:00:00.000Z");
  });
});

describe("SqliteRevokedAccessTokenRepository", () => {
  let db: Database.Database;
  let repo: SqliteRevokedAccessTokenRepository;

  beforeEach(() => {
    db = createDatabase(":memory:");
    repo = new SqliteRevokedAccessTokenRepository(db);
  });

  afterEach(() => db.close());

  it("reports a jti as revoked only after it is inserted", async () => {
    expect(await repo.isRevoked("jti-1")).toBe(false);
    await repo.insert({ jti: "jti-1", expiresAt: "2026-01-01T00:15:00.000Z" });
    expect(await repo.isRevoked("jti-1")).toBe(true);
    expect(await repo.isRevoked("jti-2")).toBe(false);
  });
});

describe("SqliteAuditEventRepository", () => {
  it("inserts without throwing and stores metadata as JSON", async () => {
    const db = createDatabase(":memory:");
    const repo = new SqliteAuditEventRepository(db);
    await repo.insert({
      id: "evt-1",
      eventType: "AUTH_LOGIN_SUCCESS",
      userId: "user-1",
      requestId: null,
      outcome: "success",
      metadata: { ip: "127.0.0.1" },
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    const row = db.prepare("SELECT * FROM audit_events WHERE id = ?").get("evt-1") as { metadata: string };
    expect(JSON.parse(row.metadata)).toEqual({ ip: "127.0.0.1" });
    db.close();
  });
});
