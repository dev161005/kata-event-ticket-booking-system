import api from "./api.js";

function normalizeEvent(event) {
  if (!event) return null;
  return { ...event, id: String(event._id || event.id) };
}

export async function listEvents(params = {}, options = {}) {
  const { data } = await api.get("/events", {
    params,
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return {
    events: data.events.map(normalizeEvent),
    pagination: data.pagination,
  };
}

export async function getEvent(id, options = {}) {
  const config = options.signal ? { signal: options.signal } : undefined;
  const { data } = config
    ? await api.get(`/events/${id}`, config)
    : await api.get(`/events/${id}`);
  return normalizeEvent(data.event);
}

export async function createEvent(event) {
  const { data } = await api.post("/events", event);
  return normalizeEvent(data.event);
}

export async function updateEvent(id, event) {
  const { data } = await api.put(`/events/${id}`, event);
  return normalizeEvent(data.event);
}

export async function archiveEvent(id) {
  const { data } = await api.delete(`/events/${id}`);
  return normalizeEvent(data.event);
}

export async function addEventSeats(id, quantity) {
  const { data } = await api.post(`/events/${id}/add-seats`, { quantity });
  return normalizeEvent(data.event);
}

export async function uploadEventImage(file) {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await api.post("/events/upload-image", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function deleteUploadedEventImage(imagePublicId) {
  const { data } = await api.delete("/events/upload-image", {
    data: { imagePublicId },
  });
  return data;
}

export async function searchEventImage({ name, category, description }) {
  const { data } = await api.post("/events/image-search", { name, category, description });
  return data.image;
}
