import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Select } from "./ui";

describe("custom Select", () => {
  it("renders interpolated option labels and reports selection", () => {
    const onChange = vi.fn();
    const zone = "Asia/Kolkata";
    render(
      <Select aria-label="Timezone" defaultValue="local" onChange={onChange}>
        <option value="local">Local ({zone})</option>
        <option value="UTC">UTC</option>
      </Select>,
    );
    // The accessible name carries the current selection, not just the field name.
    const trigger = screen.getByLabelText("Timezone: Local (Asia/Kolkata)");
    expect(trigger.textContent).toContain("Local (Asia/Kolkata)");

    fireEvent.click(trigger);
    fireEvent.click(screen.getByText("UTC"));
    expect(onChange).toHaveBeenCalled();
    expect(trigger.textContent).toContain("UTC");
    expect(screen.getByLabelText("Timezone: UTC")).toBe(trigger);
  });
});
