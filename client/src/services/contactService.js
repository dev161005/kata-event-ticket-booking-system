import api from "./api.js";

export async function getContactConfig() {
  const { data } = await api.get("/contact/config");
  return data;
}

export async function submitContactMessage(payload) {
  const { data } = await api.post("/contact", payload);
  return data;
}

export async function listContactMessages(params = {}) {
  const { data } = await api.get("/contact/admin", { params });
  return data;
}

export async function getContactMessage(id) {
  const { data } = await api.get(`/contact/admin/${id}`);
  return data;
}

export async function updateContactMessageStatus(id, status, remark = "", idempotencyKey) {
  const { data } = await api.patch(`/contact/admin/${id}/status`, {
    status,
    remark,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });
  return data;
}
