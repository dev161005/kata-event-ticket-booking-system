import { afterEach, describe, expect, it, vi } from "vitest";
import {
  findEventImage,
  getCategoryFallback,
  isValidImageUrl,
} from "../../src/services/event-image.service.js";

describe("event image service", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("accepts safe HTTPS image URLs only", () => {
    expect(isValidImageUrl("https://upload.wikimedia.org/example.jpg")).toBe(true);
    expect(isValidImageUrl("http://example.test/image.webp")).toBe(false);
    expect(isValidImageUrl("javascript:alert(1)")).toBe(false);
    expect(isValidImageUrl("https://user:pass@example.test/image.jpg")).toBe(false);
    expect(isValidImageUrl("/local/image.jpg")).toBe(false);
  });

  it("returns a Wikimedia image and attribution on a successful response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        query: {
          pages: {
            1: {
              title: "Cricket Stadium.jpg",
              imageinfo: [{
                thumburl: "https://upload.wikimedia.org/thumb/cricket.jpg",
                url: "https://upload.wikimedia.org/cricket.jpg",
                descriptionurl: "https://commons.wikimedia.org/wiki/File:Cricket_Stadium.jpg",
              }],
            },
          },
        },
      }),
    }));

    const result = await findEventImage({
      name: "Cricket Championship",
      category: "Sports",
      description: "Cricket stadium tournament",
    });

    expect(result.imageUrl).toBe("https://upload.wikimedia.org/thumb/cricket.jpg");
    expect(result.imageSource).toContain("commons.wikimedia.org");
  });

  it("uses the category fallback when provider results are empty", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ query: { pages: {} } }),
    }));

    const result = await findEventImage({ name: "Unknown Event", category: "Music" });

    expect(result.imageUrl).toBe(getCategoryFallback("Music"));
    expect(result.imageSource).toBe("local-category-fallback");
  });

  it("uses the category fallback when the provider throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network unavailable")));

    const result = await findEventImage({ name: "Technology Summit", category: "Technology" });

    expect(result.imageUrl).toBe(getCategoryFallback("Technology"));
    expect(result.imageSource).toBe("local-category-fallback");
  });
});
