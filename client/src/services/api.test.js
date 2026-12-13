import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api, { normalizeApiBaseUrl } from "./api.js";
import { clearAuthToken, setAuthToken } from "./authToken.js";
import { getCurrentUser, login } from "./authService.js";

const originalAdapter = api.defaults.adapter;

function responseAdapter(data) {
  return async (config) => ({
    config,
    data,
    headers: {},
    request: {},
    status: 200,
    statusText: "OK",
  });
}

afterEach(() => {
  api.defaults.adapter = originalAdapter;
  clearAuthToken();
});

beforeEach(() => {
  clearAuthToken();
});

describe("API base URL", () => {
  it("adds the API prefix to a backend origin", () => {
    const baseURL = normalizeApiBaseUrl(
      "https://kata-event-ticket-booking-system-rv.vercel.app"
    );
    expect(baseURL).toBe(
      "https://kata-event-ticket-booking-system-rv.vercel.app/api"
    );
    expect(api.getUri({ baseURL, url: "/auth/register" })).toBe(
      "https://kata-event-ticket-booking-system-rv.vercel.app/api/auth/register"
    );
  });

  it("preserves a configured API prefix and local development URL", () => {
    expect(
      normalizeApiBaseUrl(
        "https://kata-event-ticket-booking-system-rv.vercel.app/api/"
      )
    ).toBe("https://kata-event-ticket-booking-system-rv.vercel.app/api");
    expect(normalizeApiBaseUrl("http://localhost:5000/api")).toBe(
      "http://localhost:5000/api"
    );
    expect(normalizeApiBaseUrl("/api/")).toBe("/api");
  });
});

describe("API authentication interceptor", () => {
  it("sends the tab-scoped Bearer token with authenticated requests", async () => {
    setAuthToken("session-jwt");
    const adapter = vi.fn(responseAdapter({
      success: true,
      user: { id: "user-1", email: "taylor@example.test" },
    }));
    api.defaults.adapter = adapter;

    await getCurrentUser();

    expect(adapter).toHaveBeenCalledOnce();
    expect(adapter.mock.calls[0][0].headers.Authorization).toBe("Bearer session-jwt");
  });

  it("clears the session token after an authenticated request receives 401", async () => {
    setAuthToken("expired-jwt");
    api.defaults.adapter = async (config) => {
      const error = new Error("Unauthorized");
      error.config = config;
      error.response = {
        config,
        data: { success: false, message: "Authentication required" },
        headers: {},
        status: 401,
        statusText: "Unauthorized",
      };
      throw error;
    };

    await expect(getCurrentUser()).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(sessionStorage.getItem("eventbook.authToken")).toBeNull();
  });

  it("does not clear an existing token when credential submission fails", async () => {
    setAuthToken("previous-jwt");
    api.defaults.adapter = async (config) => {
      const error = new Error("Invalid credentials");
      error.config = config;
      error.response = {
        config,
        data: { success: false, message: "Invalid email or password" },
        headers: {},
        status: 401,
        statusText: "Unauthorized",
      };
      throw error;
    };

    await expect(login({
      email: "taylor@example.test",
      password: "incorrect-password",
    })).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("previous-jwt");
  });
});
