import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chip, ErrorState, Field } from "./primitives";

describe("Field", () => {
  it("connects label, hint and error to the control for assistive tech", () => {
    render(
      <Field label="Email" hint="We never share it." error="Enter a valid email" required>
        <input className="input" />
      </Field>
    );
    const input = screen.getByLabelText(/email/i);
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(/we never share it\. enter a valid email/i);
  });
});

describe("Chip", () => {
  it("exposes its toggle state", async () => {
    const onToggle = vi.fn();
    render(
      <Chip pressed={false} onToggle={onToggle}>
        Applied
      </Chip>
    );
    const chip = screen.getByRole("button", { name: /applied/i });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    expect(onToggle).toHaveBeenCalledOnce();
  });
});

describe("ErrorState", () => {
  it("announces the failure and offers a retry", async () => {
    const onRetry = vi.fn();
    render(<ErrorState message="Server unavailable" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Server unavailable");
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });
});
