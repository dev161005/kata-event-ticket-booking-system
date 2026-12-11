const TOKEN_KEY = "eventbook.authToken";
const listeners = new Set();

export function getAuthToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
  listeners.forEach((listener) => listener(token));
}

export function clearAuthToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  listeners.forEach((listener) => listener(null));
}

export function subscribeToAuthToken(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
