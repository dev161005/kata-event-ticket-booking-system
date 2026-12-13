import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EventImage from "./EventImage.jsx";

describe("EventImage", () => {
  it("uses the bundled category fallback when an event has no uploaded image", () => {
    render(<EventImage event={{ name: "Community Meetup", category: "Music" }} />);

    expect(screen.getByRole("img", { name: /community meetup/i })).toHaveAttribute(
      "src",
      "/images/homepage/live-music.webp"
    );
  });
});
