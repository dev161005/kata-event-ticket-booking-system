import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from "./authToken.js";

describe("session token storage", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("stores tokens only in sessionStorage and removes them on logout", () => {
    setAuthToken("backend-jwt");

    expect(getAuthToken()).toBe("backend-jwt");
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("backend-jwt");
    expect(localStorage.length).toBe(0);

    clearAuthToken();

    expect(getAuthToken()).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });
});
