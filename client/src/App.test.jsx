import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App.jsx";

describe("application shell", () => {
  it("renders the EventBook homepage and primary navigation", () => {
    render(<App />);

    expect(
      screen.getByRole("link", { name: "EventBook home" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /make room for moments that matter/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: /main/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toBeInTheDocument();
  });
});
