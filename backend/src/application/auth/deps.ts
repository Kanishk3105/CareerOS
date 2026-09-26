import {
  AuditEventRepository,
  RefreshTokenRepository,
  RevokedAccessTokenRepository,
  UserRepository,
  VerificationTokenRepository,
} from "../../repositories/auth/types";
import { PasswordService } from "../../services/auth/passwordService";
import { TokenService } from "../../services/auth/tokenService";
import { EmailDispatcher } from "../../services/auth/emailDispatcher";

export interface AuthConfig {
  refreshTokenTtlSeconds: number;
  emailVerificationTtlSeconds: number;
  passwordResetTtlSeconds: number;
  loginLockoutThreshold: number;
  loginLockoutDurationSeconds: number;
}

export interface AuthDeps {
  userRepository: UserRepository;
  refreshTokenRepository: RefreshTokenRepository;
  verificationTokenRepository: VerificationTokenRepository;
  revokedAccessTokenRepository: RevokedAccessTokenRepository;
  auditEventRepository: AuditEventRepository;
  passwordService: PasswordService;
  tokenService: TokenService;
  emailDispatcher: EmailDispatcher;
  config: AuthConfig;
  clock: () => Date;
  idGenerator: () => string;
}
