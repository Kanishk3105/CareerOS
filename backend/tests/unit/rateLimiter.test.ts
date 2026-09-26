import { describe, expect, it } from "vitest";
import { Request, Response } from "express";
import { createRateLimiter } from "../../src/api/middleware/rateLimiter";
import { TooManyRequestsError } from "../../src/common/errors";

function fakeReq(ip: string): Request {
  return { ip } as unknown as Request;
}

describe("createRateLimiter", () => {
  it("allows up to `max` requests within the window, then throws on the next one", () => {
    let now = 0;
    const limiter = createRateLimiter({ windowMs: 1000, max: 3, keyPrefix: "test", clock: () => now });
    const req = fakeReq("1.2.3.4");
    let calls = 0;
    const next = () => {
      calls += 1;
    };

    limiter(req, {} as Response, next);
    limiter(req, {} as Response, next);
    limiter(req, {} as Response, next);
    expect(calls).toBe(3);

    expect(() => limiter(req, {} as Response, next)).toThrow(TooManyRequestsError);
    expect(calls).toBe(3);
  });

  it("tracks separate buckets per IP", () => {
    let now = 0;
    const limiter = createRateLimiter({ windowMs: 1000, max: 1, keyPrefix: "test", clock: () => now });
    const next = () => {};

    limiter(fakeReq("1.1.1.1"), {} as Response, next);
    expect(() => limiter(fakeReq("1.1.1.1"), {} as Response, next)).toThrow(TooManyRequestsError);

    // A different IP has its own, unaffected bucket.
    expect(() => limiter(fakeReq("2.2.2.2"), {} as Response, next)).not.toThrow();
  });

  it("resets the count once the window has elapsed", () => {
    let now = 0;
    const limiter = createRateLimiter({ windowMs: 1000, max: 1, keyPrefix: "test", clock: () => now });
    const req = fakeReq("1.2.3.4");
    const next = () => {};

    limiter(req, {} as Response, next);
    expect(() => limiter(req, {} as Response, next)).toThrow(TooManyRequestsError);

    now = 1000; // window elapsed
    expect(() => limiter(req, {} as Response, next)).not.toThrow();
  });

  it("keeps buckets isolated across different keyPrefixes", () => {
    let now = 0;
    const limiterA = createRateLimiter({ windowMs: 1000, max: 1, keyPrefix: "a", clock: () => now });
    const limiterB = createRateLimiter({ windowMs: 1000, max: 1, keyPrefix: "b", clock: () => now });
    const req = fakeReq("1.2.3.4");
    const next = () => {};

    limiterA(req, {} as Response, next);
    expect(() => limiterA(req, {} as Response, next)).toThrow(TooManyRequestsError);
    // limiterB has its own independent bucket even for the same IP.
    expect(() => limiterB(req, {} as Response, next)).not.toThrow();
  });
});
