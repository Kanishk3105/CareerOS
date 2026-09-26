import { Router } from "express";
import { AuthController } from "../controllers/authController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rateLimiter";

export function createAuthRoutes(controller: AuthController, authOptions: AuthMiddlewareOptions): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  // Stricter limits for high-value/brute-force-prone endpoints (ARCH-007 §17, §91).
  const strictLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10, keyPrefix: "auth-strict" });
  const normalLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 60, keyPrefix: "auth-normal" });
  // Refresh has its own bucket: the web client calls it on every page load
  // to restore the session, and refresh tokens are 256-bit random values
  // (not guessable), so sharing the strict login bucket would only lock
  // out legitimate users who reload a few times.
  const refreshLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 120, keyPrefix: "auth-refresh" });

  router.post("/register", strictLimiter, controller.register);
  router.post("/login", strictLimiter, controller.login);
  router.post("/refresh", refreshLimiter, controller.refresh);
  router.post("/logout", normalLimiter, requireAuth, controller.logout);
  router.post("/change-password", normalLimiter, requireAuth, controller.changePassword);
  router.post("/password-reset/request", strictLimiter, controller.requestPasswordReset);
  router.post("/password-reset/confirm", strictLimiter, controller.confirmPasswordReset);
  router.post("/verify-email", normalLimiter, controller.confirmEmailVerification);
  router.post("/verify-email/resend", normalLimiter, requireAuth, controller.resendEmailVerification);
  router.get("/session", normalLimiter, requireAuth, controller.session);

  return router;
}
