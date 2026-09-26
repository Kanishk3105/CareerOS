import { ValidationError } from "../../common/errors";
import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

/**
 * SRS-001-FR-009/010/011: verification tokens are single-use and
 * expiring. Successful verification activates a PENDING account
 * (ARCH-007 §9 "Verification Process -> Account Activated").
 */
export class ConfirmEmailVerificationUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(rawToken: string): Promise<void> {
    if (!rawToken) {
      throw new ValidationError("token is required");
    }

    const now = this.deps.clock();
    const tokenHash = this.deps.tokenService.hashOpaqueToken(rawToken);
    const verificationToken = await this.deps.verificationTokenRepository.findByTokenHash(
      tokenHash,
      "EMAIL_VERIFICATION"
    );

    const invalid =
      !verificationToken ||
      verificationToken.usedAt !== null ||
      new Date(verificationToken.expiresAt).getTime() <= now.getTime();
    if (invalid) {
      throw new ValidationError("Invalid or expired verification token");
    }

    const user = await this.deps.userRepository.findById(verificationToken!.userId);
    if (!user) {
      throw new ValidationError("Invalid or expired verification token");
    }

    await this.deps.userRepository.update({
      ...user,
      emailVerified: true,
      status: user.status === "PENDING" ? "ACTIVE" : user.status,
      version: user.version + 1,
      updatedAt: now.toISOString(),
    });
    await this.deps.verificationTokenRepository.markUsed(verificationToken!.id, now.toISOString());

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_EMAIL_VERIFIED",
      userId: user.id,
      outcome: "success",
    });
  }
}

export class ResendEmailVerificationUseCase {
  constructor(private readonly deps: AuthDeps) {}

  /** Silently no-ops for unknown or already-verified users (enumeration protection). */
  async execute(userId: string): Promise<void> {
    const user = await this.deps.userRepository.findById(userId);
    if (!user || user.emailVerified) {
      return;
    }

    const now = this.deps.clock();
    const rawToken = this.deps.tokenService.generateOpaqueToken();
    await this.deps.verificationTokenRepository.insert({
      id: this.deps.idGenerator(),
      userId: user.id,
      type: "EMAIL_VERIFICATION",
      tokenHash: this.deps.tokenService.hashOpaqueToken(rawToken),
      expiresAt: new Date(now.getTime() + this.deps.config.emailVerificationTtlSeconds * 1000).toISOString(),
      usedAt: null,
      createdAt: now.toISOString(),
    });
    await this.deps.emailDispatcher.sendVerificationEmail(user, rawToken);
  }
}
