const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getBodyRecord(body) {
  return body && typeof body === "object" && !Array.isArray(body) ? body : {};
}

function validatePassword(password) {
  if (typeof password !== "string" || password.length === 0) {
    return "Password is required";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters";
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return "Password must not exceed 72 bytes";
  }

  return null;
}

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function validateRegistrationInput(body) {
  const values = getBodyRecord(body);
  const name = typeof values.name === "string" ? values.name.trim() : "";
  const email = normalizeEmail(values.email);
  const passwordError = validatePassword(values.password);

  if (!name) {
    return { error: "Name is required" };
  }
  if (!email) {
    return { error: "Email is required" };
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: "A valid email address is required" };
  }
  if (passwordError) {
    return { error: passwordError };
  }

  return { value: { name, email, password: values.password } };
}

export function validateLoginInput(body) {
  const values = getBodyRecord(body);
  const email = normalizeEmail(values.email);
  const passwordError = validatePassword(values.password);

  if (!email) {
    return { error: "Email is required" };
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: "A valid email address is required" };
  }
  if (passwordError) {
    return { error: passwordError };
  }

  return { value: { email, password: values.password } };
}
