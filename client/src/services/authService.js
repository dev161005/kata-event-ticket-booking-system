import api from "./api.js";

export async function register(credentials) {
  const { data } = await api.post("/auth/register", {
    name: credentials.name,
    email: credentials.email,
    password: credentials.password,
  });
  return { token: data.token, user: data.user };
}

export async function login(credentials) {
  const { data } = await api.post("/auth/login", {
    email: credentials.email,
    password: credentials.password,
  });
  return { token: data.token, user: data.user };
}

export async function getCurrentUser() {
  const { data } = await api.get("/auth/me");
  return data.user;
}
