import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: vi.fn((_request, response) => {
    response.handled = true;
  }),
  connectToDatabase: vi.fn(async () => {}),
  emailLogInit: vi.fn(async () => {}),
  validateEnvironment: vi.fn(),
}));

vi.mock("../../src/app.js", () => ({ default: mocks.app }));
vi.mock("../../src/config/database.js", () => ({
  connectToDatabase: mocks.connectToDatabase,
}));
vi.mock("../../src/config/env.js", () => ({
  validateEnvironment: mocks.validateEnvironment,
}));
vi.mock("../../src/models/email-log.model.js", () => ({
  default: { init: mocks.emailLogInit },
}));

import handler from "../../api/index.js";

describe("Vercel serverless entry point", () => {
  it("initializes dependencies once and delegates each request to Express", async () => {
    const firstResponse = {};
    const secondResponse = {};
    const firstRequest = {};
    const secondRequest = {};

    await Promise.all([
      handler(firstRequest, firstResponse),
      handler(secondRequest, secondResponse),
    ]);

    expect(mocks.validateEnvironment).toHaveBeenCalledOnce();
    expect(mocks.connectToDatabase).toHaveBeenCalledOnce();
    expect(mocks.emailLogInit).toHaveBeenCalledOnce();
    expect(mocks.app).toHaveBeenNthCalledWith(1, firstRequest, firstResponse);
    expect(mocks.app).toHaveBeenNthCalledWith(2, secondRequest, secondResponse);
    expect(firstResponse.handled).toBe(true);
    expect(secondResponse.handled).toBe(true);
  });
});
