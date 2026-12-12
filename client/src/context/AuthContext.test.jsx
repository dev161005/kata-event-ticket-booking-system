import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/authService.js", () => ({
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
}));

import * as authService from "../services/authService.js";
import { AuthProvider, useAuth } from "./AuthContext.jsx";

const user = {
  id: "507f1f77bcf86cd799439011",
  name: "Taylor",
  email: "taylor@example.test",
  role: "user",
};

afterEach(cleanup);

function AuthProbe() {
  const {
    error,
    loading,
    login,
    logout,
    register,
    retrySessionCheck,
    user: currentUser,
  } = useAuth();
  return (
    <div>
      <p>{loading ? "Loading session" : "Session ready"}</p>
      <p>{currentUser?.email || "Signed out"}</p>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => login("taylor@example.test", "secret-password")} type="button">Sign in</button>
      <button onClick={() => logout()} type="button">Sign out</button>
      <button onClick={() => register({ name: "Taylor", email: "taylor@example.test", password: "secret-password" })} type="button">Register</button>
      <button onClick={retrySessionCheck} type="button">Retry session check</button>
    </div>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <AuthProbe />
    </AuthProvider>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    authService.getCurrentUser.mockResolvedValue(null);
  });

  it("verifies an existing session with the backend before restoring its user", async () => {
    sessionStorage.setItem("eventbook.authToken", "existing-jwt");
    authService.getCurrentUser.mockResolvedValue(user);

    renderAuth();

    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(authService.getCurrentUser).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("existing-jwt");
  });

  it("stores the returned token for the tab and uses the returned backend profile", async () => {
    authService.login.mockResolvedValue({ token: "new-jwt", user });
    renderAuth();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("new-jwt");
    expect(authService.login).toHaveBeenCalledWith({
      email: "taylor@example.test",
      password: "secret-password",
    });
  });

  it("clears the session on logout", async () => {
    sessionStorage.setItem("eventbook.authToken", "existing-jwt");
    authService.getCurrentUser.mockResolvedValue(user);
    renderAuth();
    await screen.findByText(user.email);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByText("Signed out")).toBeInTheDocument();
    expect(sessionStorage.getItem("eventbook.authToken")).toBeNull();
  });

  it("removes an expired token after the backend rejects session restoration", async () => {
    sessionStorage.setItem("eventbook.authToken", "expired-jwt");
    authService.getCurrentUser.mockRejectedValue({
      response: { status: 401, data: { message: "Authentication required" } },
    });

    renderAuth();

    expect(await screen.findByText("Signed out")).toBeInTheDocument();
    await waitFor(() => {
      expect(sessionStorage.getItem("eventbook.authToken")).toBeNull();
    });
  });

  it("does not clear a valid token when session verification only has a network failure", async () => {
    sessionStorage.setItem("eventbook.authToken", "maybe-valid-jwt");
    authService.getCurrentUser.mockRejectedValue(new Error("network down"));

    renderAuth();

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not verify/i);
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("maybe-valid-jwt");
  });

  it("allows retrying session verification after a network failure", async () => {
    sessionStorage.setItem("eventbook.authToken", "maybe-valid-jwt");
    authService.getCurrentUser
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(user);
    renderAuth();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not verify/i);

    fireEvent.click(screen.getByRole("button", { name: "Retry session check" }));

    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(authService.getCurrentUser).toHaveBeenCalledTimes(2);
  });

  it("registers and automatically stores the returned session", async () => {
    authService.register.mockResolvedValue({ token: "new-registration-jwt", user });
    renderAuth();

    fireEvent.click(screen.getByRole("button", { name: "Register" }));

    await waitFor(() => expect(authService.register).toHaveBeenCalledWith({
      name: "Taylor",
      email: "taylor@example.test",
      password: "secret-password",
    }));
    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("new-registration-jwt");
  });
});
