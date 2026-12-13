import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api.js", () => ({
  default: {
    delete: vi.fn(),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

import api from "./api.js";
import {
  addEventSeats,
  archiveEvent,
  createEvent,
  deleteUploadedEventImage,
  getEvent,
  listEvents,
  updateEvent,
  uploadEventImage,
} from "./eventService.js";

const eventDocument = {
  _id: "507f1f77bcf86cd799439011",
  name: "Jazz Night",
  price: 25000,
  availableSeats: 8,
  totalSeats: 20,
  isArchived: false,
};

describe("eventService API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses backend query names and converts Mongo event documents without changing paise", async () => {
    const pagination = { page: 2, limit: 20, total: 25, totalPages: 2 };
    api.get.mockResolvedValue({
      data: { success: true, events: [eventDocument], pagination },
    });

    await expect(
      listEvents({
        search: "jazz",
        venue: "Hall",
        category: "Music",
        startDate: "2027-01-01",
        endDate: "2027-01-31",
        minPrice: 10000,
        maxPrice: 50000,
        sortBy: "price",
        order: "desc",
        page: 2,
        limit: 20,
      })
    ).resolves.toEqual({
      events: [{ ...eventDocument, id: eventDocument._id }],
      pagination,
    });
    expect(api.get).toHaveBeenCalledWith("/events", {
      params: {
        search: "jazz",
        venue: "Hall",
        category: "Music",
        startDate: "2027-01-01",
        endDate: "2027-01-31",
        minPrice: 10000,
        maxPrice: 50000,
        sortBy: "price",
        order: "desc",
        page: 2,
        limit: 20,
      },
    });
  });

  it("gets one event from the backend response envelope", async () => {
    api.get.mockResolvedValue({ data: { success: true, event: eventDocument } });

    await expect(getEvent(eventDocument._id)).resolves.toEqual({
      ...eventDocument,
      id: eventDocument._id,
    });
    expect(api.get).toHaveBeenCalledWith(`/events/${eventDocument._id}`);
  });

  it("sends the existing event creation and update payload formats", async () => {
    const payload = {
      eventCode: "JAZZ-1",
      name: "Jazz Night",
      description: "Live jazz",
      venue: "The Hall",
      category: "Music",
      eventDate: "2027-01-01T10:00:00.000Z",
      price: 25000,
      totalSeats: 20,
    };
    api.post.mockResolvedValue({ data: { success: true, event: eventDocument } });
    api.put.mockResolvedValue({ data: { success: true, event: eventDocument } });

    await createEvent(payload);
    await updateEvent(eventDocument._id, { name: "Jazz Night Updated", price: 30000 });

    expect(api.post).toHaveBeenCalledWith("/events", payload);
    expect(api.put).toHaveBeenCalledWith(`/events/${eventDocument._id}`, {
      name: "Jazz Night Updated",
      price: 30000,
    });
  });

  it("uploads the selected event image as multipart form data", async () => {
    const file = new File(["image bytes"], "poster.webp", { type: "image/webp" });
    api.post.mockResolvedValue({
      data: {
        success: true,
        imageUrl: "https://images.example.test/eventbook/events/poster.webp",
        imagePublicId: "eventbook/events/poster",
        imageSource: "cloudinary",
      },
    });

    await uploadEventImage(file);

    const [url, formData, config] = api.post.mock.calls[0];
    expect(url).toBe("/events/upload-image");
    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get("image")).toBe(file);
    expect(config.headers["Content-Type"]).toBe("multipart/form-data");
  });

  it("requests deletion only for an unassociated Cloudinary public ID", async () => {
    api.delete.mockResolvedValue({ data: { success: true, deleted: true } });

    await expect(deleteUploadedEventImage(
      "eventbook/events/unused"
    )).resolves.toEqual({ success: true, deleted: true });

    expect(api.delete).toHaveBeenCalledWith("/events/upload-image", {
      data: { imagePublicId: "eventbook/events/unused" },
    });
  });

  it("archives events and adds seats using the server's quantity field", async () => {
    api.delete.mockResolvedValue({ data: { success: true, event: eventDocument } });
    api.post.mockResolvedValue({ data: { success: true, event: eventDocument } });

    await archiveEvent(eventDocument._id);
    await addEventSeats(eventDocument._id, 12);

    expect(api.delete).toHaveBeenCalledWith(`/events/${eventDocument._id}`);
    expect(api.post).toHaveBeenCalledWith(
      `/events/${eventDocument._id}/add-seats`,
      { quantity: 12 }
    );
  });
});
