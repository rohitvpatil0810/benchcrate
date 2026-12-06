import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../App";

describe("application shell", () => {
  it("renders navigation and opens the command palette with Ctrl+K", () => {
    render(<App />);
    expect(screen.getByText("Benchcrate")).toBeTruthy();
    expect(screen.getAllByText("JSON Studio").length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();
    fireEvent.keyDown(screen.getByLabelText("Search tools and actions"), { key: "Escape" });
  });

  it("jumps to a module with Alt+number and shows its workspace", () => {
    render(<App />);
    fireEvent.keyDown(window, { key: "1", altKey: true });
    expect(screen.getByPlaceholderText(/Paste JSON/)).toBeTruthy();
  });
});
