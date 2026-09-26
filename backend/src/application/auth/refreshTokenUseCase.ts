import { UnauthorizedError, ValidationError } from "../../common/errors";
import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

export interface RefreshTokenResult {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

/**
 * Refresh-token rotation with reuse detection (ARCH-007 §21). A stolen,
 * already-rotated token being replayed revokes the whole token family
 * rather than being silently accepted.
 */
export class RefreshTokenUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(rawRefreshToken: string): Promise<RefreshTokenResult> {
    if (!rawRefreshToken) {
      throw new ValidationError("refreshToken is required");
    }
    const now = this.deps.clock();
    const tokenHash = this.deps.tokenService.hashOpaqueToken(rawRefreshToken);
    const existing = await this.deps.refreshTokenRepository.findByTokenHash(tokenHash);

    if (!existing) {
      throw new UnauthorizedError("Invalid refresh token");
    }

    if (existing.revokedAt !== null) {
      await this.deps.refreshTokenRepository.revokeFamily(existing.familyId, now.toISOString());
      await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
        eventType: "AUTH_REFRESH_TOKEN_REUSE_DETECTED",
        userId: existing.userId,
        outcome: "failure",
      });
      throw new UnauthorizedError("Refresh token has been revoked");
    }

    if (new Date(existing.expiresAt).getTime() <= now.getTime()) {
      throw new UnauthorizedError("Refresh token expired");
    }

    const user = await this.deps.userRepository.findById(existing.userId);
    if (!user || user.status === "SUSPENDED" || user.status === "DISABLED") {
      throw new UnauthorizedError("Account is not available");
    }

    const rawNewRefreshToken = this.deps.tokenService.generateOpaqueToken();
    const refreshTokenExpiresAt = new Date(
      now.getTime() + this.deps.config.refreshTokenTtlSeconds * 1000
    ).toISOString();
    const newTokenId = this.deps.idGenerator();

    await this.deps.refreshTokenRepository.insert({
      id: newTokenId,
      userId: user.id,
      tokenHash: this.deps.tokenService.hashOpaqueToken(rawNewRefreshToken),
      familyId: existing.familyId,
      expiresAt: refreshTokenExpiresAt,
      revokedAt: null,
      replacedByTokenId: null,
      createdAt: now.toISOString(),
    });
    await this.deps.refreshTokenRepository.revoke(existing.id, now.toISOString(), newTokenId);

    const accessToken = this.deps.tokenService.signAccessToken(user.id, user.role);

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_TOKEN_REFRESHED",
      userId: user.id,
      outcome: "success",
    });

    return {
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt,
      refreshToken: rawNewRefreshToken,
      refreshTokenExpiresAt,
    };
  }
}
