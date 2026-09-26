import { NextFunction, Request, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { RegisterUserUseCase } from "../../application/auth/registerUserUseCase";
import { LoginUseCase } from "../../application/auth/loginUseCase";
import { RefreshTokenUseCase } from "../../application/auth/refreshTokenUseCase";
import { LogoutUseCase } from "../../application/auth/logoutUseCase";
import { ChangePasswordUseCase } from "../../application/auth/changePasswordUseCase";
import { RequestPasswordResetUseCase, ConfirmPasswordResetUseCase } from "../../application/auth/passwordResetUseCase";
import {
  ConfirmEmailVerificationUseCase,
  ResendEmailVerificationUseCase,
} from "../../application/auth/emailVerificationUseCase";
import { GetSessionUseCase } from "../../application/auth/sessionUseCase";
import { UnauthorizedError } from "../../common/errors";
import { clearRefreshCookie, isWebClient, readRefreshCookie, setRefreshCookie, withoutRefreshToken } from "../refreshCookie";

export interface AuthControllerDeps {
  registerUserUseCase: RegisterUserUseCase;
  loginUseCase: LoginUseCase;
  refreshTokenUseCase: RefreshTokenUseCase;
  logoutUseCase: LogoutUseCase;
  changePasswordUseCase: ChangePasswordUseCase;
  requestPasswordResetUseCase: RequestPasswordResetUseCase;
  confirmPasswordResetUseCase: ConfirmPasswordResetUseCase;
  confirmEmailVerificationUseCase: ConfirmEmailVerificationUseCase;
  resendEmailVerificationUseCase: ResendEmailVerificationUseCase;
  getSessionUseCase: GetSessionUseCase;
}

/** Controllers stay thin: request/response plumbing only (ARCH-003 §14). */
export class AuthController {
  constructor(private readonly deps: AuthControllerDeps) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await this.deps.registerUserUseCase.execute(req.body ?? {});
      res.status(201).json({ data: user, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.deps.loginUseCase.execute(req.body ?? {});
      if (isWebClient(req)) {
        setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);
        res.status(200).json({ data: withoutRefreshToken(result), meta: {} });
        return;
      }
      res.status(200).json({ data: result, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const web = isWebClient(req);
    // The cookie is only consulted for web clients (CSRF guard, see refreshCookie.ts).
    const cookieToken = web ? readRefreshCookie(req) : undefined;
    try {
      const result = await this.deps.refreshTokenUseCase.execute(req.body?.refreshToken ?? cookieToken);
      if (web) {
        setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);
        res.status(200).json({ data: withoutRefreshToken(result), meta: {} });
        return;
      }
      res.status(200).json({ data: result, meta: {} });
    } catch (err) {
      // A dead cookie (expired, revoked, reused) is removed so the client stops presenting it.
      if (cookieToken) clearRefreshCookie(res);
      next(err);
    }
  };

  logout = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId || !req.tokenJti || !req.tokenExpiresAt) {
        throw new UnauthorizedError();
      }
      const web = isWebClient(req);
      await this.deps.logoutUseCase.execute({
        userId: req.userId,
        accessTokenJti: req.tokenJti,
        accessTokenExpiresAt: req.tokenExpiresAt,
        refreshToken: req.body?.refreshToken ?? (web ? readRefreshCookie(req) : undefined),
      });
      if (web) clearRefreshCookie(res);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId || !req.tokenJti || !req.tokenExpiresAt) {
        throw new UnauthorizedError();
      }
      await this.deps.changePasswordUseCase.execute({
        userId: req.userId,
        currentPassword: req.body?.currentPassword,
        newPassword: req.body?.newPassword,
        currentAccessTokenJti: req.tokenJti,
        currentAccessTokenExpiresAt: req.tokenExpiresAt,
      });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  requestPasswordReset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.deps.requestPasswordResetUseCase.execute(req.body?.email);
      res.status(200).json({
        data: { message: "If the account is eligible, recovery instructions have been sent." },
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  };

  confirmPasswordReset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.deps.confirmPasswordResetUseCase.execute(req.body?.token, req.body?.newPassword);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  confirmEmailVerification = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.deps.confirmEmailVerificationUseCase.execute(req.body?.token);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  resendEmailVerification = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        throw new UnauthorizedError();
      }
      await this.deps.resendEmailVerificationUseCase.execute(req.userId);
      res.status(202).json({ data: { message: "Verification email requested." }, meta: {} });
    } catch (err) {
      next(err);
    }
  };

  session = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.userId) {
        throw new UnauthorizedError();
      }
      const session = await this.deps.getSessionUseCase.execute(req.userId);
      res.status(200).json({ data: session, meta: {} });
    } catch (err) {
      next(err);
    }
  };
}
