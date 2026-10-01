import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Marquee } from "./Marquee";

const skills = ["Go", "Kubernetes", "PostgreSQL", "Terraform"];
const renderMarquee = () => render(<Marquee label="Your skills" items={skills} getKey={(s) => s} render={(s) => <span>{s}</span>} />);

function setOverflow(overflowing: boolean) {
  // Four items: 4 × 600 overflows a 500px viewport, 4 × 50 fits.
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => (overflowing ? 600 : 50) });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 500 });
}

function setReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

describe("Marquee (skills auto-scroll)", () => {
  const originalMatchMedia = window.matchMedia;
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
  });
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.unstubAllGlobals();
  });

  it("stays still and simply wraps when everything fits", () => {
    setReducedMotion(false);
    setOverflow(false);
    renderMarquee();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: /pause/i })).toBeNull();
  });

  it("loops when it overflows: one list for screen readers, a hidden copy, and a pause control", async () => {
    setReducedMotion(false);
    setOverflow(true);
    const { container } = renderMarquee();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(container.querySelectorAll("ul[aria-hidden='true'] li")).toHaveLength(4);
    const region = screen.getByRole("region", { name: "Your skills" });
    expect(region).toHaveAttribute("tabindex", "0");
    const toggle = screen.getByRole("button", { name: "Pause" });
    await userEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "true");
  });

  it("never moves under reduced motion, even when it overflows", () => {
    setReducedMotion(true);
    setOverflow(true);
    const { container } = renderMarquee();
    expect(container.querySelector(".marquee.is-static")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /pause/i })).toBeNull();
    expect(container.querySelectorAll("ul[aria-hidden='true']")).toHaveLength(0);
  });
});
