# EventBook API reference

Base URL for local development: `http://localhost:5000/api`. The API returns JSON. Protected endpoints require `Authorization: Bearer <JWT>`. Unless shown otherwise, errors use `{ "success": false, "message": "..." }`.

The API source is the Express route/controller/validator implementation. Payment endpoints are demonstrations and never process real money or store payment credentials.

## Phase 18 admin dashboard and user management

### `GET /admin/dashboard/stats`

- **Authentication:** Admin bearer token.
- **Success (`200`):** `{ "success": true, "totalEvents": 12, "totalBookings": 34, "totalUsers": 56, "totalRevenue": 1250000, "recentBookings": [...] }`
- `totalEvents` counts non-archived events.
- `totalBookings` sums the `tickets` quantities of confirmed bookings only. Pending, cancelled, failed, and expired bookings are excluded.
- `totalUsers` counts registered accounts with role `user`, excluding administrators.
- `totalRevenue` sums successfully captured `SUCCESS` payments in paise, excluding payments linked to cancelled bookings. Refunded and unsuccessful payment statuses are excluded.
- `recentBookings` contains up to eight newest non-failed/non-expired booking records.

### `GET /admin/bookings`

- **Authentication:** Admin bearer token.
- **Query:** `page`, `limit`.
- **Success (`200`):** Paginated valid bookings sorted newest first.

### `GET /admin/users`

- **Authentication:** Admin bearer token.
- **Query:** `page`, `limit`, `search`, `status`, `startDate`, `endDate`.
- `search` matches customer name or email.
- `status=active` is the default account status; `inactive` returns no records because this application has no tested account-suspension workflow.
- The response excludes password and authentication fields.

### `GET /admin/users/:id`

- **Authentication:** Admin bearer token.
- **Success (`200`):** Safe profile fields, aggregate booking statistics, and recent booking history.
- `400` invalid ID, `403` regular-user access, `404` customer not found, and `500` aggregate/query failure responses use the standard API error shape.

## Individual ticket APIs

Tickets are created only after the backend confirms a captured payment. One
booking of `N` tickets produces exactly `N` ticket records. A user must be
authenticated and own the booking to view tickets or download a PDF.

### `GET /tickets/bookings/:bookingId`

- **Authentication:** Booking owner.
- **Success (`200`):** `{ "success": true, "booking": {...}, "tickets": [...] }`.
- Each ticket includes its random ticket ID, unique code, sequence, status,
  event details, booking reference, customer name, and a distinct
  `qrCodeDataUrl` for a valid ticket. QR token hashes are never returned.
- `404` for another user's booking, an unpaid/pending booking, or an unknown
  booking. `500` indicates missing/inconsistent ticket records.

### `GET /tickets/:ticketId/pdf`

- **Authentication:** Ticket owner.
- **Success (`200`):** An individual `application/pdf` attachment containing
  that ticket's event/booking details, code, status, and QR image when valid.
- **Errors:** `400` malformed ticket UUID; `404` ticket not owned by the user.

### `GET /admin/tickets`

- **Authentication:** Admin bearer token.
- **Query:** `page` (default 1), `limit` (default 50, maximum 100), optional
  `eventId`, `search` (ticket code), and `status` (`VALID`, `CHECKED_IN`, or
  `CANCELLED`).
- **Success (`200`):** `{ "success": true, "tickets": [...], "pagination": {...} }`.

### `POST /admin/tickets/check-in`

- **Authentication:** Admin bearer token; limited to 30 attempts per IP per
  minute per server process.
- **QR body:** `{ "ticketId": "UUID", "token": "opaque-random-token" }`.
- **Manual body:** `{ "ticketCode": "EB-..." }`.
- **Success (`200`):** Atomically changes a valid paid ticket to `CHECKED_IN`
  and returns safe ticket/event/customer fields. Its QR credentials are
  invalidated.
- **Errors:** `400` malformed or invalid QR credential; `404` unknown ticket;
  `409` unpaid, cancelled, or already checked-in ticket; `403` non-admin.

The customer route `/my-tickets/:bookingId` requires login. Confirmation emails
link to this private route and do not contain QR credentials. Each valid-ticket
page/PDF request issues a new random token and stores only its SHA-256 hash;
recently issued hashes are retained (up to 10) so the displayed QR and a
downloaded PDF can both be used. Check-in or cancellation clears all hashes.

## Phase 17 booking and event APIs

### `GET /bookings/allowance/:eventId`

- **Authentication:** Required.
- **Success (`200`):** `{ "success": true, "activeTickets": 4, "remainingTickets": 6, "maximumTickets": 10 }`
- Booking, cancellation, and payment workflows count only active confirmed or valid pending reservations toward this allowance.

### `GET /events?section=upcoming|past`

- `section=upcoming` returns active upcoming/ongoing events sorted ascending by event date.
- `section=past` returns completed events sorted descending by event date.
- Existing search, venue, category, date, price, and pagination parameters remain supported.

### Event image URLs

- **Authentication:** Creating or updating events requires an admin bearer token.
- **Create/update fields:** Optional `imageUrl` must be a syntactically valid
  HTTPS URL without embedded credentials. Existing image URLs are preserved
  unless an update explicitly supplies a changed `imageUrl`.
- **Display:** Event listing and detail responses return `imageUrl`,
  `imageAlt`, and `imageSource`. The browser loads the external URL directly
  and shows bundled category artwork if it is missing or fails to load.
- **Fallback:** Omit `imageUrl` on create or submit an empty string on update
  to use the bundled category fallback.
- There is no multipart upload or image-delete API; the backend never stores
  image files.

## Phase 16 public and support routes

### `GET /contact/config`

- **Authentication:** None.
- **Success (`200`):** Returns configured support email, support hours, and business location. Empty strings indicate that a value is not configured.

### `POST /contact`

- **Authentication:** Optional. Authenticated users are associated by server-side user ID when a valid bearer token is supplied.
- **Body:**

```json
{
  "name": "Asha Example",
  "email": "asha@example.com",
  "subject": "Booking Issue",
  "bookingReference": "507f1f77bcf86cd799439011",
  "message": "My booking status needs support review."
}
```

- **Success (`201`):** `{ "success": true, "message": "Your support request was received.", "referenceNumber": "EB-CNT-..." }`
- **Validation:** `400` with a field-level `errors` object.
- **Rate limit:** `429` for excessive submissions from the same IP.
- **Email behavior:** Customer acknowledgement and configured support/admin notification emails are queued through the existing email log. Email failure does not reject or delete the persisted contact message.

### `GET /contact/admin`

- **Authentication:** Admin bearer token.
- **Query:** `page`, `limit`, `search`, `status`, `subject`.
- **Success (`200`):** `{ "success": true, "messages": [...], "pagination": {...} }`

### `GET /contact/admin/:id`

- **Authentication:** Admin bearer token.
- **Success (`200`):** The complete contact message.

### `PATCH /contact/admin/:id/status`

- **Authentication:** Admin bearer token.
- **Body:** `{ "status": "NEW" | "IN_PROGRESS" | "RESOLVED", "remark": "Optional admin reply", "idempotencyKey": "Optional retry key" }`
- **Success (`200`):** `{ "success": true, "message": {...} }`
- **Behavior:** Status changes and non-empty remarks are appended to server-maintained history. No remark is created for an empty remark, and unchanged status/remark combinations do not create email notifications.
- **Email behavior:** Successful updates enqueue a customer notification through the existing email queue. Email queue failure does not revert the persisted status or remark.
- **Errors:** `400` invalid status or ID, `403` regular-user access, `404` unknown message.

## Health

### `GET /health`

- **Authentication:** None.
- **Request:** No parameters or body.
- **Success (`200`):**

```json
{
  "success": true,
  "message": "EventBook API is running"
}
```

- **Common errors:** `404` for an unknown route.
- **Note:** This reports that the Express API is responding; it does not check MongoDB readiness.

## Authentication

### `POST /auth/register`

- **Authentication/admin:** None. Public registration always creates a `user`; a supplied role is not used to grant admin privileges.
- **Body:**

```json
{
  "name": "Avery Example",
  "email": "avery@example.com",
  "password": "example-password"
}
```

- **Validation:** Name is required; email must be valid (maximum 254 characters); password must be 8–72 UTF-8 bytes. Extra fields do not set a role.
- **Success (`201`):**

```json
{
  "success": true,
  "message": "Registration successful",
  "user": {
    "id": "64f000000000000000000001",
    "name": "Avery Example",
    "email": "avery@example.com",
    "role": "user",
    "createdAt": "2027-01-01T00:00:00.000Z",
    "updatedAt": "2027-01-01T00:00:00.000Z"
  },
  "token": "SIGNED_JWT"
}
```

- **Common errors:** `400` invalid input; `409` duplicate email; `500` unexpected server/database failure.

### `POST /auth/login`

- **Authentication/admin:** None.
- **Body:** `{ "email": "avery@example.com", "password": "example-password" }`.
- **Success (`200`):**

```json
{
  "success": true,
  "message": "Login successful",
  "token": "<JWT>",
  "user": {
    "id": "64f000000000000000000001",
    "name": "Avery Example",
    "email": "avery@example.com",
    "role": "user",
    "createdAt": "2027-01-01T00:00:00.000Z",
    "updatedAt": "2027-01-01T00:00:00.000Z"
  }
}
```

- **Common errors:** `400` invalid input; `401` invalid email/password; `500` server failure or invalid JWT configuration.

### `GET /auth/me`

- **Authentication/admin:** Valid Bearer JWT required.
- **Request:** No query parameters or body.
- **Success (`200`):** `{ "success": true, "user": { "id", "name", "email", "role", "createdAt", "updatedAt" } }`.
- **Common errors:** `401` missing/invalid/expired token or deleted account; `500` user lookup or JWT configuration failure.

## Events

The `price` field and price filters are integer **paise**, not rupees. Public event reads exclude archived events.

### `GET /events`

- **Authentication/admin:** None.
- **Query parameters (all optional):**

| Parameter | Meaning and validation |
| --- | --- |
| `search` | Case-insensitive partial event-name match; trimmed, 1–100 characters. Special regex characters are escaped. |
| `venue` | Case-insensitive partial venue match; trimmed, 1–100 characters. |
| `category` | Case-insensitive exact category match; trimmed, 1–100 characters. |
| `startDate`, `endDate` | Inclusive date bounds; date-only `YYYY-MM-DD` or ISO datetime with timezone. `startDate` cannot exceed `endDate`. |
| `minPrice`, `maxPrice` | Inclusive non-negative safe integers in paise; minimum cannot exceed maximum. |
| `sortBy` | `date`, `price`, or `name`; defaults to `date`. |
| `order` | `asc` or `desc`; defaults to `asc`. |
| `page` | Positive integer; defaults to `1`, maximum `1,000,000`. |
| `limit` | Positive integer; defaults to `20`, maximum `100`. |

Unknown query parameters are rejected. Sorting has a stable ascending `_id` tie-breaker.

- **Success (`200`):**

```json
{
  "success": true,
  "events": [
    {
      "_id": "64f000000000000000000010",
      "eventCode": "EVT-101",
      "name": "Live Music Night",
      "description": "An evening of live music.",
      "venue": "Central Hall",
      "category": "Music",
      "eventDate": "2027-06-15T18:00:00.000Z",
      "price": 250000,
      "totalSeats": 100,
      "availableSeats": 100,
      "createdBy": "64f000000000000000000001",
      "isArchived": false,
      "createdAt": "2027-01-01T00:00:00.000Z",
      "updatedAt": "2027-01-01T00:00:00.000Z",
      "__v": 0
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

- **Common errors:** `400` unsupported or invalid query; `500` listing failure.

### `GET /events/:id`

- **Authentication/admin:** None.
- **Path:** `id` is a MongoDB ObjectId.
- **Success (`200`):** `{ "success": true, "event": <event document> }`, with the fields shown in the listing response.
- **Common errors:** `400` malformed ID; `404` missing or archived event; `500` retrieval failure.

### `POST /events`

- **Authentication/admin:** Admin Bearer JWT required.
- **Body:**

```json
{
  "eventCode": "EVT-102",
  "name": "Community Theatre",
  "description": "An evening performance.",
  "venue": "Central Hall",
  "category": "Theatre",
  "eventDate": "2027-08-15T18:00:00.000Z",
  "price": 180000,
  "totalSeats": 80
}
```

- **Validation:** Required non-empty text fields; future event date; non-negative safe integer `price` in paise; positive safe integer `totalSeats`. `eventCode` is optional; when omitted, the server generates a cryptographically random unique code. Initial `availableSeats` equals `totalSeats`. `createdBy`, archive fields, and available seats are server-controlled.
- **Success (`201`):** `{ "success": true, "event": <created event document> }`.
- **Common errors:** `400` invalid body; `401` missing/invalid token; `403` non-admin; `409` duplicate `eventCode`; `500` creation failure.

### `PUT /events/:id`

- **Authentication/admin:** Admin Bearer JWT required.
- **Body:** One or more mutable fields only: `name`, `description`, `venue`, `category`, `eventDate` (future), `price` (non-negative safe integer paise). Immutable or unknown fields are rejected.
- **Success (`200`):** `{ "success": true, "event": <updated event document> }`.
- **Common errors:** `400` malformed ID or invalid/empty update; `401` missing/invalid token; `403` non-admin; `404` missing event; `409` archived event; `500` update failure.

### `DELETE /events/:id` (archive)

- **Authentication/admin:** Admin Bearer JWT required.
- **Request:** No body. This marks the event archived; it does not delete the event or booking history.
- **Success (`200`):** `{ "success": true, "event": <event document> }` with `isArchived: true` and `archivedAt` set. Re-archiving an already archived event returns its current document.
- **Common errors:** `400` malformed ID; `401` missing/invalid token; `403` non-admin; `404` missing event; `500` archival failure.

### `POST /events/:id/add-seats`

- **Authentication/admin:** Admin Bearer JWT required.
- **Body:** `{ "quantity": 25 }`, where `quantity` is a positive safe integer. Both `totalSeats` and `availableSeats` increase by this amount.
- **Success (`200`):** `{ "success": true, "event": <updated event document> }`.
- **Common errors:** `400` malformed ID/quantity; `401` missing/invalid token; `403` non-admin; `404` missing event; `409` archived event or safe-integer capacity exceeded; `500` update failure.

## Bookings

All booking endpoints require a Bearer JWT. Ownership is determined by the authenticated account, not by a client-supplied user ID. `pricePerTicket`/`totalPrice` are integer paise; `pricePerTicket` is the stored price snapshot.

### `POST /bookings`

- **Authentication/admin:** Authenticated user; no admin requirement.
- **Body:** `{ "eventId": "64f000000000000000000010", "tickets": 2 }`.
- **Success (`201`):**

```json
{
  "success": true,
  "booking": {
    "bookingId": "64f000000000000000000020",
    "eventId": "64f000000000000000000010",
    "eventName": "Live Music Night",
    "tickets": 2,
    "pricePerTicket": 250000,
    "totalPrice": 500000,
    "bookingDate": "2027-01-01T00:00:00.000Z",
    "status": "confirmed"
  }
}
```

- **Common errors:** `400` invalid event ID/ticket count; `401` missing/invalid token; `404` missing event; `409` archived/started event, insufficient seats, safe-integer total overflow, or booking conflict; `500` internal/transaction failure.

### `GET /bookings/my`

- **Authentication/admin:** Authenticated user; returns only that user's bookings.
- **Query parameters:** `page` defaults to `1` and `limit` to `20`; both must be positive integers, maximum `1,000,000` and `100` respectively.
- **Success (`200`):**

```json
{
  "success": true,
  "bookings": [
    {
      "bookingId": "64f000000000000000000020",
      "eventId": "64f000000000000000000010",
      "eventName": "Live Music Night",
      "eventDate": "2027-06-15T18:00:00.000Z",
      "venue": "Central Hall",
      "tickets": 2,
      "pricePerTicket": 250000,
      "totalPrice": 500000,
      "bookingDate": "2027-01-01T00:00:00.000Z",
      "status": "confirmed"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Bookings are ordered newest first. If event details are no longer available, the related event fields can be `null`.
- **Common errors:** `400` invalid pagination; `401` missing/invalid token; `500` retrieval failure.

### `GET /bookings/:id`

- **Authentication/admin:** Authenticated owner only.
- **Path:** `id` is a MongoDB ObjectId.
- **Success (`200`):** `{ "success": true, "booking": <booking object with the fields shown above> }`.
- **Common errors:** `400` malformed ID; `401` missing/invalid token; `404` missing booking or booking owned by another user; `500` retrieval failure.

### `PATCH /bookings/:id/cancel`

- **Authentication/admin:** Authenticated owner only.
- **Request:** No body. Only confirmed bookings for events that have not started can be cancelled.
- **Success (`200`):** `{ "success": true, "booking": <booking object with status "cancelled"> }`. Cancellation preserves the booking and price snapshot and restores seats once.
- **Common errors:** `400` malformed ID; `401` missing/invalid token; `404` missing booking or booking owned by another user; `409` already cancelled, event started/unavailable, seat restoration conflict/capacity error; `500` transaction failure.

## Razorpay Test Mode payments

Razorpay Test Mode payments use the official server SDK and Checkout script. Secrets are backend-only. All payment endpoints require JWT authentication unless they are public Razorpay webhook callbacks.

### `POST /payments/checkout`

- **Body:** `{ "eventId": "<ObjectId>", "tickets": 2, "paymentMethod": "RAZORPAY", "idempotencyKey": "optional-key" }`.
- **Payment method:** `RAZORPAY`.
- **Behavior:** Validates the event and quantity, transactionally reserves seats, calculates integer-paise amount from the Event price, creates a `pending` Booking and `PENDING` Payment, and sets `expiresAt` from `PAYMENT_RESERVATION_EXPIRY_MS`.
- **Success (`201`):** Returns public Razorpay order fields, pending `payment`, and linked `booking`.
- **Common errors:** `400` invalid body or amount below 100 paise; `401` missing/invalid token; `404` event missing; `409` archived/started event, insufficient seats, or integer overflow; `502/503` provider configuration or API failure.

### `POST /payments/verify`

- **Body:** `{ "razorpay_order_id": "...", "razorpay_payment_id": "...", "razorpay_signature": "...", "idempotencyKey": "optional-key" }`.
- **Behavior:** Validates ownership and the order match, verifies the HMAC-SHA256 signature with timing-safe comparison, fetches the payment from Razorpay, and confirms the booking only when captured.
- **Success (`200`):** Returns `SUCCESS` and confirmed booking, or `AUTHORIZED` without confirmation. Repeated valid verification is idempotent.
- **Common errors:** `400` missing fields, invalid signature, or wrong order; `404` non-owned/missing payment; `409` expired reservation requiring reconciliation; `502/503` provider/API configuration failure.

### `POST /payments/webhook`

- Public signed endpoint. Configure the raw request body and `RAZORPAY_WEBHOOK_SECRET`. Handles `payment.captured`, `payment.failed`, and `order.paid`, stores processed event IDs, rejects invalid signatures, and ignores mismatched or duplicate events.

### `GET /payments/:id`

- **Success (`200`):** Returns owner-only Razorpay payment and booking details. Expired pending reservations are expired before the response.
- **Common errors:** `400` malformed ID; `401` missing/invalid token; `404` missing/non-owned payment.

### `GET /payments/my`

- **Query:** `page` and `limit` use the same pagination conventions as booking lists.
- **Success (`200`):** Returns paginated owner-only Razorpay payment records and linked booking summaries.

Payment statuses are `PENDING`, `SUCCESS`, `FAILED`, or `EXPIRED`. Booking statuses include `pending`, `confirmed`, `cancelled`, `failed`, and `expired`. Sensitive demo form values are not sent to or stored by the backend.

## Postman

Import [`docs/postman/eventbook.postman_collection.json`](postman/eventbook.postman_collection.json) into Postman. Set `baseUrl` if needed. The collection can save a login token and IDs from successful create responses; use an admin token for event-management requests. The collection contains no credentials.
