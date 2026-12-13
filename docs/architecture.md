# EventBook architecture

## Component boundaries

```mermaid
flowchart LR
    User["Browser/user"] --> React["React app<br/>Vite, Router, page/layout/components"]
    React --> ClientServices["Client API services<br/>Axios"]
    ClientServices -->|HTTP JSON + Bearer JWT| Express["Express app"]
    Express --> Routes["Auth / event / booking / payment / ticket routes"]
    Routes --> Middleware["Authentication / admin authorization"]
    Middleware --> Validators["Input validators"]
    Validators --> Controllers["Controllers"]
    Controllers --> Services["Application services"]
    Services --> Models["Mongoose models"]
    Models --> Mongo[("MongoDB")]
    Browser -->|Admin HTTPS image URL in event JSON| Express
```

The React client is JavaScript and uses route-level pages, shared components/layouts, auth context, and API services under `client/src`. `VITE_API_BASE_URL` configures the Axios base URL, including the `/api` prefix. The Express application mounts `/api/auth`, `/api/events`, `/api/bookings`, `/api/payments`, `/api/tickets`, and `/api/admin`, then applies not-found and centralized error handlers. Controllers validate requests and delegate business operations to services. Mongoose owns persistence and schema-level validation/indexes.

## Event image storage

Administrators provide an HTTPS image URL in the event JSON when creating or
editing an event. The API validates the URL and stores it in `imageUrl`;
MongoDB also stores optional `imageAlt` and `imageSource` attribution. The
backend does not fetch, upload, copy, or delete image files.

The `client/public/images/homepage/*` files are bundled fallback artwork, not
uploaded user content. Existing external image URLs are left unchanged and
remain usable; the browser falls back to category artwork when an image is
missing or fails to load. Legacy stored provider IDs, if present in MongoDB,
are not used by the application and are not modified by a migration.

## Authentication and authorization

```mermaid
sequenceDiagram
    participant Browser
    participant API as Express API
    participant DB as MongoDB
    Browser->>API: POST /auth/login (email, password)
    API->>DB: Find normalized email and password hash
    DB-->>API: User record
    API->>API: bcrypt compare; sign HS256 JWT (subject=user ID)
    API-->>Browser: Token + safe user object
    Browser->>API: Protected request + Bearer token
    API->>API: Verify HS256 signature, expiry, subject
    API->>DB: Load current user
    DB-->>API: Current user/role
    API->>API: Admin guard checks current database role when required
    API-->>Browser: Authorized response or 401/403
```

Registration always creates role `user`. There is no public admin-registration operation; trusted operators provision administrators outside the public API. The client stores its JWT in `sessionStorage` and includes it as a Bearer token. Client route guards are UX only; API middleware is the security boundary.

## Event management

Public event reads apply `isArchived != true`. The list service validates and constructs allowlisted filters, escapes user text before regex matching, applies deterministic sorting and pagination, and returns a matching count. Admin routes require authentication and a current database role of `admin`. Event archival sets archive metadata rather than deleting the record; booking references and booking snapshots remain intact. Adding seats atomically increments both total and available seats subject to integer limits.

## Booking creation transaction

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Mongo as MongoDB replica set
    Client->>API: POST /bookings {eventId, tickets} + JWT
    API->>API: Derive user ID from authenticated request
    API->>Mongo: Start transaction
    API->>Mongo: Conditional event update (future, active, enough seats); decrement seats
    API->>API: Calculate total from current event price and check safe integer
    API->>Mongo: Insert confirmed booking with priceSnapshot
    API->>Mongo: Commit transaction
    API-->>Client: 201 booking summary
```

If any transaction step fails, the transaction aborts and does not leave a seat decrement or a partial booking. A conditional database update prevents concurrent requests from reserving more seats than available. Booking `user` is server-derived, `priceSnapshot` records the event price at booking time, and `totalPrice` is the snapshot multiplied by ticket count.

## Cancellation transaction and seat restoration

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Mongo as MongoDB replica set
    Client->>API: PATCH /bookings/:id/cancel + JWT
    API->>API: Validate booking ID; scope lookup to owner
    API->>Mongo: Start transaction; read booking and event
    API->>API: Require confirmed booking and event not started
    API->>Mongo: Conditional seat increment without exceeding totalSeats
    API->>Mongo: Change booking status to cancelled
    API->>Mongo: Commit transaction
    API-->>Client: 200 cancelled booking summary
```

The seat increment and booking status transition share one transaction. A repeated or concurrent cancellation cannot restore seats a second time. Historical booking data is retained.

## Individual digital ticket issuance and check-in

```mermaid
sequenceDiagram
    participant Customer
    participant API as Express API
    participant Razorpay
    participant Mongo as MongoDB replica set
    participant Admin
    Customer->>API: Verify checkout with Razorpay identifiers/signature
    API->>Razorpay: Fetch payment and verify captured status
    API->>Mongo: Transaction: set payment SUCCESS, booking confirmed, insert N individual tickets
    Mongo-->>API: Commit payment, booking, and ticket records
    API->>API: Queue idempotent confirmation link
    Customer->>API: GET owned booking tickets (JWT)
    API->>Mongo: Confirm owner/payment; issue fresh QR tokens and persist hashes only
    API-->>Customer: N ticket cards with individual QR images
    Admin->>API: POST ticket ID + QR token (admin JWT)
    API->>Mongo: Check payment/booking and atomically change VALID to CHECKED_IN
    API-->>Admin: Ticket status and event/customer display fields
```

The `Ticket` model stores separate random UUIDs, ticket codes, booking/event/
user references, and a sequence number. Unique indexes enforce ticket IDs,
codes, and per-booking sequence numbers. Each QR contains only a ticket UUID
and random 256-bit token in a URL fragment; MongoDB stores hashes (never raw
tokens). Hashes for the most recent ten issued QR/PDF copies are retained so
the on-screen QR remains valid after a PDF is downloaded. Successful check-in
or booking cancellation invalidates them. Customer ticket/PDF endpoints scope
queries to the authenticated owner; confirmation-email links lead to the
login-protected customer route. Admin check-in uses an atomic status update,
and concurrent scans cannot check in the same ticket twice.

## Database and transaction requirements

The `User`, `Event`, and `Booking` schemas use MongoDB ObjectId references. Mongoose references support population but do not provide relational foreign-key enforcement. Event/booking writes requiring consistency use MongoDB sessions and transactions; the deployment must use a replica set or sharded cluster. A standalone `mongod` can serve basic reads/writes but cannot provide the booking transaction behavior.

See [database.md](database.md) for field definitions and indexes.

## Security boundaries and limitations

- Password hashes are handled by bcryptjs; user API objects omit password values.
- JWTs are HS256 and require a secret of at least 32 UTF-8 bytes. The secret and expiry are server environment configuration.
- Protected requests verify token claims and reload the user; admin authorization uses the database role.
- Booking owner IDs are never trusted from request bodies.
- Input is validated before service/database operations. Event search text is escaped before it becomes a regular expression.
- CORS allows configured `CLIENT_URL` origins plus the EventBook production
  frontend and local Vite origin; it does not authorize users.
- Authentication rate limiting is implemented with process-local fixed windows and should use a shared store across replicas.
- Ticket check-in has a process-local fixed-window rate limit; use a shared store for consistent enforcement across serverless instances.
- The client uses JavaScript-readable `sessionStorage`; an XSS issue can expose a token.
- The health endpoint confirms the HTTP API responds but does not check database availability.
