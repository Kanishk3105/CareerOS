import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { json, renderRoute } from "../../test/render";
import { tokenStore } from "../../services/api/client";
import { LoginPage } from "./LoginPage";

describe("LoginPage", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    tokenStore.clear();
    vi.unstubAllGlobals();
  });

  it("labels its fields and keeps submit disabled until both are filled", async () => {
    renderRoute(<LoginPage />, { path: "/login" });
    const email = screen.getByLabelText(/email/i);
    const password = screen.getByLabelText(/password/i);
    const submit = screen.getByRole("button", { name: /sign in/i });
    expect(submit).toBeDisabled();
    await userEvent.type(email, "ada@example.com");
    await userEvent.type(password, "Str0ng!Passw0rd");
    expect(submit).toBeEnabled();
  });

  it("signs in and goes to the requested same-site page", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/login")
        return json(200, { data: { accessToken: "a", accessTokenExpiresAt: "x", refreshTokenExpiresAt: "x" } });
      if (url === "/api/v1/auth/session") return json(200, { data: { authenticated: true, userId: "u1", role: "USER", status: "ACTIVE", emailVerified: true } });
      return json(404, {});
    });
    const { router } = renderRoute(<LoginPage />, {
      path: "/login",
      url: "/login?next=%2Fapp%2Fmemory",
      extraRoutes: [{ path: "/app/memory", element: <p>memory page</p> }],
    });

    await userEvent.type(screen.getByLabelText(/email/i), "ada@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "Str0ng!Passw0rd");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/app/memory"));
    expect(tokenStore.get()?.accessToken).toBe("a");
  });

  it("reports bad credentials as such — not as an expired session — and stays put", async () => {
    fetchMock.mockResolvedValue(json(401, { error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } }));
    const { router } = renderRoute(<LoginPage />, { path: "/login" });
    await userEvent.type(screen.getByLabelText(/email/i), "ada@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/don’t match an account/i)).toBeInTheDocument();
    expect(screen.queryByText(/session/i)).not.toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
    expect(router.state.location.pathname).toBe("/login");
  });

  it("explains an expired session", () => {
    renderRoute(<LoginPage />, { path: "/login", url: "/login?expired=1" });
    expect(screen.getByText(/session ended/i)).toBeInTheDocument();
  });
});
