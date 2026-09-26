import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { CapturingEmailDispatcher } from "../auth-harness";

const VALID_PASSWORD = "Str0ng!Passw0rd";

async function register(app: BuiltApp["app"], overrides: Partial<{ fullName: string; email: string; password: string }> = {}) {
  return request(app)
    .post("/api/v1/auth/register")
    .send({ fullName: "Ada Lovelace", email: "ada@example.com", password: VALID_PASSWORD, ...overrides });
}

describe("Auth HTTP API", () => {
  let built: BuiltApp;
  let emailDispatcher: CapturingEmailDispatcher;

  beforeEach(() => {
    emailDispatcher = new CapturingEmailDispatcher();
    built = buildApp(":memory:", { emailDispatcher });
  });

  afterEach(() => {
    built.db.close();
  });

  it("registers a new user and never returns the password or its hash", async () => {
    const res = await register(built.app);
    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe("ada@example.com");
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/i);
    expect(JSON.stringify(res.body)).not.toContain(VALID_PASSWORD);
  });

  it("rejects registration with a weak password", async () => {
    const res = await register(built.app, { password: "weak" });
    expect(res.status).toBe(422);
  });

  it("rejects a duplicate registration with 409", async () => {
    await register(built.app);
    const res = await register(built.app);
    expect(res.status).toBe(409);
  });

  it("supports the full register -> verify -> login -> session -> logout lifecycle over real HTTP", async () => {
    await register(built.app);
    const rawVerificationToken = emailDispatcher.verificationEmails[0]!.rawToken;

    const verifyRes = await request(built.app).post("/api/v1/auth/verify-email").send({ token: rawVerificationToken });
    expect(verifyRes.status).toBe(204);

    const loginRes = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: VALID_PASSWORD });
    expect(loginRes.status).toBe(200);
    const { accessToken, refreshToken } = loginRes.body.data;

    const sessionRes = await request(built.app)
      .get("/api/v1/auth/session")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.data).toMatchObject({ authenticated: true, status: "ACTIVE", emailVerified: true });

    const logoutRes = await request(built.app)
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ refreshToken });
    expect(logoutRes.status).toBe(204);

    // The just-revoked access token must be rejected immediately (§22 revocation).
    const sessionAfterLogout = await request(built.app)
      .get("/api/v1/auth/session")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(sessionAfterLogout.status).toBe(401);

    // The refresh token must be dead too.
    const refreshAfterLogout = await request(built.app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken });
    expect(refreshAfterLogout.status).toBe(401);
  });

  it("rejects login with invalid credentials using a generic 401", async () => {
    await register(built.app);
    const res = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: "WrongPassword1!" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rotates refresh tokens and rejects reuse of the old one", async () => {
    await register(built.app);
    const loginRes = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: VALID_PASSWORD });
    const { refreshToken } = loginRes.body.data;

    const refreshRes = await request(built.app).post("/api/v1/auth/refresh").send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.refreshToken).not.toBe(refreshToken);

    const reuseRes = await request(built.app).post("/api/v1/auth/refresh").send({ refreshToken });
    expect(reuseRes.status).toBe(401);
  });

  it("changes password and revokes the old session over real HTTP", async () => {
    await register(built.app);
    const loginRes = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: VALID_PASSWORD });
    const { accessToken, refreshToken } = loginRes.body.data;

    const changeRes = await request(built.app)
      .post("/api/v1/auth/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ currentPassword: VALID_PASSWORD, newPassword: "N3wStr0ng!Password" });
    expect(changeRes.status).toBe(204);

    const staleRefresh = await request(built.app).post("/api/v1/auth/refresh").send({ refreshToken });
    expect(staleRefresh.status).toBe(401);

    const reloginOld = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: VALID_PASSWORD });
    expect(reloginOld.status).toBe(401);

    const reloginNew = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: "N3wStr0ng!Password" });
    expect(reloginNew.status).toBe(200);
  });

  it("supports the password-reset flow over real HTTP without leaking whether an email exists", async () => {
    await register(built.app);

    const knownRes = await request(built.app)
      .post("/api/v1/auth/password-reset/request")
      .send({ email: "ada@example.com" });
    const unknownRes = await request(built.app)
      .post("/api/v1/auth/password-reset/request")
      .send({ email: "nobody@example.com" });
    expect(knownRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    expect(knownRes.body.data.message).toBe(unknownRes.body.data.message);

    const rawResetToken = emailDispatcher.passwordResetEmails[0]!.rawToken;
    const confirmRes = await request(built.app)
      .post("/api/v1/auth/password-reset/confirm")
      .send({ token: rawResetToken, newPassword: "N3wStr0ng!Password" });
    expect(confirmRes.status).toBe(204);

    const relogin = await request(built.app)
      .post("/api/v1/auth/login")
      .send({ email: "ada@example.com", password: "N3wStr0ng!Password" });
    expect(relogin.status).toBe(200);
  });

  it("rejects protected endpoints without a token", async () => {
    const res = await request(built.app).get("/api/v1/auth/session");
    expect(res.status).toBe(401);
  });

  it("enforces per-IP rate limiting on the login endpoint", async () => {
    await register(built.app);
    // A persistent agent keeps one real connection to one real server
    // instance for the whole test, so the server sees a consistent
    // client IP across every request (unlike a fresh `request(app)`
    // call per request, which can resolve the loopback address
    // inconsistently and made this test flaky).
    const agent = request.agent(built.app);
    const statuses: number[] = [];
    for (let i = 0; i < 15; i++) {
      const res = await agent.post("/api/v1/auth/login").send({ email: "ada@example.com", password: "WrongPassword1!" });
      statuses.push(res.status);
    }
    expect(statuses).toContain(429);
  });

  it("never leaks stack traces or internal details in error responses", async () => {
    const res = await request(built.app).post("/api/v1/auth/login").send({ email: "ada@example.com" });
    expect(res.body).not.toHaveProperty("stack");
    expect(JSON.stringify(res.body)).not.toMatch(/node_modules|\.ts:\d+/);
  });

  it("Job Matching routes still enforce authentication after the auth module was added (no regression)", async () => {
    const res = await request(built.app).post("/api/v1/jobs/some-job/match");
    expect(res.status).toBe(401);
  });

  describe("web client refresh cookie (ARCH-007 §56)", () => {
    const WEB = { "X-CareerOS-Client": "web" };

    function cookieFrom(res: request.Response): string | undefined {
      const raw = res.headers["set-cookie"] as unknown as string[] | undefined;
      return raw?.find((c) => c.startsWith("careeros_rt="));
    }

    async function webLogin() {
      await register(built.app);
      return request(built.app).post("/api/v1/auth/login").set(WEB).send({ email: "ada@example.com", password: VALID_PASSWORD });
    }

    it("puts the refresh token in an HttpOnly, SameSite=Strict cookie scoped to the auth routes, never in the body", async () => {
      const res = await webLogin();
      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.body.data.refreshToken).toBeUndefined();

      const cookie = cookieFrom(res)!;
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
      expect(cookie).toMatch(/Expires=/);

      // The JS-readable hint carries no secret — just "a session may be restorable".
      const hint = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("careeros_session="))!;
      expect(hint).toMatch(/^careeros_session=1;/);
      expect(hint).not.toMatch(/HttpOnly/i);
    });

    it("restores the session from the cookie and rotates it", async () => {
      const login = await webLogin();
      const first = cookieFrom(login)!.split(";")[0]!;

      const refresh = await request(built.app).post("/api/v1/auth/refresh").set(WEB).set("Cookie", first).send({});
      expect(refresh.status).toBe(200);
      expect(refresh.body.data.accessToken).toBeTruthy();
      expect(refresh.body.data.refreshToken).toBeUndefined();
      const second = cookieFrom(refresh)!.split(";")[0]!;
      expect(second).not.toBe(first);

      // The rotated-out cookie is dead, and replaying it is treated as theft.
      const replay = await request(built.app).post("/api/v1/auth/refresh").set(WEB).set("Cookie", first).send({});
      expect(replay.status).toBe(401);
      expect(cookieFrom(replay)).toMatch(/careeros_rt=;/);
    });

    it("ignores the cookie unless the web-client header is present (CSRF guard)", async () => {
      const login = await webLogin();
      const cookie = cookieFrom(login)!.split(";")[0]!;
      const forged = await request(built.app).post("/api/v1/auth/refresh").set("Cookie", cookie).send({});
      expect(forged.status).toBe(422);
    });

    it("logout clears the cookie and revokes it", async () => {
      const login = await webLogin();
      const cookie = cookieFrom(login)!.split(";")[0]!;

      const logout = await request(built.app)
        .post("/api/v1/auth/logout")
        .set(WEB)
        .set("Cookie", cookie)
        .set("Authorization", `Bearer ${login.body.data.accessToken}`)
        .send({});
      expect(logout.status).toBe(204);
      expect(cookieFrom(logout)).toMatch(/careeros_rt=;/);

      const after = await request(built.app).post("/api/v1/auth/refresh").set(WEB).set("Cookie", cookie).send({});
      expect(after.status).toBe(401);
    });

    it("leaves non-web clients on the JSON body contract", async () => {
      await register(built.app);
      const res = await request(built.app).post("/api/v1/auth/login").send({ email: "ada@example.com", password: VALID_PASSWORD });
      expect(res.body.data.refreshToken).toBeTruthy();
      expect(cookieFrom(res)).toBeUndefined();
    });

    it("gives refresh its own rate-limit bucket so page reloads can't lock users out of login", async () => {
      const login = await webLogin();
      let cookie = cookieFrom(login)!.split(";")[0]!;
      const agent = request.agent(built.app);
      for (let i = 0; i < 12; i++) {
        const res = await agent.post("/api/v1/auth/refresh").set(WEB).set("Cookie", cookie).send({});
        expect(res.status).toBe(200);
        cookie = cookieFrom(res)!.split(";")[0]!;
      }
      const loginAgain = await agent.post("/api/v1/auth/login").set(WEB).send({ email: "ada@example.com", password: VALID_PASSWORD });
      expect(loginAgain.status).toBe(200);
    });
  });
});
