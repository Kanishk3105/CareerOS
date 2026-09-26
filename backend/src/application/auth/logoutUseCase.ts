import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

export interface LogoutInput {
  userId: string;
  accessTokenJti: string;
  accessTokenExpiresAt: string;
  refreshToken?: string;
}

/**
 * SRS-001-FR-021..024: logout revokes the presented access token
 * immediately (checked by the auth middleware's revocation list) and
 * revokes the entire refresh-token family tied to this session, so
 * neither credential remains usable afterward.
 */
export class LogoutUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(input: LogoutInput): Promise<void> {
    const now = this.deps.clock();

    await this.deps.revokedAccessTokenRepository.insert({
      jti: input.accessTokenJti,
      expiresAt: input.accessTokenExpiresAt,
    });

    if (input.refreshToken) {
      const tokenHash = this.deps.tokenService.hashOpaqueToken(input.refreshToken);
      const existing = await this.deps.refreshTokenRepository.findByTokenHash(tokenHash);
      if (existing && existing.userId === input.userId) {
        await this.deps.refreshTokenRepository.revokeFamily(existing.familyId, now.toISOString());
      }
    }

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_LOGOUT",
      userId: input.userId,
      outcome: "success",
    });
  }
}
