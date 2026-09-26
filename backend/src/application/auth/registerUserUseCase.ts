import { PublicUser, User, toPublicUser } from "../../domain/auth/types";
import { ConflictError, ValidationError } from "../../common/errors";
import { validatePasswordPolicy } from "../../services/auth/passwordService";
import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

export interface RegisterUserInput {
  fullName: string;
  email: string;
  password: string;
}

/**
 * SRS-001-FR-001/002/003/004/005: validate required fields and password
 * policy, enforce email uniqueness, hash the password, create the
 * account PENDING until email verification, and issue a verification
 * token (delivered via the EmailDispatcher seam).
 */
export class RegisterUserUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(input: RegisterUserInput): Promise<PublicUser> {
    const fullName = input.fullName?.trim();
    const email = input.email?.trim();
    const password = input.password;

    if (!fullName) throw new ValidationError("fullName is required");
    if (!email) throw new ValidationError("email is required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError("email is not a valid address");
    if (!password) throw new ValidationError("password is required");

    const policyProblems = validatePasswordPolicy(password);
    if (policyProblems.length > 0) {
      throw new ValidationError(policyProblems.join("; "));
    }

    const existing = await this.deps.userRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const now = this.deps.clock();
    const passwordHash = await this.deps.passwordService.hash(password);
    const user: User = {
      id: this.deps.idGenerator(),
      fullName,
      email,
      passwordHash,
      role: "USER",
      status: "PENDING",
      emailVerified: false,
      failedLoginCount: 0,
      lockedUntil: null,
      version: 1,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    await this.deps.userRepository.insert(user);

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

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_REGISTER",
      userId: user.id,
      outcome: "success",
    });

    return toPublicUser(user);
  }
}
