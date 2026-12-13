# EventBook

EventBook is a full-stack event ticket booking application for discovering events, booking tickets, and managing event listings. Phases 1–9 are implemented, including the real API-connected React frontend.

## Objectives

- Provide a public event catalogue with search, filtering, sorting, and pagination.
- Let users register, authenticate, book tickets, view booking history, and cancel eligible bookings.
- Give database-authorized administrators tools to manage events and seat availability.
- Preserve booking history and seat counts with transactional MongoDB updates.
- Keep monetary values as integer paise throughout the API and database.

## Key features

- JWT authentication and database-backed user/admin authorization.
- MongoDB-backed event management and event search.
- Atomic ticket reservation and transactional cancellation with seat restoration.
- Razorpay Standard Checkout in TEST MODE with server-verified capture and reservation expiry.
- Responsive React pages for public discovery, accounts, bookings, and admin event management.
- Backend integration and isolated in-memory replica-set tests.

## Screenshots

Screenshots are not currently included in the repository. Add reviewed screenshots here when available:

| Screen | Screenshot |
| --- | --- |
| Home and event discovery | _Screenshot not yet added_ |
| Booking details and cancellation | _Screenshot not yet added_ |
| Admin event dashboard | _Screenshot not yet added_ |

## System architecture

```mermaid
flowchart LR
    Browser["React client<br/>React Router, Axios"] -->|JSON + Bearer JWT| API["Express API"]
    API --> Auth["Auth, event, booking routes"]
    Auth --> Validate["Authentication, admin guards, validators"]
    Validate --> Controllers["Controllers and services"]
    Controllers --> Mongoose["Mongoose models"]
    Mongoose --> MongoDB[("MongoDB")]
```

More detail is available in [docs/architecture.md](docs/architecture.md), [docs/database.md](docs/database.md), and [docs/api.md](docs/api.md).

## Technology stack

- **Frontend:** React, JavaScript, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, bcryptjs, JSON Web Tokens, JavaScript ES modules
- **Testing:** Vitest, Supertest, React Testing Library, jest-dom, jsdom, mongodb-memory-server
- **Database:** MongoDB with Mongoose schemas, validation, references, timestamps, and indexes

## Prerequisites

- Node.js 20.19 or newer
- npm 10 or newer
- MongoDB and `mongosh`; use a replica set or compatible cluster for booking transactions

## Installation

From the repository root, install all workspace dependencies:

```sh
npm install
```

Create local environment files from the examples, then set the server JWT secret and verify the MongoDB URI. These commands do not overwrite existing files:

```powershell
if (-not (Test-Path client\.env)) { Copy-Item client\.env.example client\.env }
if (-not (Test-Path server\.env)) { Copy-Item server\.env.example server\.env }
```

Never commit `.env` files or reuse a public sample JWT secret. For Atlas, replace the local URI with your own cluster URI and restrict database/network credentials. Full variable descriptions are in [Environment configuration](#environment-configuration).

## Development commands

Run both applications together:

```sh
npm run dev
```

Or run each application in a separate terminal:

```sh
npm run dev:client
npm run dev:server
```

The client runs on Vite's default development URL (`http://localhost:5173`). The API listens on port `5000` by default and waits for a successful MongoDB connection before listening.
To start only the API without the file watcher, use `npm run start:server`. After building the client, the Vite preview server can be run with `npm run preview --workspace client`.

### MongoDB setup

Booking creation and cancellation require a MongoDB replica set or sharded cluster. For a local Windows development replica set, create a dedicated data directory and start `mongod` in a terminal:

```powershell
New-Item -ItemType Directory -Force -Path "$env:LOCALAPPDATA\EventBook\mongo-data"
mongod --replSet rs0 --dbpath "$env:LOCALAPPDATA\EventBook\mongo-data" --bind_ip 127.0.0.1
```

In another terminal, initiate this new local replica set once:

```powershell
mongosh "mongodb://127.0.0.1:27017" --eval "rs.initiate()"
```

Do not run `rs.initiate()` again if this replica set is already initialized. Set the local API URI to `mongodb://127.0.0.1:27017/eventbook?replicaSet=rs0`. An Atlas deployment must use your own replica-set-capable cluster and credentials; never use production data for destructive testing.

Run all tests or a specific suite:

```sh
npm test
npm run test:client
npm run test:server
```

Backend integration tests use an isolated MongoDB 7.0.29 instance through `mongodb-memory-server`; they do not use the development URI. The test binary can be downloaded on the first run, or an installed compatible binary can be selected with `MONGOMS_SYSTEM_BINARY`.

Create a production client build with `npm run build:client`.

## Environment configuration

| Variable | File | Purpose and default |
| --- | --- | --- |
| `VITE_API_URL` | `client/.env` or Vercel client service | Optional API base URL, including `/api`; local development defaults to `http://localhost:5000/api`, while production defaults to same-origin `/api`. Leave unset for the Vercel multi-service routing below. |
| `PORT` | `server/.env` | Express listening port; defaults to `5000`. |
| `CLIENT_URL` | `server/.env` | Exact browser origin allowed by CORS; defaults to `http://localhost:5173`. Set the deployed frontend origin when the client and API use different origins. |
| `NODE_ENV` | `server/.env` | Runtime mode; defaults to `development`. Set to `production` for deployment. |
| `MONGODB_URI` | `server/.env` | Required MongoDB connection string and database name. Local replica-set example: `mongodb://127.0.0.1:27017/eventbook?replicaSet=rs0`. |
| `JWT_SECRET` | `server/.env` | Required signing secret with at least 32 UTF-8 bytes. Generate a unique value locally; do not use or publish a sample value. |
| `JWT_EXPIRES_IN` | `server/.env` | `jsonwebtoken` expiration duration, for example `1h`; defaults to `1h`. |
| `AUTH_LOGIN_RATE_LIMIT_MAX` | `server/.env` | Maximum login attempts per IP in the login window; defaults to `5`. |
| `AUTH_LOGIN_RATE_LIMIT_WINDOW_MS` | `server/.env` | Login fixed-window duration in milliseconds; defaults to `900000` (15 minutes). |
| `AUTH_REGISTRATION_RATE_LIMIT_MAX` | `server/.env` | Maximum registration attempts per IP in the registration window; defaults to `5`. |
| `AUTH_REGISTRATION_RATE_LIMIT_WINDOW_MS` | `server/.env` | Registration fixed-window duration in milliseconds; defaults to `3600000` (1 hour). |
| `PAYMENT_RESERVATION_EXPIRY_MS` | `server/.env` | Pending demo-payment reservation lifetime in milliseconds; defaults to `900000` (15 minutes). |
| `CLOUDINARY_CLOUD_NAME` | `server/.env` or Vercel server service | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | `server/.env` or Vercel server service | Cloudinary API key; server-side only. |
| `CLOUDINARY_API_SECRET` | `server/.env` or Vercel server service | Cloudinary API secret; never expose it to the client. |
| `EMAIL_ENABLED` | `server/.env` | Enables SMTP notification delivery; defaults to `false`. |
| `EMAIL_HOST` | `server/.env` | SMTP server hostname. |
| `EMAIL_PORT` | `server/.env` | SMTP port; defaults to `587`. |
| `EMAIL_SECURE` | `server/.env` | Uses implicit TLS when `true`; defaults to `false`. |
| `EMAIL_USER` | `server/.env` | SMTP account username. |
| `EMAIL_PASSWORD` | `server/.env` | SMTP account password; never expose this to the client. |
| `EMAIL_FROM` | `server/.env` | Sender name and address. |
| `EMAIL_RETRY_LIMIT` | `server/.env` | Maximum delivery attempts; defaults to `3`. |
| `ADMIN_NOTIFICATION_EMAILS` | `server/.env` | Optional comma-separated authorized administrator notification addresses. |
| `SUPPORT_EMAILS` | `server/.env` | Optional comma-separated support notification addresses. |
| `SUPPORT_HOURS` | `server/.env` | Optional public support-hours text displayed on the Contact page. |
| `BUSINESS_LOCATION` | `server/.env` | Optional genuine business-location text; omit it if unavailable. |
| `CONTACT_RATE_LIMIT_MAX` | `server/.env` | Maximum public contact submissions per IP in the contact window; defaults to `10`. |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | `server/.env` | Public contact rate-limit window; defaults to `900000`. |

The committed `.env.example` files contain no account credentials. Change local values as appropriate, keep real `.env` files private, and never paste connection strings or JWT secrets into documentation or issue reports. `VITE_API_URL` is bundled into the frontend at build time; leave it unset when the frontend and API share the Vercel deployment domain.

### Vercel multi-service deployment

The root [vercel.json](vercel.json) defines two services:

- `client` builds the Vite app from `client/` and receives all paths except `/api/*`.
- `server` runs the Express app from `server/` and receives `/api/*`. The original `/api` prefix is preserved, matching the Express route paths.

The frontend calls `/api` on the same origin in production. No service binding is configured: the browser calls the publicly routed API, and the backend currently has no server-to-server calls to another Vercel service. Do not set `VITE_API_URL` to a binding variable or `localhost` in the Vercel client build.

Configure these values in Vercel for the `server` service: `MONGODB_URI` (a replica-set-capable MongoDB deployment), `JWT_SECRET` (at least 32 bytes), `RAZORPAY_KEY_ID` (must start with `rzp_test_`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and all three `CLOUDINARY_*` variables. Keep payment mode at `test`; this application currently rejects live Razorpay keys. If deploying the client and API on different origins instead, configure the client build's `VITE_API_URL` and allow that exact origin in server `CLIENT_URL`. Never configure Cloudinary credentials as client or `VITE_*` variables.

EventBook event-image uploads are stored in Cloudinary; the backend stores each secure URL and public ID, and no persistent server filesystem is used for new uploads. See [Cloudinary image storage](docs/cloudinary-image-storage.md) for account setup and migration from R2. Reservation expiry, email queue processing, and booking reminders still depend on in-process `setInterval` timers; serverless function instances do not guarantee continuously running timers. Move these tasks to Vercel Cron Jobs, a daemon, or another durable worker before relying on scheduled processing in production.

## Phase 18 admin dashboard and user management

The `/admin` dashboard shows database-aggregated active-event, confirmed/pending booking, customer, and captured-revenue totals plus the newest valid bookings. Revenue is calculated from `SUCCESS` payment records in paise and excludes refunded, unsuccessful, and cancelled-booking amounts.

Administrators can open:

- `/admin/bookings` for paginated booking records.
- `/admin/users` for customer search, date filters, pagination, and a details drawer.
- `/admin/contact-messages` for support-message operations.

The new `/api/admin/*` endpoints require a JWT for an account whose database role is `admin`. The customer list and details responses expose profile and booking fields only; passwords, password hashes, tokens, and payment secrets are never returned.

## Email notifications

Email delivery uses Nodemailer and remains disabled by default. Set `EMAIL_ENABLED=true` only after configuring an approved SMTP account in `server/.env`. SMTP credentials are server-only and are never returned to React or included in `VITE_*` variables.

The server stores notification jobs in MongoDB with unique idempotency keys. It retries temporary SMTP failures up to `EMAIL_RETRY_LIMIT`, marks permanent or exhausted delivery as `FAILED`, and marks an email `SENT` only after SMTP accepts the recipient. Booking confirmation and admin notification emails are queued after server-side payment confirmation; repeated verification and webhook events cannot create duplicate logs or delivery.

For Gmail delivery from `devchaniyara05@gmail.com`, keep `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_SECURE=false`, `EMAIL_USER=devchaniyara05@gmail.com`, and set `EMAIL_PASSWORD` to that account's Gmail app password (not the normal sign-in password). Set `EMAIL_ENABLED=true` in `server/.env` after configuring the account.

Cancellation notifications are queued only after the transaction successfully changes a booking to `cancelled`. Reminders use database-backed confirmed-booking state and persistent `reminder24SentAt` / `reminder2SentAt` timestamps, so cancellation and server restarts prevent duplicate delivery. Event date display uses the event's IANA `timezone` field, which defaults to `UTC`.

## Phase 17 booking and event limits

Each authenticated user can hold at most 10 active tickets for each individual event. Confirmed bookings and valid pending Razorpay reservations count toward the limit; cancelled, failed, and expired reservations do not. Checkout returns `400` with `You can book a maximum of 10 tickets per event.` when the remaining allowance is exceeded.

The event listing API accepts `section=upcoming` or `section=past`. The public event page shows upcoming events first by ascending date and past events below by descending date. Archived events remain excluded.

Administrators can upload JPEG, PNG, WebP, or AVIF event images up to 4 MB. The backend validates the MIME type and file signature, uploads through Cloudinary's server-side SDK into the `eventbook/events/` folder, and stores the secure URL and public ID in the Event document. The 4 MB limit leaves room for multipart framing under Vercel's request-size limit. Replacements delete the old Cloudinary image only after the new URL and public ID have been persisted and only when no other event references it. Bundled `/images/homepage/*` files remain as intentional fallback artwork.

Registration and safe user responses normalize names to title-style capitalization with consistent internal spacing. The authenticated header shows a profile icon and a red sign-out icon.

## Demo accounts

Use these sample accounts only in a demo or local database where the accounts have been provisioned:

| Role | Email | Password |
| --- | --- | --- |
| User | `user@gmail.com` | `user@123` |
| Admin | `admin@gmail.com` | `admin@123` |

Public registration always creates a normal user. An administrator account must be provisioned in the database by an authorized administrator or database operator; do not add admin selection to public registration.

For a disposable local/demo database, set `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD` in `server/.env`, enable `ALLOW_DEMO_SEED=true`, and set `DEMO_DATABASE_CONFIRMED=true`, then run:

```sh
npm run seed:demo-admin
```

The provisioning script only permits local test/dev/demo databases or an explicitly confirmed demo database. It updates an existing account's password and role or creates the account. Use it only for disposable local/demo data.

To replace all existing event codes with newly generated unique codes in a local/demo database, run:

```sh
npm run migrate:event-codes
```

The migration is guarded by `ALLOW_DEMO_SEED=true` and `DEMO_DATABASE_CONFIRMED=true` for local databases. Existing bookings and event IDs remain unchanged.

## Project structure

```text
eventbook/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/       # Shared navigation, cards, routes, and UI
│   │   ├── context/          # Backend-verified authentication state
│   │   ├── layouts/          # MainLayout.jsx
│   │   ├── pages/            # Public, account, booking, and admin screens
│   │   ├── routes/           # AppRoutes.jsx
│   │   ├── services/         # Axios client and API endpoint adapters
│   │   ├── hooks/
│   │   ├── test/             # Shared test setup
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── App.test.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── index.html
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── env.js
│   │   ├── controllers/     # auth.controller.js, event.controller.js, booking.controller.js
│   │   ├── services/        # auth.service.js, event.service.js, booking.service.js
│   │   ├── models/           # user.model.js, event.model.js, booking.model.js
│   │   ├── routes/          # auth.routes.js, event.routes.js, booking.routes.js
│   │   ├── middleware/      # authenticate.js, require-admin.js
│   │   ├── validators/      # auth.validator.js, event.validator.js, booking.validator.js
│   │   ├── utils/            # auth-token.js, password.js, schema-validators.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── unit/
│   │   ├── helpers/         # mongo-server.js
│   │   ├── integration/     # auth.test.js, events.test.js, bookings.test.js, health.test.js, database.test.js, models.test.js
│   │   └── global-setup.js
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── api.md, architecture.md, database.md
│   ├── phase-*-completion-report.md
│   ├── final-test-report.md
│   └── postman/
│       └── eventbook.postman_collection.json
│
├── .gitignore
├── package.json
└── README.md
```

`client/src` contains the application shell and feature-oriented frontend folders. `server/src/app.js` configures Express middleware and routes; `server/src/server.js` connects to MongoDB before starting the HTTP server. Database connection configuration and Mongoose models are kept separate from the Express app. Backend tests use an isolated temporary MongoDB instance.

## Database design

The `User`, `Event`, and `Booking` schemas live in `server/src/models`. They use Mongoose timestamps and schema validation. User email and event code have unique indexes; event date, category, venue, archive status, and booking user, event, status, and date have lookup indexes. Event `createdBy` and booking `user`/`event` fields reference their respective Mongoose models. Events include `isArchived` (default `false`) and optional `archivedAt`. MongoDB connection settings are read from `MONGODB_URI`; startup fails explicitly if the URI is absent or MongoDB cannot be reached.

## Authentication

- `POST /api/auth/register` creates a regular user and stores a bcryptjs password hash (12 salt rounds); it also returns the signed JWT and safe user profile so the new account is signed in immediately. Client-supplied roles are ignored.
- `POST /api/auth/login` verifies the password and returns a signed JWT and safe user profile. Tokens use `JWT_SECRET` and `JWT_EXPIRES_IN`.
- `GET /api/auth/me` requires a Bearer token and returns the current database-verified user.

The password field is excluded from normal Mongoose queries. Passwords are checked against the stored hash during login, and API responses never include the hash.

## Event management API

| Method and route | Access | Behavior |
| --- | --- | --- |
| `POST /api/events` | Admin | Creates an event; initializes `availableSeats` from `totalSeats` and sets `createdBy` from the authenticated user. |
| `GET /api/events` | Public | Lists non-archived events, ordered by date, with `page` and `limit` pagination (defaults: 1 and 20; maximum limit: 100). |
| `GET /api/events/:id` | Public | Returns a non-archived event by MongoDB ID. |
| `PUT /api/events/:id` | Admin | Updates descriptive details, venue, category, date, and price. Event code and seat counts are immutable through this endpoint. |
| `DELETE /api/events/:id` | Admin | Archives the event; it does not permanently delete event or booking records. Repeated archival is safe. |
| `POST /api/events/:id/add-seats` | Admin | Atomically increases total and available seats by a positive integer quantity. |

Creation and updates require future event dates and integer prices in paise. Seat counts must be safe positive integers. Archived events are excluded from public listing/details and cannot be updated or have seats added. Archival is the consistent deletion policy for all events, preserving any booking history.

### Provisioning an admin

There is no public admin-registration endpoint. Register the account normally, then have an authorized database operator promote that account using Atlas Data Explorer or a trusted `mongosh` session connected to the application database:

```javascript
db.users.updateOne(
  { email: "admin@example.com" },
  { $set: { role: "admin" } }
)
```

Confirm the operation matched the intended account. Use a restricted operator credential, never expose database credentials to clients, and do not promote accounts through public request data. Admin authorization checks the user's current database role on each request.

All monetary fields (`Event.price`, `Booking.totalPrice`, and `Booking.priceSnapshot`) are stored as integer **paise**. For example, ₹2,500.00 is stored as `250000`. This keeps the representation consistent and avoids fractional monetary values.

Event management, search/filtering, authenticated ticket booking, and backend booking management are implemented in Phases 4–7. Refunds, payment processing, and booking history interfaces remain out of scope.

## Event search and filtering

`GET /api/events` remains the public event listing endpoint. It supports:

- `search` for case-insensitive partial matches against event names
- `venue` for case-insensitive partial venue matches
- `category` for case-insensitive category matches
- `startDate` and `endDate` for an inclusive date range
- `minPrice` and `maxPrice` for integer paise boundaries
- `sortBy=date|price|name` and `order=asc|desc`
- `page` and `limit` pagination

Filters use MongoDB queries and are combined with AND logic. Date-only boundaries use UTC start/end-of-day; archived events are always excluded. The existing event date, category, venue, and price indexes support individual lookup fields. Case-insensitive regular-expression name/venue matching is not made into a claimed full-text index optimization.

## Ticket booking API

## Razorpay Test Mode payment checkout

`POST /api/payments/checkout` atomically reserves seats and creates a `pending` booking plus a `PENDING` Payment record, then creates a Razorpay INR order using the server-side SDK. The amount is calculated from the Event database price and must be at least 100 paise. No client-supplied price or fake payment form is accepted.

The frontend loads Razorpay Checkout only when the user pays. Checkout callbacks are verified by the backend using the HMAC-SHA256 signature and a server-side Razorpay payment status fetch; only captured payments confirm bookings. Authorizations remain pending, failures restore seats, and expired reservations cannot become confirmed. Late captured payments are reconciled and refunded through the provider when possible.

For Razorpay Test Mode UPI, use `success@razorpay` for a successful test payment or `failure@razorpay` for a failed test payment. Razorpay does not accept random or real UPI IDs as test handles. Test cards and netbanking choices are provided by the Razorpay Checkout test interface.

Razorpay Test Mode QR codes are for Razorpay's test-payment interface and are not payable by a normal real-world UPI app. Scanning such a QR with a real UPI app can show an invalid or unusable QR error. Use the test VPA, test cards, or Razorpay test netbanking flow instead.

Configure `server/.env` from `server/.env.example` with isolated Razorpay Test Mode credentials. Never place the secret or webhook secret in React or `VITE_*` variables. The default reservation lifetime is `PAYMENT_RESERVATION_EXPIRY_MS=900000`.

Payment endpoints require JWT authentication and owner-only access:

| Endpoint | Purpose |
| --- | --- |
| `POST /api/payments/checkout` | Atomically reserve seats and create pending booking/payment records. |
| `POST /api/payments/verify` | Verify a Razorpay payment by order/payment/signature without trusting the browser callback. |
| `POST /api/payments/:id/verify` | Verify an existing owned payment for backward-compatible clients. |
| `POST /api/payments/webhook` | Receive and verify Razorpay signed payment and order webhooks. |
| `GET /api/payments/:id` | Retrieve an owner-only payment and linked booking. |
| `GET /api/payments/my` | Paginate the authenticated user's Razorpay payments. |

`POST /api/bookings` requires an authenticated user and accepts:

```json
{
  "eventId": "EVENT_OBJECT_ID",
  "tickets": 2
}
```

The authenticated database user is always used as the booking owner; client-supplied user IDs and prices are ignored. Ticket quantity must be a positive safe integer. The API rejects invalid or missing fields, nonexistent, archived, or started events, insufficient seats, and totals outside the safe integer range.

Successful requests return `201` with `{ success: true, booking }`:

```json
{
  "success": true,
  "booking": {
    "bookingId": "BOOKING_OBJECT_ID",
    "eventId": "EVENT_OBJECT_ID",
    "eventName": "City Lights Live",
    "tickets": 2,
    "pricePerTicket": 50000,
    "totalPrice": 100000,
    "bookingDate": "2026-12-11T10:00:00.000Z",
    "status": "confirmed"
  }
}
```

The `booking` object contains `bookingId`, `eventId`, `eventName`, `tickets`, `pricePerTicket`, `totalPrice`, `bookingDate`, and `status`. Prices use integer paise. `pricePerTicket` and `priceSnapshot` are taken from the event's current database price; `totalPrice` is that price multiplied by the ticket quantity. New bookings have status `confirmed`.

Validation errors return `400`; unauthenticated requests return `401`; missing events return `404`; archived/started events, insufficient seats, and unsafe totals return `409`. Unexpected transaction or database errors return `500` with `{ success: false, message }` and do not expose internal database details.

The seat decrement and booking insert are one MongoDB transaction. An atomic conditional update decrements seats only when enough are available and the event is active and upcoming. If booking creation fails, the transaction aborts and the seat decrement is rolled back. Transaction retries use MongoDB's `withTransaction` behavior; there is no non-transactional fallback.

Transactions require MongoDB replica-set or sharded-cluster support. Configure deployments accordingly. Backend integration tests use an isolated one-member in-memory replica set and do not connect to the configured application database.

## Booking management API

All booking management endpoints require a Bearer token. Ownership is derived from the authenticated database user; query parameters and request bodies cannot select another user.

| Method and route | Behavior |
| --- | --- |
| `GET /api/bookings/my?page=1&limit=20` | Returns only the authenticated user's bookings, newest first, with pagination. Archived event details are included. |
| `GET /api/bookings/:id` | Returns a booking only to its owner. Another user's booking is indistinguishable from a missing booking (`404`). |
| `PATCH /api/bookings/:id/cancel` | Cancels an owned confirmed booking if its event has not started, restoring seats transactionally. Client-supplied status is ignored. |

Booking list and detail responses include `bookingId`, `eventId`, `eventName`, `eventDate`, `venue`, `tickets`, `pricePerTicket`, `totalPrice`, `bookingDate`, and `status`. Price fields continue to use the original integer-paise snapshot, even if the event price later changes.

Cancellation returns `200` with the updated booking and `status: "cancelled"`. Invalid IDs or pagination return `400`; unauthenticated requests return `401`; missing or non-owned bookings return `404`; already-cancelled bookings, started events, capacity conflicts, and seat-restoration conflicts return `409`. Unexpected transaction/database errors return a sanitized `500`.

Seat restoration and the confirmed-to-cancelled status transition run in one MongoDB transaction. An atomic seat-capacity condition prevents `availableSeats` from exceeding `totalSeats`; an atomic confirmed-status condition plus transaction conflict retry prevents concurrent cancellations from restoring seats twice. Cancelled booking records and their price/date history remain stored.

## Health endpoint

The API health check is available at `GET http://localhost:5000/api/health` and returns:

```json
{
  "success": true,
  "message": "EventBook API is running"
}
```

Phase 7 added authenticated booking listing, owner-only detail access, and transactional cancellation. Refunds, payment processing, and admin booking management are not implemented.

## Frontend application

The React client provides the home page, searchable/filterable event catalogue, event details and booking creation, registration and login, booking history/details/cancellation, and the admin event dashboard. Routes are registered in `client/src/routes/AppRoutes.jsx`; `ProtectedRoute` and `AdminRoute` use the backend-verified profile for navigation and display only. All authorization is enforced by the backend on every protected API request.

The frontend uses `client/src/services/api.js` and the auth, event, and booking endpoint adapters to call the real API. Set `VITE_API_URL` in `client/.env` to the API base URL when needed; `client/.env.example` uses `http://localhost:5000/api`, and production defaults to same-origin `/api`. The API's configured `CLIENT_URL` must allow the client origin when the client and API use different origins.

After login, the JWT is held in `sessionStorage` for the current browser tab and is sent as a Bearer token. The frontend verifies any existing token with `GET /api/auth/me` before restoring the user profile. This is not an HttpOnly-cookie design: browser script execution can access session storage, so production deployments should pair it with a strong Content Security Policy and consider a backend-managed secure cookie architecture.

Event filters use the backend query names and convert rupee input to integer paise. Event and booking pages display server responses and report API failures rather than substituting demo data. Event management lists only active events because the current event API does not expose archived events; the dashboard labels the archived count as unavailable rather than deriving a misleading value.

Client tests mock the API service boundary for deterministic interaction checks. Backend integration tests use an isolated in-memory MongoDB replica set. The Phase 9 browser smoke flow was also verified against a separate in-memory replica set; no configured Atlas database was used.

## Phase 19 contact support remarks

Administrators can update a support message status and optionally add a reply from the contact-message detail view. The existing `PATCH /api/contact/admin/:id/status` endpoint accepts `status`, an optional `remark`, and an optional `idempotencyKey`.

- Remarks are appended to a permanent `remarks` history with the authenticated admin identity and server timestamp.
- Status changes are appended to a permanent `statusHistory` array.
- Empty remarks do not create history entries.
- A status-only, remark-only, or combined update queues a customer email to the contact email stored in the message.
- No email or history entry is created when the status and remark data are unchanged.
- Email queue failures do not revert persisted support updates; notifications use the existing MongoDB email queue and retry mechanism.

## Important business rules

- Public registration always creates a regular user; administrators are provisioned by an authorized database operator.
- Event codes are generated automatically and are unique per event; administrators cannot change event codes during creation or editing.
- Only non-archived future events with enough available seats can be booked.
- Event and booking money fields are non-negative safe integers in paise.
- A booking snapshots the ticket price at booking time; later event-price edits do not rewrite booking history.
- Booking ownership comes from the authenticated database user, not request data.
- Booking creation and cancellation require a MongoDB replica set or sharded cluster and commit seat and booking updates transactionally.
- Archiving an event preserves it and its bookings; the current event API does not provide an archived-event listing.

## Security considerations

- Passwords are bcrypt-hashed with 12 salt rounds and omitted from normal user queries and API responses.
- JWTs use HS256, require a 32-byte-or-longer secret, and are checked against the current database user on protected requests.
- Admin routes check the user's current database role. Frontend route guards are navigation UX, not a security boundary.
- Event and booking request values are validated; MongoDB query filters do not accept arbitrary client-supplied ownership.
- CORS allows origins from the exact configured `CLIENT_URL`; this is not a substitute for authentication or authorization.
- Login and registration requests are limited per client IP using fixed windows configured by `AUTH_LOGIN_RATE_LIMIT_*` and `AUTH_REGISTRATION_RATE_LIMIT_*`.
- API responses include baseline browser security headers, and production unexpected-error responses do not expose stack traces or internal details.
- Startup validates required MongoDB, JWT, port, and CORS configuration.
- Login failures use the same invalid-email-or-password response for unknown users and incorrect passwords.
- Frontend JWT storage uses `sessionStorage`, which is accessible to same-origin JavaScript. Production deployments should apply strong XSS defenses and consider a secure, HttpOnly cookie architecture.
- See [docs/final-project-report.md](docs/final-project-report.md) for the security review and known limitations.

## Known limitations

- Live Razorpay credentials are not supplied in the repository; payment verification requires a local test-mode credential configuration and provider connectivity.
- SMS notification delivery and QR ticket generation are not implemented.
- Refund reconciliation is provider-status dependent and remains available for manual or scheduled retry when provider access is configured.
- The admin dashboard cannot show archived-event totals because no such API endpoint exists.
- Event name and venue search use escaped case-insensitive partial regular expressions; performance may require a dedicated search strategy at larger scale.
- Authentication rate limiting is process-local and does not coordinate across multiple API replicas.
- JWT data remains in JavaScript-readable `sessionStorage`; an HttpOnly-cookie session requires a separate CSRF-aware design.
- Browser journeys were smoke-tested against an isolated database, but a persistent browser-automation suite is not included.

## Future improvements

These are not implemented features: add shared/distributed rate limiting and monitoring; evaluate secure cookie-based sessions and a suitable CSRF strategy; add admin archive reporting; assess indexed search options against production-scale data; add notification and QR-ticket delivery; and add a maintained browser E2E suite.

## Author and contributors

The repository does not declare an individual author. See the repository owner and contributor history on [GitHub](https://github.com/dev161005/kata-event-ticket-booking-system).
