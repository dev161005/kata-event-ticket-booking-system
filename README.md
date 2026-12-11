# EventBook

EventBook is a full-stack event ticket booking application. Phase 1 established the project foundations, Phase 2 added the MongoDB data layer, Phase 3 added authentication and authorization, and **Phase 4 adds the Event Management API**. Booking and search/filtering features are reserved for later phases.

## Technology stack

- **Frontend:** React, JavaScript, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, bcryptjs, JSON Web Tokens, JavaScript ES modules
- **Testing:** Vitest, Supertest, React Testing Library, jest-dom, jsdom, mongodb-memory-server
- **Database:** MongoDB with Mongoose schemas, validation, references, timestamps, and indexes

## Prerequisites

- Node.js 20.19 or newer
- npm 10 or newer

## Installation

From the repository root, install all workspace dependencies:

```sh
npm install
```

Copy `client/.env.example` to `client/.env` and `server/.env.example` to `server/.env` if you need to customize local settings. Replace the server URI's username and password placeholders with a MongoDB Atlas database user's credentials, and allow your IP address in the Atlas network access list. The URI selects the `eventbook` database. Set `JWT_SECRET` to a random secret of at least 32 bytes; for example, generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Set `JWT_EXPIRES_IN` to the desired JWT lifetime, such as `1h`.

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

Run all tests or a specific suite:

```sh
npm test
npm run test:client
npm run test:server
```

Backend integration tests use an isolated MongoDB 7.0.29 instance through `mongodb-memory-server`; they do not use the development URI. The test binary can be downloaded on the first run, or an installed compatible binary can be selected with `MONGOMS_SYSTEM_BINARY`.

Create a production client build with `npm run build:client`.

## Project structure

```text
eventbook/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/       # Header.jsx
│   │   ├── layouts/          # MainLayout.jsx
│   │   ├── pages/            # HomePage.jsx, NotFoundPage.jsx
│   │   ├── routes/           # AppRoutes.jsx
│   │   ├── services/         # api.js
│   │   ├── hooks/
│   │   ├── context/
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
│   │   ├── controllers/     # auth.controller.js, event.controller.js
│   │   ├── services/        # auth.service.js, event.service.js
│   │   ├── models/           # user.model.js, event.model.js, booking.model.js
│   │   ├── routes/          # auth.routes.js, event.routes.js
│   │   ├── middleware/      # authenticate.js, require-admin.js
│   │   ├── validators/      # auth.validator.js, event.validator.js
│   │   ├── utils/            # auth-token.js, password.js, schema-validators.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── unit/
│   │   ├── helpers/         # mongo-server.js
│   │   ├── integration/     # auth.test.js, events.test.js, health.test.js, database.test.js, models.test.js
│   │   └── global-setup.js
│   ├── .env.example
│   └── package.json
│
├── docs/
│   └── postman/
│
├── .gitignore
├── package.json
└── README.md
```

`client/src` contains the application shell and feature-oriented frontend folders. `server/src/app.js` configures Express middleware and routes; `server/src/server.js` connects to MongoDB before starting the HTTP server. Database connection configuration and Mongoose models are kept separate from the Express app. Backend tests use an isolated temporary MongoDB instance.

## Database design

The `User`, `Event`, and `Booking` schemas live in `server/src/models`. They use Mongoose timestamps and schema validation. User email and event code have unique indexes; event date, category, venue, archive status, and booking user, event, status, and date have lookup indexes. Event `createdBy` and booking `user`/`event` fields reference their respective Mongoose models. Events include `isArchived` (default `false`) and optional `archivedAt`. MongoDB connection settings are read from `MONGODB_URI`; startup fails explicitly if the URI is absent or MongoDB cannot be reached.

## Authentication

- `POST /api/auth/register` creates a regular user and stores a bcryptjs password hash (12 salt rounds); client-supplied roles are ignored.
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

Phase 4 does not implement event search/filtering, booking workflows, or cancellation logic. No transaction support is assumed; any future transaction-based features must use a MongoDB replica set or another transaction-capable deployment.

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

## Health endpoint

The API health check is available at `GET http://localhost:5000/api/health` and returns:

```json
{
  "success": true,
  "message": "EventBook API is running"
}
```

Phase 4 includes registration, login, JWT authentication, admin authorization middleware, and event management endpoints. Booking, cancellation, and admin user management remain deferred to later phases.
