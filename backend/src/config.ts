export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-me-in-production",
  dbPath: process.env.DB_PATH ?? ":memory:",

  // Authentication (ARCH-007). Defaults are documented engineering choices,
  // not requirements pulled from a spec that leaves exact numbers open.
  accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 15 * 60),
  refreshTokenTtlSeconds: Number(process.env.REFRESH_TOKEN_TTL_SECONDS ?? 7 * 24 * 60 * 60),
  emailVerificationTtlSeconds: Number(process.env.EMAIL_VERIFICATION_TTL_SECONDS ?? 24 * 60 * 60),
  passwordResetTtlSeconds: Number(process.env.PASSWORD_RESET_TTL_SECONDS ?? 60 * 60),
  loginLockoutThreshold: Number(process.env.LOGIN_LOCKOUT_THRESHOLD ?? 5),
  loginLockoutDurationSeconds: Number(process.env.LOGIN_LOCKOUT_DURATION_SECONDS ?? 15 * 60),
  bcryptCostFactor: Number(process.env.BCRYPT_COST_FACTOR ?? 12),

  // Cookies are Secure (HTTPS-only) in production; local dev runs on http://localhost.
  secureCookies: process.env.SECURE_COOKIES ? process.env.SECURE_COOKIES === "true" : process.env.NODE_ENV === "production",
};

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in production");
}
