import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAuthTestHarness, AuthTestHarness, VALID_PASSWORD } from "../../auth-harness";
import { RegisterUserUseCase } from "../../../src/application/auth/registerUserUseCase";
import { LoginUseCase, InvalidCredentialsError } from "../../../src/application/auth/loginUseCase";
import { ConflictError, ValidationError } from "../../../src/common/errors";

describe("RegisterUserUseCase", () => {
  let h: AuthTestHarness;

  beforeEach(() => {
    h = createAuthTestHarness();
  });

  afterEach(() => {
    h.db.close();
  });

  it("creates a PENDING, unverified account and never returns the password hash", async () => {
    const useCase = new RegisterUserUseCase(h.deps);
    const user = await useCase.execute({ fullName: "Ada Lovelace", email: "ada@example.com", password: VALID_PASSWORD });

    expect(user.status).toBe("PENDING");
    expect(user.emailVerified).toBe(false);
    expect(user).not.toHaveProperty("passwordHash");

    const stored = await h.deps.userRepository.findByEmail("ada@example.com");
    expect(stored?.passwordHash).not.toBe(VALID_PASSWORD);
  });

  it("dispatches a verification email with a usable raw token", async () => {
    const useCase = new RegisterUserUseCase(h.deps);
    const user = await useCase.execute({ fullName: "Ada Lovelace", email: "ada@example.com", password: VALID_PASSWORD });

    expect(h.emailDispatcher.verificationEmails).toHaveLength(1);
    expect(h.emailDispatcher.verificationEmails[0]!.user.id).toBe(user.id);
    expect(h.emailDispatcher.verificationEmails[0]!.rawToken).toHaveLength(64); // 32 bytes hex
  });

  it("rejects a duplicate email with 409 Conflict", async () => {
    const useCase = new RegisterUserUseCase(h.deps);
    await useCase.execute({ fullName: "Ada Lovelace", email: "ada@example.com", password: VALID_PASSWORD });

    await expect(
      useCase.execute({ fullName: "Someone Else", email: "ADA@example.com", password: VALID_PASSWORD })
    ).rejects.toThrow(ConflictError);
  });

  it("rejects registration when required fields are missing", async () => {
    const useCase = new RegisterUserUseCase(h.deps);
    await expect(useCase.execute({ fullName: "", email: "a@b.com", password: VALID_PASSWORD })).rejects.toThrow(
      ValidationError
    );
    await expect(useCase.execute({ fullName: "A", email: "", password: VALID_PASSWORD })).rejects.toThrow(
      ValidationError
    );
    await expect(useCase.execute({ fullName: "A", email: "a@b.com", password: "" })).rejects.toThrow(
      ValidationError
    );
  });

  it("rejects a password that fails the complexity policy", async () => {
    const useCase = new RegisterUserUseCase(h.deps);
    await expect(
      useCase.execute({ fullName: "Ada Lovelace", email: "ada@example.com", password: "short" })
    ).rejects.toThrow(ValidationError);
  });
});

describe("LoginUseCase", () => {
  let h: AuthTestHarness;

  beforeEach(async () => {
    h = createAuthTestHarness();
    await new RegisterUserUseCase(h.deps).execute({
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      password: VALID_PASSWORD,
    });
  });

  afterEach(() => {
    h.db.close();
  });

  it("issues an access token and a refresh token on valid credentials", async () => {
    const result = await new LoginUseCase(h.deps).execute({ email: "ada@example.com", password: VALID_PASSWORD });
    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.refreshToken).toEqual(expect.any(String));
    expect(result.user.email).toBe("ada@example.com");
    expect(result.user).not.toHaveProperty("passwordHash");
  });

  it("rejects with a generic error for an unknown email", async () => {
    await expect(
      new LoginUseCase(h.deps).execute({ email: "nobody@example.com", password: VALID_PASSWORD })
    ).rejects.toThrow(InvalidCredentialsError);
  });

  it("rejects with the same generic error for a wrong password (no enumeration difference)", async () => {
    let unknownEmailMessage = "";
    let wrongPasswordMessage = "";
    try {
      await new LoginUseCase(h.deps).execute({ email: "nobody@example.com", password: VALID_PASSWORD });
    } catch (err) {
      unknownEmailMessage = (err as Error).message;
    }
    try {
      await new LoginUseCase(h.deps).execute({ email: "ada@example.com", password: "WrongPassword1!" });
    } catch (err) {
      wrongPasswordMessage = (err as Error).message;
    }
    expect(unknownEmailMessage).toBe(wrongPasswordMessage);
  });

  it("locks the account after the configured number of failed attempts", async () => {
    const login = new LoginUseCase(h.deps);
    for (let i = 0; i < 5; i++) {
      await expect(login.execute({ email: "ada@example.com", password: "WrongPassword1!" })).rejects.toThrow(
        InvalidCredentialsError
      );
    }
    // Even the correct password is now rejected because the account is locked.
    await expect(login.execute({ email: "ada@example.com", password: VALID_PASSWORD })).rejects.toThrow(
      InvalidCredentialsError
    );
  });

  it("resets the failed-attempt counter after a successful login", async () => {
    const login = new LoginUseCase(h.deps);
    await expect(login.execute({ email: "ada@example.com", password: "WrongPassword1!" })).rejects.toThrow();
    await expect(login.execute({ email: "ada@example.com", password: "WrongPassword1!" })).rejects.toThrow();
    await login.execute({ email: "ada@example.com", password: VALID_PASSWORD });

    const user = await h.deps.userRepository.findByEmail("ada@example.com");
    expect(user?.failedLoginCount).toBe(0);
  });

  it("rejects login for a suspended account with the same generic error", async () => {
    const user = await h.deps.userRepository.findByEmail("ada@example.com");
    await h.deps.userRepository.update({ ...user!, status: "SUSPENDED" });

    await expect(
      new LoginUseCase(h.deps).execute({ email: "ada@example.com", password: VALID_PASSWORD })
    ).rejects.toThrow(InvalidCredentialsError);
  });
});
