import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAuthTestHarness, AuthTestHarness, VALID_PASSWORD } from "../../auth-harness";
import { RegisterUserUseCase } from "../../../src/application/auth/registerUserUseCase";
import { LoginUseCase } from "../../../src/application/auth/loginUseCase";
import { RefreshTokenUseCase } from "../../../src/application/auth/refreshTokenUseCase";
import { LogoutUseCase } from "../../../src/application/auth/logoutUseCase";
import { UnauthorizedError } from "../../../src/common/errors";

async function registerAndLogin(h: AuthTestHarness) {
  await new RegisterUserUseCase(h.deps).execute({
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    password: VALID_PASSWORD,
  });
  return new LoginUseCase(h.deps).execute({ email: "ada@example.com", password: VALID_PASSWORD });
}

describe("RefreshTokenUseCase", () => {
  let h: AuthTestHarness;

  beforeEach(() => {
    h = createAuthTestHarness();
  });

  afterEach(() => {
    h.db.close();
  });

  it("issues a new access+refresh token pair and invalidates the old refresh token", async () => {
    const login = await registerAndLogin(h);
    const refreshed = await new RefreshTokenUseCase(h.deps).execute(login.refreshToken);

    expect(refreshed.accessToken).not.toBe(login.accessToken);
    expect(refreshed.refreshToken).not.toBe(login.refreshToken);

    // The old refresh token can no longer be used for a normal refresh...
    await expect(new RefreshTokenUseCase(h.deps).execute(login.refreshToken)).rejects.toThrow(UnauthorizedError);
  });

  it("detects refresh-token reuse and revokes the whole token family", async () => {
    const login = await registerAndLogin(h);
    const refreshUseCase = new RefreshTokenUseCase(h.deps);

    const first = await refreshUseCase.execute(login.refreshToken);
    // Reusing the already-rotated original token is reuse of a revoked token.
    await expect(refreshUseCase.execute(login.refreshToken)).rejects.toThrow(UnauthorizedError);

    // Reuse detection must also revoke the token that reuse produced,
    // so the legitimate chain is dead too (fail-safe on suspected theft).
    await expect(refreshUseCase.execute(first.refreshToken)).rejects.toThrow(UnauthorizedError);
  });

  it("rejects an unknown refresh token", async () => {
    await expect(new RefreshTokenUseCase(h.deps).execute("not-a-real-token")).rejects.toThrow(UnauthorizedError);
  });

  it("rejects an expired refresh token", async () => {
    const shortLivedHarness = createAuthTestHarness({ refreshTokenTtlSeconds: 1 });
    const login = await registerAndLogin(shortLivedHarness);
    shortLivedHarness.setClock(new Date(Date.parse("2026-01-01T00:00:00.000Z") + 5000));

    await expect(new RefreshTokenUseCase(shortLivedHarness.deps).execute(login.refreshToken)).rejects.toThrow(
      UnauthorizedError
    );
    shortLivedHarness.db.close();
  });
});

describe("LogoutUseCase", () => {
  let h: AuthTestHarness;

  beforeEach(() => {
    h = createAuthTestHarness();
  });

  afterEach(() => {
    h.db.close();
  });

  it("revokes the access token jti so it is reported as revoked afterward", async () => {
    const login = await registerAndLogin(h);
    const accessPayload = h.deps.tokenService.verifyAccessToken(login.accessToken);

    await new LogoutUseCase(h.deps).execute({
      userId: login.user.id,
      accessTokenJti: accessPayload.jti,
      accessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
    });

    expect(await h.deps.revokedAccessTokenRepository.isRevoked(accessPayload.jti)).toBe(true);
  });

  it("revokes the refresh token family so it cannot be used to get a new access token", async () => {
    const login = await registerAndLogin(h);
    const accessPayload = h.deps.tokenService.verifyAccessToken(login.accessToken);

    await new LogoutUseCase(h.deps).execute({
      userId: login.user.id,
      accessTokenJti: accessPayload.jti,
      accessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
      refreshToken: login.refreshToken,
    });

    await expect(new RefreshTokenUseCase(h.deps).execute(login.refreshToken)).rejects.toThrow(UnauthorizedError);
  });

  it("does not revoke another user's refresh token even if presented", async () => {
    const loginA = await registerAndLogin(h);
    await new RegisterUserUseCase(h.deps).execute({
      fullName: "Bob",
      email: "bob@example.com",
      password: VALID_PASSWORD,
    });
    const loginB = await new LoginUseCase(h.deps).execute({ email: "bob@example.com", password: VALID_PASSWORD });

    const accessPayload = h.deps.tokenService.verifyAccessToken(loginA.accessToken);
    await new LogoutUseCase(h.deps).execute({
      userId: loginA.user.id,
      accessTokenJti: accessPayload.jti,
      accessTokenExpiresAt: new Date(accessPayload.exp * 1000).toISOString(),
      refreshToken: loginB.refreshToken, // attempting to log out with someone else's refresh token
    });

    // Bob's refresh token must still work.
    await expect(new RefreshTokenUseCase(h.deps).execute(loginB.refreshToken)).resolves.toBeDefined();
  });
});
