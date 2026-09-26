import { randomUUID } from "node:crypto";
import { PublicUser, toPublicUser } from "../../domain/auth/types";
import { AppError, ValidationError } from "../../common/errors";
import { isLocked, recordFailedAttempt, recordSuccessfulLogin } from "../../services/auth/lockoutService";
import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

export class InvalidCredentialsError extends AppError {
  constructor() {
    // Deliberately identical message/status for every failure reason
    // (unknown email, wrong password, locked, suspended, disabled) so
    // the response never discloses account existence or state
    // (ARCH-007 §15, §61 enumeration protection).
    super("INVALID_CREDENTIALS", "Invalid email or password", 401);
  }
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: PublicUser;
}

export class LoginUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(input: LoginInput): Promise<LoginResult> {
    const email = input.email?.trim();
    if (!email || !input.password) {
      throw new ValidationError("email and password are required");
    }

    const now = this.deps.clock();
    const user = await this.deps.userRepository.findByEmail(email);

    if (!user) {
      await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
        eventType: "AUTH_LOGIN_FAILURE",
        userId: null,
        outcome: "failure",
        metadata: { reason: "UNKNOWN_EMAIL" },
      });
      throw new InvalidCredentialsError();
    }

    if (user.status === "SUSPENDED" || user.status === "DISABLED") {
      await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
        eventType: "AUTH_LOGIN_FAILURE",
        userId: user.id,
        outcome: "failure",
        metadata: { reason: `ACCOUNT_${user.status}` },
      });
      throw new InvalidCredentialsError();
    }

    if (isLocked(user, now)) {
      await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
        eventType: "AUTH_LOGIN_FAILURE",
        userId: user.id,
        outcome: "failure",
        metadata: { reason: "ACCOUNT_LOCKED" },
      });
      throw new InvalidCredentialsError();
    }

    const passwordValid = await this.deps.passwordService.verify(input.password, user.passwordHash);
    if (!passwordValid) {
      const lockoutState = recordFailedAttempt(
        user,
        now,
        this.deps.config.loginLockoutThreshold,
        this.deps.config.loginLockoutDurationSeconds
      );
      await this.deps.userRepository.update({
        ...user,
        failedLoginCount: lockoutState.failedLoginCount,
        lockedUntil: lockoutState.lockedUntil,
        version: user.version + 1,
        updatedAt: now.toISOString(),
      });
      await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
        eventType: "AUTH_LOGIN_FAILURE",
        userId: user.id,
        outcome: "failure",
        metadata: { reason: "INVALID_PASSWORD" },
      });
      throw new InvalidCredentialsError();
    }

    const resetLockout = recordSuccessfulLogin();
    const updatedUser = {
      ...user,
      failedLoginCount: resetLockout.failedLoginCount,
      lockedUntil: resetLockout.lockedUntil,
      version: user.version + 1,
      updatedAt: now.toISOString(),
    };
    await this.deps.userRepository.update(updatedUser);

    const accessToken = this.deps.tokenService.signAccessToken(user.id, user.role);
    const rawRefreshToken = this.deps.tokenService.generateOpaqueToken();
    const refreshTokenExpiresAt = new Date(
      now.getTime() + this.deps.config.refreshTokenTtlSeconds * 1000
    ).toISOString();
    await this.deps.refreshTokenRepository.insert({
      id: this.deps.idGenerator(),
      userId: user.id,
      tokenHash: this.deps.tokenService.hashOpaqueToken(rawRefreshToken),
      familyId: randomUUID(),
      expiresAt: refreshTokenExpiresAt,
      revokedAt: null,
      replacedByTokenId: null,
      createdAt: now.toISOString(),
    });

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_LOGIN_SUCCESS",
      userId: user.id,
      outcome: "success",
    });

    return {
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt,
      refreshToken: rawRefreshToken,
      refreshTokenExpiresAt,
      user: toPublicUser(updatedUser),
    };
  }
}
