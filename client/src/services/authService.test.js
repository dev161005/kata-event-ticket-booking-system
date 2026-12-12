import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api.js", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import api from "./api.js";
import { getCurrentUser, login, register } from "./authService.js";

describe("authService API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers without sending a client-selected role", async () => {
    const user = { id: "user-1", email: "taylor@example.test", role: "user" };
    api.post.mockResolvedValue({ data: { success: true, token: "registration-jwt", user } });

    await expect(
      register({
        name: "Taylor",
        email: "taylor@example.test",
        password: "password-123",
      })
    ).resolves.toEqual({ token: "registration-jwt", user });

    expect(api.post).toHaveBeenCalledWith("/auth/register", {
      name: "Taylor",
      email: "taylor@example.test",
      password: "password-123",
    });
  });

  it("returns the JWT and backend user from login", async () => {
    const result = {
      token: "jwt-from-api",
      user: { id: "user-1", email: "taylor@example.test", role: "user" },
    };
    api.post.mockResolvedValue({ data: { success: true, ...result } });

    await expect(
      login({ email: "taylor@example.test", password: "password-123" })
    ).resolves.toEqual(result);
    expect(api.post).toHaveBeenCalledWith("/auth/login", {
      email: "taylor@example.test",
      password: "password-123",
    });
  });

  it("loads the current database-verified user", async () => {
    const user = { id: "user-1", name: "Taylor", role: "admin" };
    api.get.mockResolvedValue({ data: { success: true, user } });

    await expect(getCurrentUser()).resolves.toEqual(user);
    expect(api.get).toHaveBeenCalledWith("/auth/me");
  });
});
