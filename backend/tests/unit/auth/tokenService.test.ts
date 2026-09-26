import { describe, expect, it } from "vitest";
import { TokenService } from "../../../src/services/auth/tokenService";

describe("TokenService", () => {
  const service = new TokenService("test-secret", 900);

  it("signs an access token that verifies back to the same subject and role", () => {
    const signed = service.signAccessToken("user-1", "USER");
    const payload = service.verifyAccessToken(signed.token);
    expect(payload.sub).toBe("user-1");
    expect(payload.role).toBe("USER");
    expect(payload.jti).toBe(signed.jti);
  });

  it("rejects a token signed with a different secret", () => {
    const other = new TokenService("different-secret", 900);
    const signed = other.signAccessToken("user-1", "USER");
    expect(() => service.verifyAccessToken(signed.token)).toThrow();
  });

  it("rejects a tampered token", () => {
    const signed = service.signAccessToken("user-1", "USER");
    const tampered = signed.token.slice(0, -2) + "xx";
    expect(() => service.verifyAccessToken(tampered)).toThrow();
  });

  it("generates opaque tokens that are unique and hash deterministically", () => {
    const a = service.generateOpaqueToken();
    const b = service.generateOpaqueToken();
    expect(a).not.toBe(b);
    expect(service.hashOpaqueToken(a)).toBe(service.hashOpaqueToken(a));
    expect(service.hashOpaqueToken(a)).not.toBe(service.hashOpaqueToken(b));
    expect(service.hashOpaqueToken(a)).not.toBe(a);
  });

  it("rejects an expired access token", async () => {
    const shortLived = new TokenService("test-secret", -1); // already expired
    const signed = shortLived.signAccessToken("user-1", "USER");
    expect(() => service.verifyAccessToken(signed.token)).toThrow();
  });
});
