# EventBook database reference

The application uses Mongoose models backed by MongoDB. Schema timestamps create `createdAt` and `updatedAt` date fields. Unless stated otherwise, IDs and references use MongoDB `ObjectId`. Model validation does not replace request validation or a transaction.

## User

| Field | Type | Required/default | Validation/index |
| --- | --- | --- | --- |
| `_id` | ObjectId | MongoDB-generated | Primary identifier. |
| `name` | String | Required | Trimmed. |
| `email` | String | Required | Trimmed, lowercased, basic email format validation; unique `email_1` index. |
| `password` | String | Required | Minimum 8 characters at schema level; application stores bcryptjs hash using 12 salt rounds; `select: false`. |
| `role` | String | Defaults to `user` | Enum: `user`, `admin`. Public registration creates `user`; admin provisioning is outside the public API. |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps | Maintained by Mongoose. |

## Event

| Field | Type | Required/default | Validation/index |
| --- | --- | --- | --- |
| `_id` | ObjectId | MongoDB-generated | Primary identifier. |
| `eventCode` | String | Required | Trimmed; unique `eventCode_1` index. |
| `name`, `description` | String | Required | Trimmed. |
| `venue` | String | Required | Trimmed; `venue_1` index. |
| `category` | String | Required | Trimmed; `category_1` index. |
| `eventDate` | Date | Required | `eventDate_1` index; request create/update validation requires a future date. |
| `price` | Number | Required | Non-negative safe integer in **paise**; `price_1` index. |
| `imageUrl` | String | Optional | New admin input must be an HTTPS URL. Existing HTTP(S) and local fallback URLs remain compatible and are not rewritten. |
| `imageAlt`, `imageSource` | String | Optional | Accessible image description and source attribution. |
| `totalSeats` | Number | Required | Positive safe integer. |
| `availableSeats` | Number | Required | Non-negative safe integer and no greater than `totalSeats`; initialized to capacity on create. |
| `createdBy` | ObjectId ref `User` | Optional in schema | Set to authenticated admin when created through API. No explicit index. |
| `isArchived` | Boolean | Defaults to `false` | `isArchived_1` index. |
| `archivedAt` | Date | Optional | Set when event is archived. |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps | Maintained by Mongoose. |

The `eventCode` uniqueness constraint is a database unique index; duplicate values produce an API `409`. Archiving preserves the document and does not cascade-delete bookings.

## Booking

| Field | Type | Required/default | Validation/index |
| --- | --- | --- | --- |
| `_id` | ObjectId | MongoDB-generated | Booking identifier. API calls this `bookingId`. |
| `user` | ObjectId ref `User` | Required | `user_1` index; assigned from the authenticated user. |
| `event` | ObjectId ref `Event` | Required | `event_1` index. |
| `tickets` | Number | Required | Positive safe integer. |
| `totalPrice` | Number | Required | Non-negative safe integer in paise. |
| `priceSnapshot` | Number | Required | Non-negative safe integer in paise; preserves ticket price at booking time. |
| `bookingDate` | Date | Defaults to current time | `bookingDate_1` index. |
| `status` | String | Defaults to `confirmed` | Enum: `confirmed`, `cancelled`; `status_1` index. |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps | Maintained by Mongoose. |

## Ticket

| Field | Type | Required/default | Validation/index |
| --- | --- | --- | --- |
| `_id` | ObjectId | MongoDB-generated | Internal primary identifier. |
| `ticketId` | String | Required | Cryptographically random UUID v4; unique index; used by APIs and QR payloads. |
| `booking`, `event`, `user` | ObjectId refs | Required | Indexed references to the owning booking, event, and customer. |
| `ticketNumber` | Number | Required | Positive integer; unique together with `booking`. |
| `ticketCode` | String | Required | Random uppercase code; globally unique index for manual admin check-in. |
| `status` | String | Defaults to `VALID` | Enum: `VALID`, `CHECKED_IN`, `CANCELLED`; indexed. |
| `qrTokenHashes` | String array | Defaults to `[]` | Contains only SHA-256 hashes of recently issued random QR tokens; excluded from normal queries and API responses. Cleared on check-in/cancellation. |
| `checkedInAt`, `cancelledAt` | Date | Optional | Set when the corresponding ticket state transition commits. |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps | Maintained by Mongoose. |

## Relationships and indexes

- One user can own many bookings; each booking refers to one user and one event.
- An event can be referenced by many bookings. Event archival keeps its bookings readable.
- Mongoose `ref` supports population; these references are not MongoDB foreign keys and do not enforce cascading deletes.
- Explicit indexes: `User.email` unique; `Event.eventCode` unique plus `venue`, `category`, `eventDate`, `price`, and `isArchived`; `Booking.user`, `event`, `bookingDate`, and `status`; `Ticket.ticketId` and `Ticket.ticketCode` unique; `Ticket.booking + ticketNumber` unique; and ticket owner/event/status lookup indexes. MongoDB also maintains the built-in `_id` index.
- Index definitions are declared through schema fields and are initialized by Mongoose in test setup; deployments must ensure indexes are built.

## Money representation

All persisted event prices, booking snapshots, and booking totals are integer paise (`1 rupee = 100 paise`). The API validates safe integer bounds. The booking total is calculated as `priceSnapshot * tickets`; totals outside JavaScript's safe integer range are rejected. Display formatting belongs to the client and does not change stored amounts.

## Transaction requirements

Booking creation atomically decrements available seats and inserts a booking. Payment capture atomically confirms the payment/booking and inserts one ticket per purchased ticket. Cancellation atomically increments available seats, changes the booking status, and cancels all still-valid tickets; checked-in bookings cannot be cancelled. These operations use MongoDB sessions and transactions, so the MongoDB deployment must be a replica set or sharded cluster. The backend integration tests provision an isolated one-member in-memory replica set; they do not target the configured application database.
