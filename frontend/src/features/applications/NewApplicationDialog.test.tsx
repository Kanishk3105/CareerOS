import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { json, renderRoute } from "../../test/render";
import { NewApplicationDialog, parseTags } from "./NewApplicationDialog";

beforeEach(() => {
  // jsdom has no <dialog> modal support; the component falls back to the open attribute.
  HTMLDialogElement.prototype.showModal = undefined as unknown as () => void;
  HTMLDialogElement.prototype.close = undefined as unknown as () => void;
});

describe("NewApplicationDialog", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("requires a company or a job title", async () => {
    renderRoute(<NewApplicationDialog open onClose={() => undefined} />);
    const submit = screen.getByRole("button", { name: /track application/i });
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/job title/i), "Backend Engineer");
    expect(submit).toBeEnabled();
  });

  it("creates the application and opens it", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === "/api/v1/auth/refresh" ? json(401, {}) : json(201, { data: { id: "app-1", companyName: "Acme", jobTitle: "Engineer" }, meta: {} })
    );
    const { router } = renderRoute(<NewApplicationDialog open onClose={() => undefined} />, {
      extraRoutes: [{ path: "/app/applications/:id", element: <p>detail</p> }],
    });
    await userEvent.type(screen.getByLabelText(/company/i), "Acme");
    await userEvent.type(screen.getByLabelText(/tags/i), "Backend, Remote");
    await userEvent.click(screen.getByRole("button", { name: /track application/i }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/app/applications/app-1"));
    const create = fetchMock.mock.calls.find(([url]) => url === "/api/v1/applications")!;
    const body = JSON.parse((create[1] as RequestInit).body as string);
    expect(body).toMatchObject({ companyName: "Acme", status: "PLANNED", priority: "MEDIUM", tags: ["Backend", "Remote"] });
    expect(body.allowDuplicate).toBeUndefined();
  });

  it("on a duplicate, links to the existing application and can track it again deliberately", async () => {
    const creates = [
      json(409, { error: { code: "CONFLICT", message: "exists", details: { existingApplicationId: "app-7" } } }),
      json(201, { data: { id: "app-8", companyName: "Acme" }, meta: {} }),
    ];
    fetchMock.mockImplementation(async (url: string) => (url === "/api/v1/auth/refresh" ? json(401, {}) : creates.shift()!));
    renderRoute(<NewApplicationDialog open onClose={() => undefined} />, {
      extraRoutes: [{ path: "/app/applications/:id", element: <p>detail</p> }],
    });
    await userEvent.type(screen.getByLabelText(/company/i), "Acme");
    await userEvent.click(screen.getByRole("button", { name: /track application/i }));

    const existing = await screen.findByRole("link", { name: /open the existing application/i });
    expect(existing).toHaveAttribute("href", "/app/applications/app-7");

    await userEvent.click(screen.getByRole("button", { name: /track it again anyway/i }));
    const createCalls = () => fetchMock.mock.calls.filter(([url]) => url === "/api/v1/applications");
    await waitFor(() => expect(createCalls()).toHaveLength(2));
    expect(JSON.parse((createCalls()[1]![1] as RequestInit).body as string).allowDuplicate).toBe(true);
  });
});

describe("parseTags", () => {
  it("splits, trims and drops empties", () => {
    expect(parseTags(" Backend, ,Remote ,")).toEqual(["Backend", "Remote"]);
  });
});
