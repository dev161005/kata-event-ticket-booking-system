import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getCurrentUser,
  login as loginUser,
  register as registerUser,
} from "../services/authService.js";
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
  subscribeToAuthToken,
} from "../services/authToken.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [restoreAttempt, setRestoreAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();

    if (!token) {
      setUser(null);
      setError("");
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError("");
    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError?.response?.status === 401) {
          clearAuthToken();
          setUser(null);
          setError("");
        } else {
          setUser(null);
          setError("Could not verify your session. Check your connection and retry.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [restoreAttempt]);

  useEffect(
    () =>
      subscribeToAuthToken((token) => {
        if (!token) {
          setUser(null);
          setError("");
        }
      }),
    []
  );

  const login = useCallback(async (email, password) => {
    setError("");
    const result = await loginUser({ email, password });
    setAuthToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(
    async ({ name, email, password }) => {
      setError("");
      const result = await registerUser({ name, email, password });
      setAuthToken(result.token);
      setUser(result.user);
      return result.user;
    },
    []
  );

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    setError("");
  }, []);

  const retrySessionCheck = useCallback(() => {
    setRestoreAttempt((attempt) => attempt + 1);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      login,
      register,
      logout,
      retrySessionCheck,
    }),
    [user, loading, error, login, register, logout, retrySessionCheck]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
