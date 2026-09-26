import { describe, expect, it } from "vitest";
import { PasswordService, validatePasswordPolicy } from "../../../src/services/auth/passwordService";

describe("validatePasswordPolicy", () => {
  it("accepts a password meeting every rule", () => {
    expect(validatePasswordPolicy("Str0ng!Passw0rd")).toEqual([]);
  });

  it("rejects passwords shorter than 12 characters", () => {
    expect(validatePasswordPolicy("Sh0rt!")).toContain("Password must be at least 12 characters long");
  });

  it("rejects passwords missing an uppercase letter", () => {
    expect(validatePasswordPolicy("nouppercase1!")).toContain(
      "Password must contain at least one uppercase letter"
    );
  });

  it("rejects passwords missing a lowercase letter", () => {
    expect(validatePasswordPolicy("NOLOWERCASE1!")).toContain(
      "Password must contain at least one lowercase letter"
    );
  });

  it("rejects passwords missing a digit", () => {
    expect(validatePasswordPolicy("NoDigitsHere!")).toContain("Password must contain at least one number");
  });

  it("rejects passwords missing a special character", () => {
    expect(validatePasswordPolicy("NoSpecialChar1")).toContain(
      "Password must contain at least one special character"
    );
  });

  it("reports every violated rule at once", () => {
    expect(validatePasswordPolicy("short")).toHaveLength(4);
  });
});

describe("PasswordService", () => {
  const service = new PasswordService(4); // low cost factor: fast tests

  it("hashes never equal the plaintext and verify() accepts the correct password", async () => {
    const hash = await service.hash("Str0ng!Passw0rd");
    expect(hash).not.toBe("Str0ng!Passw0rd");
    expect(await service.verify("Str0ng!Passw0rd", hash)).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await service.hash("Str0ng!Passw0rd");
    expect(await service.verify("WrongPassword1!", hash)).toBe(false);
  });

  it("produces a different hash for the same password on each call (random salt)", async () => {
    const [a, b] = await Promise.all([service.hash("Str0ng!Passw0rd"), service.hash("Str0ng!Passw0rd")]);
    expect(a).not.toBe(b);
  });
});
