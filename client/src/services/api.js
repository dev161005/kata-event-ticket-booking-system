import axios from "axios";
import { clearAuthToken, getAuthToken } from "./authToken.js";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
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
