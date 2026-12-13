import { fireEvent, render, screen } from "@testing-library/react";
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

  it("falls back when the external image URL fails to load", () => {
    const { container } = render(<EventImage
      event={{
        name: "Community Meetup",
        category: "Music",
        imageUrl: "https://images.example.test/unavailable.jpg",
      }}
    />);

    const image = container.querySelector("img");
    expect(image).toHaveAttribute("src", "https://images.example.test/unavailable.jpg");
    fireEvent.error(image);
    expect(image).toHaveAttribute("src", "/images/homepage/live-music.webp");
  });
});
