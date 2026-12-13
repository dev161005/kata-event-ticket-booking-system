import { createRequire } from "node:module";
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import app from "../../src/app.js";
import handler from "../../api/index.js";

const require = createRequire(import.meta.url);

describe("Vercel serverless entry point", () => {
  it("exports the Express app without running startup validation or workers", () => {
    expect(handler).toBe(app);
    expect(handler.listen).toBeTypeOf("function");
  });

  it("imports without the removed image provider or local upload directories", async () => {
    const mkdirSync = vi.spyOn(fs, "mkdirSync");
    try {
      expect(() => require.resolve("cloudinary")).toThrow();
      vi.resetModules();
      const { default: serverlessApp } = await import("../../api/index.js");
      expect(serverlessApp).toBeTypeOf("function");
      expect(mkdirSync).not.toHaveBeenCalled();
    } finally {
      mkdirSync.mockRestore();
    }
  });
});
