# Phase 2 Completion Report — MongoDB Data Layer

**Project:** EventBook — Full-Stack Event Ticket Booking System  
**Phase:** 2  
**Status:** Complete  
**Report date:** 2026-12-11

## Summary

Phase 2 established the MongoDB persistence foundation with Mongoose: environment-based database configuration, startup connection handling, core User/Event/Booking schemas, validation, references, timestamps, and indexes. This report covers that data-layer milestone only; authentication and event-management APIs were delivered in later phases.

## Database connection

- The backend reads its MongoDB connection string from `MONGODB_URI`.
- Startup validates that the URI is configured and connects to MongoDB before opening the HTTP listener.
- Connection failures are reported without logging credentials or exposing the underlying connection string.
- The Phase 2 `.env.example` initially used a local MongoDB URI. The development configuration was subsequently changed to a MongoDB Atlas URI template; credentials remain in the ignored local environment file.

## Data models

- **User:** name, unique normalized email, required password field, role (default `user`), timestamps, and email uniqueness index. Password hashing and registration behavior were added in Phase 3.
- **Event:** unique event code, descriptive details, venue/category/date, integer price in paise, total/available seat counts, optional `createdBy` User reference, timestamps, and lookup indexes.
- **Booking:** User/Event references, positive ticket count, integer prices in paise, booking date, status, timestamps, and lookup indexes.
- Shared schema validators enforce safe integer price and seat values. Mongoose references, required fields, enums, and unique indexes define the initial data constraints.

The archive fields added later in Phase 4 are not part of the original Phase 2 schema scope.

## Test setup and verification

Backend integration tests use an isolated `mongodb-memory-server` instance (MongoDB 7.0.29), not the development or Atlas URI. The setup provides a base URI for test-specific databases and stops the server after the test run.

The Phase 2 regression suites were run on 2026-12-11:

- Database connection integration tests: **3 passed**.
- Model integration tests: **26 passed**.
- Existing health endpoint tests: **2 passed**.
- Total: **31 tests passed across 3 test files**.

The connection tests cover successful connection, missing URI handling, and safe connection-failure reporting. Model tests cover valid documents, required fields, validation, references, timestamps, defaults, and indexes.

## Phase 2 scope boundaries

At the end of Phase 2, the backend had database connectivity and schemas, but did not yet provide authentication, event CRUD, booking workflows, cancellation, or transaction support. Authentication and event management were implemented in subsequent phases. No frontend changes were required for the Phase 2 data layer.

## Core Phase 2 files

- `server/src/config/database.js`
- `server/src/config/env.js`
- `server/src/server.js`
- `server/src/models/user.model.js`
- `server/src/models/event.model.js`
- `server/src/models/booking.model.js`
- `server/src/utils/schema-validators.js`
- `server/tests/global-setup.js`
- `server/tests/helpers/mongo-server.js`
- `server/tests/integration/database.test.js`
- `server/tests/integration/models.test.js`
- `server/tests/integration/health.test.js`

**Phase 2 is complete.**
