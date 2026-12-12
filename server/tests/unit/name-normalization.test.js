import { describe, expect, it } from "vitest";
import { normalizeDisplayName } from "../../src/utils/name-normalization.js";

describe("display name normalization", () => {
  it("capitalizes lowercase, uppercase, and multiple-word names", () => {
    expect(normalizeDisplayName("dev")).toBe("Dev");
    expect(normalizeDisplayName("DEV")).toBe("Dev");
    expect(normalizeDisplayName("dev chaniyara")).toBe("Dev Chaniyara");
    expect(normalizeDisplayName("DEV CHANIYARA")).toBe("Dev Chaniyara");
  });

  it("trims whitespace and preserves internal word spacing", () => {
    expect(normalizeDisplayName("  john   doe  ")).toBe("John Doe");
  });
});
