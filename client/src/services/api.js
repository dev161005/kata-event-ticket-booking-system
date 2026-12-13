import axios from "axios";
import { clearAuthToken, getAuthToken } from "./authToken.js";

export function normalizeApiBaseUrl(baseURL) {
  const value = typeof baseURL === "string" ? baseURL.trim() : "";
  const normalized = value.replace(/\/+$/, "");
  if (!normalized) return "/api";
  if (/^https?:\/\/[^/?#]+$/i.test(normalized)) {
    return `${normalized}/api`;
  }
  return normalized;
}

const api = axios.create({
  baseURL: normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    delete config.headers.Authorization;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    const isCredentialSubmission =
      url.endsWith("/auth/login") || url.endsWith("/auth/register");
    if (error.response?.status === 401 && !isCredentialSubmission) {
      clearAuthToken();
    }
    return Promise.reject(error);
  }
);

export default api;
