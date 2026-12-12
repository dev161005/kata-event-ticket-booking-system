# EventBook final project report

**Report date:** 2026-12-11
**Project status:** Phases 1–9 implemented; Phase 10 documentation and verification completed.

## 1. Project overview

EventBook is a full-stack event ticket booking application. Public users can discover events and create accounts; authenticated users can reserve tickets, review booking history, and cancel eligible bookings; administrators can manage event listings and seat capacity.

## 2. Problem statement

Event listings and ticket inventory need a consistent, accessible application where users can search upcoming events and make bookings without allowing concurrent requests to oversell seats. The system also needs role-protected event administration and retained booking history.

## 3. Objectives

- Deliver event discovery with search, filters, sorting, and pagination.
- Provide account registration, login, and database-backed authorization.
- Reserve and cancel bookings while preserving seat-count consistency.
- Store monetary amounts as integer paise and retain the price charged at booking time.
- Provide responsive public, account, booking, and admin frontend workflows.

## 4. Technology stack

- **Frontend:** React, JavaScript ES modules, Vite, Tailwind CSS, React Router, Axios, Lucide React.
- **Backend:** Node.js, Express.js, JavaScript ES modules, Mongoose, bcryptjs, JSON Web Tokens.
- **Database:** MongoDB.
- **Testing:** Vitest, Supertest, React Testing Library, jest-dom, jsdom, and mongodb-memory-server.

## 5. Features implemented

- Public event list/details, event-name and venue search, category/date/price filters, sorting, and pagination.
- Admin-protected event create/update/archive/add-seats API and frontend.
- Public registration (regular users only), login, current-user lookup, JWT authentication, and current database role checks.
- Authenticated booking creation, paginated owner-only booking history, owner-only booking details, and eligible cancellation.
- Responsive frontend pages for discovery, account flows, bookings, and admin event management.
- Event/booking prices and snapshots are integer paise.
- API and database documentation, environment guidance, and an importable Postman collection.

Razorpay Test Mode checkout, server verification, webhooks, expiry, payment history, and refund reconciliation are implemented. Live provider execution requires supplied Test Mode credentials. Email/SMS delivery, QR tickets, and admin booking management are not implemented.

## 6. System architecture

The React/Vite client calls the Express API using Axios and Bearer JWTs. Express routes apply authentication/admin middleware and input validators before controllers invoke application services. Mongoose models handle persistence and schema validation. Event and booking workflows use MongoDB operations, including transactions for booking consistency.

See [architecture.md](architecture.md) for request, authentication, booking, and cancellation diagrams.

## 7. Database design

The database contains:

- **User:** normalized unique email, bcrypt password hash, and `user`/`admin` role.
- **Event:** unique event code, event details, integer-paise price, total/available seat counts, creator reference, and archive fields.
- **Booking:** user/event references, ticket quantity, integer-paise total, per-ticket `priceSnapshot`, booking date, and confirmed/cancelled status.

Mongoose timestamps are enabled. Event archival preserves records and booking references. See [database.md](database.md) for field definitions, validation, indexes, and transaction requirements.

## 8. API overview

The API is rooted at `/api`:

- Authentication: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`.
- Events: public `GET /events`, `GET /events/:id`; admin `POST /events`, `PUT /events/:id`, `DELETE /events/:id` (archive), and `POST /events/:id/add-seats`.
- Bookings: authenticated `POST /bookings`, `GET /bookings/my`, `GET /bookings/:id`, and `PATCH /bookings/:id/cancel`.
- Health: `GET /health` reports that Express responds; it does not verify database readiness.

Exact request and response shapes, access requirements, query parameters, and common status codes are documented in [api.md](api.md).

## 9. Authentication and authorization

Passwords are hashed with bcryptjs using 12 salt rounds. JWTs use HS256, require a server-side secret of at least 32 UTF-8 bytes, and default to a one-hour expiry. Protected requests verify the token and load the current user from MongoDB; admin authorization checks that user's current database role. Public registration always assigns `user`. Booking ownership is derived from the authenticated user. Frontend route guards are not security controls.

## 10. Booking workflow

The authenticated client submits an event ID and a positive ticket count. The backend starts a MongoDB transaction and conditionally decrements seats only when the event is active/upcoming and enough seats remain. It calculates the total from the database event price, checks safe-integer bounds, and inserts a confirmed booking with the original per-ticket price snapshot. The transaction commits both changes together.

## 11. Cancellation workflow

The backend scopes the booking lookup to the authenticated owner, requires a confirmed booking and an event that has not started, then restores seats without exceeding event capacity and marks the booking cancelled in the same transaction. The booking and its historical price, ticket count, and booking date remain stored. A replica set or sharded cluster is required for these transaction workflows.

## 12. Testing methodology and actual results

Automated tests use Vitest. Backend integration tests use an isolated MongoDB 7.0.29 one-member in-memory replica set and do not use the configured application database. Frontend tests use React Testing Library and mock API boundaries where appropriate.

Fresh Phase 10 verification on 2026-12-11:

| Check | Result |
| --- | --- |
| Backend suite (`npm run test:server`) | **208 passed, 7 test files** |
| Frontend suite (`npm run test:client`) | **52 passed, 8 test files** |
| Production client build (`npm run build:client`) | **Passed** |
| Health endpoint | **200** in the backend health integration test |
| Authentication, event/search, booking, cancellation and seat restoration | **Covered and passed** in backend integration tests |
| Postman collection JSON parse | **Passed** |

The first backend attempt failed before test execution: the in-memory `mongod` exhausted the system `C:` drive temporary space (`No space left on device` / WiredTiger `fassert`). With only the current test process's `TEMP` and `TMP` redirected to the workspace `E:` drive, the full isolated backend suite passed. No persistent environment variables or database configuration were changed. No live Atlas or production database was used.

## 13. Security considerations

- bcryptjs hashing, password query exclusion, safe user projections, HS256 verification, and current-user role checks are implemented.
- Admin authorization and booking ownership are enforced on the API, not trusted to the client.
- Event text search escapes regex metacharacters and has bounded input length; other API inputs use explicit validators.
- CORS allows the configured `CLIENT_URL`, which does not replace authentication or authorization.
- Authentication rate limiting is process-local and does not coordinate multiple API replicas.
- The frontend stores JWTs in `sessionStorage`, which is available to same-origin JavaScript and can be exposed by an XSS issue.
- The health endpoint is process-level only and does not check MongoDB readiness.
- MongoDB transaction workflows require a replica set or sharded cluster.

## 14. Known limitations

- Live Razorpay execution was not performed because Test Mode credentials were not supplied.
- QR ticket generation, email/SMS notification delivery, and admin booking-management features are not implemented.
- No admin endpoint exposes archived-event listings/counts.
- Partial case-insensitive name/venue regex search may require a different indexed search strategy at larger scale.
- No persistent automated browser end-to-end suite is included. Earlier Phase 9 documentation records isolated-database browser smoke checks; this Phase 10 verification used the frontend/backend automated suites.
- Authentication rate limiting is implemented in process memory, while HttpOnly-cookie token storage is not implemented.

## 15. Future improvements

The following are recommendations, not completed features: add authentication rate limiting and production monitoring; evaluate secure cookie sessions with an appropriate CSRF strategy; expose an admin archive-reporting API; benchmark and choose a scalable event-search approach; and add maintained browser E2E automation.

## 16. Conclusion

The application implements the documented event, authentication, booking, cancellation, and frontend workflows. Current frontend tests, backend tests, and the production client build pass. The backend suite is verified only against an isolated in-memory replica set, and production deployment must provide replica-set/sharded MongoDB, protected environment secrets, a matching CORS origin, and appropriate operational controls.
