# EventBook architecture

## Component boundaries

```mermaid
flowchart LR
    User["Browser/user"] --> React["React app<br/>Vite, Router, page/layout/components"]
    React --> ClientServices["Client API services<br/>Axios"]
    ClientServices -->|HTTP JSON + Bearer JWT| Express["Express app"]
    Express --> Routes["Auth / event / booking routes"]
    Routes --> Middleware["Authentication / admin authorization"]
    Middleware --> Validators["Input validators"]
    Validators --> Controllers["Controllers"]
    Controllers --> Services["Application services"]
    Services --> Models["Mongoose models"]
    Models --> Mongo[("MongoDB")]
    Browser -->|Admin multipart upload| Express
    Express -->|Validated image buffer| Cloudinary["Cloudinary<br/>eventbook/events/*"]
    Cloudinary -->|Secure URL + public ID| Browser
```

The React client is JavaScript and uses route-level pages, shared components/layouts, auth context, and API services under `client/src`. `VITE_API_BASE_URL` configures the Axios base URL, including the `/api` prefix. The Express application mounts `/api/auth`, `/api/events`, and `/api/bookings`, then applies not-found and centralized error handlers. Controllers validate requests and delegate business operations to services. Mongoose owns persistence and schema-level validation/indexes.

## Event image storage

Event image uploads are admin-authenticated and sent as multipart data to
`POST /api/events/upload-image`. Multer holds at most one 4 MB image in memory
(leaving room for multipart framing under Vercel's request-size limit);
the server verifies the declared MIME type and file signature, then uploads
the image buffer using Cloudinary's server-side SDK with a unique
`eventbook/events/` public ID. The server returns the secure URL and public ID;
MongoDB stores those fields with image attribution metadata. Cloudinary
credentials remain server-side. Replacements update MongoDB before attempting
to remove the old Cloudinary image, and an image is retained if another event
still references it. Admins can remove unassociated uploads; referenced
images cannot be deleted through that endpoint.

The `client/public/images/homepage/*` files are bundled fallback artwork, not
uploaded user content. Existing R2 URLs and available legacy
`/uploads/events/*` files can be migrated with the idempotent
`migrate:event-images` script. The migration verifies Cloudinary delivery and
never deletes R2 originals; it requires Cloudinary and MongoDB credentials.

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

## Database and transaction requirements

The `User`, `Event`, and `Booking` schemas use MongoDB ObjectId references. Mongoose references support population but do not provide relational foreign-key enforcement. Event/booking writes requiring consistency use MongoDB sessions and transactions; the deployment must use a replica set or sharded cluster. A standalone `mongod` can serve basic reads/writes but cannot provide the booking transaction behavior.

See [database.md](database.md) for field definitions and indexes.

## Security boundaries and limitations

- Password hashes are handled by bcryptjs; user API objects omit password values.
- JWTs are HS256 and require a secret of at least 32 UTF-8 bytes. The secret and expiry are server environment configuration.
- Protected requests verify token claims and reload the user; admin authorization uses the database role.
- Booking owner IDs are never trusted from request bodies.
- Input is validated before service/database operations. Event search text is escaped before it becomes a regular expression.
- CORS allows the configured `CLIENT_URL`; it does not authorize users.
- Authentication rate limiting is implemented with process-local fixed windows and should use a shared store across replicas.
- The client uses JavaScript-readable `sessionStorage`; an XSS issue can expose a token.
- The health endpoint confirms the HTTP API responds but does not check database availability.
