import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, restoreSession, tokenStore } from "./client";
import { ApiError, userMessage } from "./errors";

function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const TOKENS = {
  accessToken: "access-1",
  accessTokenExpiresAt: "2099-01-01T00:00:00.000Z",
  refreshTokenExpiresAt: "2099-01-01T00:00:00.000Z",
};

describe("api client", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    tokenStore.set({ ...TOKENS });
  });

  afterEach(() => {
    tokenStore.clear();
    vi.unstubAllGlobals();
  });

  it("sends the access token and parses the envelope", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: { ok: true }, meta: {} }));
    const res = await api.get<{ data: { ok: boolean } }>("/api/v1/thing");
    expect(res.data.ok).toBe(true);
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer access-1");
  });

  it("omits the token on public calls", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: {} }));
    await api.post("/api/v1/auth/login", {}, { auth: false });
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("drops empty query values", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: [] }));
    await api.get("/api/v1/applications", { query: { status: "APPLIED", search: "", page: 2, tag: undefined } });
    expect(fetchMock.mock.calls[0]![0]).toBe("/api/v1/applications?status=APPLIED&page=2");
  });

  it("refreshes once and retries when the access token has expired", async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { error: { code: "UNAUTHORIZED", message: "expired" } }))
      .mockResolvedValueOnce(json(200, { data: { ...TOKENS, accessToken: "access-2" } }))
      .mockResolvedValueOnce(json(200, { data: "ok" }));

    await expect(api.get("/api/v1/profile")).resolves.toEqual({ data: "ok" });
    expect(fetchMock.mock.calls[1]![0]).toBe("/api/v1/auth/refresh");
    // The refresh token is never sent from JS: the HttpOnly cookie carries it.
    const refreshInit = fetchMock.mock.calls[1]![1] as RequestInit;
    expect(refreshInit.body).toBe("{}");
    expect((refreshInit.headers as Record<string, string>)["X-CareerOS-Client"]).toBe("web");
    expect(refreshInit.credentials).toBe("same-origin");
    const retry = fetchMock.mock.calls[2]![1] as RequestInit;
    expect((retry.headers as Record<string, string>).Authorization).toBe("Bearer access-2");
    expect(tokenStore.get()?.accessToken).toBe("access-2");
  });

  it("shares ONE refresh between concurrent 401s (rotated refresh tokens can't be reused)", async () => {
    let refreshCalls = 0;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url === "/api/v1/auth/refresh") {
        refreshCalls++;
        await new Promise((r) => setTimeout(r, 10));
        return json(200, { data: { ...TOKENS, accessToken: "access-2" } });
      }
      const auth = (init.headers as Record<string, string>).Authorization;
      return auth === "Bearer access-2" ? json(200, { data: url }) : json(401, { error: { message: "expired" } });
    });

    const results = await Promise.all([api.get("/a"), api.get("/b"), api.get("/c")]);
    expect(results.map((r) => (r as { data: string }).data)).toEqual(["/a", "/b", "/c"]);
    expect(refreshCalls).toBe(1);
  });

  it("marks the session expired when refresh fails", async () => {
    const events: string[] = [];
    const unsubscribe = tokenStore.subscribe((e) => events.push(e));
    fetchMock.mockResolvedValueOnce(json(401, { error: { message: "expired" } })).mockResolvedValueOnce(json(401, { error: { message: "revoked" } }));

    await expect(api.get("/api/v1/profile")).rejects.toMatchObject({ kind: "authentication" });
    expect(tokenStore.get()).toBeNull();
    expect(events).toContain("expired");
    unsubscribe();
  });

  it("normalizes errors and keeps server details for the caller", async () => {
    fetchMock.mockResolvedValueOnce(
      json(409, { error: { code: "CONFLICT", message: "Already tracked", details: { existingApplicationId: "app-9" }, request_id: "req-1" } })
    );
    const err = (await api.post("/api/v1/applications", {}).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe("conflict");
    expect(err.details).toEqual({ existingApplicationId: "app-9" });
    expect(err.requestId).toBe("req-1");
  });

  it("never shows a server's 5xx message to the user", async () => {
    fetchMock.mockResolvedValueOnce(json(500, { error: { message: "SQLITE_CONSTRAINT: users.email at db.ts:42" } }));
    const err = await api.get("/x").catch((e) => e);
    expect(userMessage(err)).not.toMatch(/SQLITE|db\.ts/);
    expect(userMessage(err)).toMatch(/our side/);
  });

  it("reports network failures and timeouts as their own kinds", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(api.get("/x")).rejects.toMatchObject({ kind: "network" });

    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))))
    );
    await expect(api.get("/slow", { timeoutMs: 20 })).rejects.toMatchObject({ kind: "timeout" });
  });

  describe("restoreSession", () => {
    afterEach(() => {
      document.cookie = "careeros_session=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    });

    it("restores a session from the refresh cookie on page load", async () => {
      tokenStore.clear();
      document.cookie = "careeros_session=1; path=/";
      fetchMock.mockResolvedValueOnce(json(200, { data: { ...TOKENS, accessToken: "restored" } }));
      await expect(restoreSession()).resolves.toBe(true);
      expect(tokenStore.get()?.accessToken).toBe("restored");
    });

    it("makes no request at all for anonymous visitors (no session hint)", async () => {
      tokenStore.clear();
      await expect(restoreSession()).resolves.toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("reports no session when the cookie is no longer valid", async () => {
      tokenStore.clear();
      document.cookie = "careeros_session=1; path=/";
      fetchMock.mockResolvedValueOnce(json(401, { error: { message: "Refresh token expired" } }));
      await expect(restoreSession()).resolves.toBe(false);
      expect(tokenStore.get()).toBeNull();
    });
  });

  it("identifies itself as the web client on every call", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: {} }));
    await api.get("/x");
    expect(((fetchMock.mock.calls[0]![1] as RequestInit).headers as Record<string, string>)["X-CareerOS-Client"]).toBe("web");
  });

  it("handles 204 No Content", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api.delete("/api/v1/applications/1")).resolves.toBeUndefined();
  });
});
