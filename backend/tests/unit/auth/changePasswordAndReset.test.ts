import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAuthTestHarness, AuthTestHarness, VALID_PASSWORD } from "../../auth-harness";
import { RegisterUserUseCase } from "../../../src/application/auth/registerUserUseCase";
import { LoginUseCase } from "../../../src/application/auth/loginUseCase";
import { RefreshTokenUseCase } from "../../../src/application/auth/refreshTokenUseCase";
import { ChangePasswordUseCase } from "../../../src/application/auth/changePasswordUseCase";
import {
  ConfirmPasswordResetUseCase,
  RequestPasswordResetUseCase,
} from "../../../src/application/auth/passwordResetUseCase";
import {
  ConfirmEmailVerificationUseCase,
  ResendEmailVerificationUseCase,
} from "../../../src/application/auth/emailVerificationUseCase";
import { UnauthorizedError, ValidationError } from "../../../src/common/errors";

async function registerAndLogin(h: AuthTestHarness) {
  await new RegisterUserUseCase(h.deps).execute({
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    password: VALID_PASSWORD,
  });
  return new LoginUseCase(h.deps).execute({ email: "ada@example.com", password: VALID_PASSWORD });
}

describe("ChangePasswordUseCase", () => {
  let h: AuthTestHarness;

  beforeEach(() => {
    h = createAuthTestHarness();
  });

  afterEach(() => {
    h.db.close();
  });

  it("changes the password and the new password can log in", async () => {
    const login = await registerAndLogin(h);
    const accessPayload = h.deps.tokenService.verifyAccessToken(login.accessToken);

    await new ChangePasswordUseCase(h.deps).execute({
      userId: login.user.id,
      currentPassword: VALID_PASSWORD,
      newPassword: "N3wStr0ng!Password",
      currentAccessTokenJti: accessPayload.jti,
      currentAccessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
    });

    const relogin = await new LoginUseCase(h.deps).execute({
      email: "ada@example.com",
      password: "N3wStr0ng!Password",
    });
    expect(relogin.accessToken).toEqual(expect.any(String));
  });

  it("rejects an incorrect current password", async () => {
    const login = await registerAndLogin(h);
    const accessPayload = h.deps.tokenService.verifyAccessToken(login.accessToken);

    await expect(
      new ChangePasswordUseCase(h.deps).execute({
        userId: login.user.id,
        currentPassword: "WrongPassword1!",
        newPassword: "N3wStr0ng!Password",
        currentAccessTokenJti: accessPayload.jti,
        currentAccessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
      })
    ).rejects.toThrow(UnauthorizedError);
  });

  it("rejects a new password that fails the complexity policy", async () => {
    const login = await registerAndLogin(h);
    const accessPayload = h.deps.tokenService.verifyAccessToken(login.accessToken);

    await expect(
      new ChangePasswordUseCase(h.deps).execute({
        userId: login.user.id,
        currentPassword: VALID_PASSWORD,
        newPassword: "short",
        currentAccessTokenJti: accessPayload.jti,
        currentAccessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
      })
    ).rejects.toThrow(ValidationError);
  });

  it("revokes all existing refresh tokens and the current access token", async () => {
    const login = await registerAndLogin(h);
    const accessPayload = h.deps.tokenService.verifyAccessToken(login.accessToken);

    await new ChangePasswordUseCase(h.deps).execute({
      userId: login.user.id,
      currentPassword: VALID_PASSWORD,
      newPassword: "N3wStr0ng!Password",
      currentAccessTokenJti: accessPayload.jti,
      currentAccessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
    });

    await expect(new RefreshTokenUseCase(h.deps).execute(login.refreshToken)).rejects.toThrow(UnauthorizedError);
    expect(await h.deps.revokedAccessTokenRepository.isRevoked(accessPayload.jti)).toBe(true);
  });
});

describe("Password reset flow", () => {
  let h: AuthTestHarness;

  beforeEach(() => {
    h = createAuthTestHarness();
  });

  afterEach(() => {
    h.db.close();
  });

  it("resets the password with a valid token and invalidates existing sessions", async () => {
    const login = await registerAndLogin(h);
    await new RequestPasswordResetUseCase(h.deps).execute("ada@example.com");
    const rawToken = h.emailDispatcher.passwordResetEmails[0]!.rawToken;

    await new ConfirmPasswordResetUseCase(h.deps).execute(rawToken, "N3wStr0ng!Password");

    await expect(new RefreshTokenUseCase(h.deps).execute(login.refreshToken)).rejects.toThrow(UnauthorizedError);
    const relogin = await new LoginUseCase(h.deps).execute({
      email: "ada@example.com",
      password: "N3wStr0ng!Password",
    });
    expect(relogin.accessToken).toEqual(expect.any(String));
  });

  it("does not send an email or error for an unknown address (no enumeration)", async () => {
    await expect(new RequestPasswordResetUseCase(h.deps).execute("nobody@example.com")).resolves.toBeUndefined();
    expect(h.emailDispatcher.passwordResetEmails).toHaveLength(0);
  });

  it("rejects reusing an already-used reset token", async () => {
    await registerAndLogin(h);
    await new RequestPasswordResetUseCase(h.deps).execute("ada@example.com");
    const rawToken = h.emailDispatcher.passwordResetEmails[0]!.rawToken;

    await new ConfirmPasswordResetUseCase(h.deps).execute(rawToken, "N3wStr0ng!Password");
    await expect(
      new ConfirmPasswordResetUseCase(h.deps).execute(rawToken, "AnotherStr0ng!Pass")
    ).rejects.toThrow(ValidationError);
  });

  it("rejects an expired reset token", async () => {
    const shortHarness = createAuthTestHarness({ passwordResetTtlSeconds: 1 });
    await new RegisterUserUseCase(shortHarness.deps).execute({
      fullName: "Ada",
      email: "ada@example.com",
      password: VALID_PASSWORD,
    });
    await new RequestPasswordResetUseCase(shortHarness.deps).execute("ada@example.com");
    const rawToken = shortHarness.emailDispatcher.passwordResetEmails[0]!.rawToken;

    shortHarness.setClock(new Date(Date.parse("2026-01-01T00:00:00.000Z") + 5000));
    await expect(
      new ConfirmPasswordResetUseCase(shortHarness.deps).execute(rawToken, "N3wStr0ng!Password")
    ).rejects.toThrow(ValidationError);
    shortHarness.db.close();
  });

  it("rejects a bogus reset token", async () => {
    await expect(
      new ConfirmPasswordResetUseCase(h.deps).execute("not-a-real-token", "N3wStr0ng!Password")
    ).rejects.toThrow(ValidationError);
  });
});

describe("Email verification flow", () => {
  let h: AuthTestHarness;

  beforeEach(() => {
    h = createAuthTestHarness();
  });

  afterEach(() => {
    h.db.close();
  });

  it("activates a PENDING account on successful verification", async () => {
    const user = await new RegisterUserUseCase(h.deps).execute({
      fullName: "Ada",
      email: "ada@example.com",
      password: VALID_PASSWORD,
    });
    const rawToken = h.emailDispatcher.verificationEmails[0]!.rawToken;

    await new ConfirmEmailVerificationUseCase(h.deps).execute(rawToken);

    const stored = await h.deps.userRepository.findById(user.id);
    expect(stored?.status).toBe("ACTIVE");
    expect(stored?.emailVerified).toBe(true);
  });

  it("rejects an already-used verification token", async () => {
    await new RegisterUserUseCase(h.deps).execute({
      fullName: "Ada",
      email: "ada@example.com",
      password: VALID_PASSWORD,
    });
    const rawToken = h.emailDispatcher.verificationEmails[0]!.rawToken;

    await new ConfirmEmailVerificationUseCase(h.deps).execute(rawToken);
    await expect(new ConfirmEmailVerificationUseCase(h.deps).execute(rawToken)).rejects.toThrow(ValidationError);
  });

  it("resend is a silent no-op for an already-verified user", async () => {
    const user = await new RegisterUserUseCase(h.deps).execute({
      fullName: "Ada",
      email: "ada@example.com",
      password: VALID_PASSWORD,
    });
    const rawToken = h.emailDispatcher.verificationEmails[0]!.rawToken;
    await new ConfirmEmailVerificationUseCase(h.deps).execute(rawToken);

    await new ResendEmailVerificationUseCase(h.deps).execute(user.id);
    expect(h.emailDispatcher.verificationEmails).toHaveLength(1); // no new email sent
  });
});
