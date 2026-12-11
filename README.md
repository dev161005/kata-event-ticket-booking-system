# EventBook

EventBook is a full-stack event ticket booking application. Phase 1 established the project foundations; **Phase 2 adds the MongoDB data layer**. Product APIs and user-facing booking features are reserved for later phases.

## Technology stack

- **Frontend:** React, JavaScript, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, JavaScript ES modules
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

Copy `client/.env.example` to `client/.env` and `server/.env.example` to `server/.env` if you need to customize local settings. Replace the server URI's username and password placeholders with a MongoDB Atlas database user's credentials, and allow your IP address in the Atlas network access list. The URI selects the `eventbook` database.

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
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/           # user.model.js, event.model.js, booking.model.js
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/            # schema-validators.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── unit/
│   │   ├── helpers/         # mongo-server.js
│   │   ├── integration/     # health.test.js, database.test.js, models.test.js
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

The `User`, `Event`, and `Booking` schemas live in `server/src/models`. They use Mongoose timestamps and schema validation. User email and event code have unique indexes; event date, category, venue, and booking user, event, status, and date have lookup indexes. Event `createdBy` and booking `user`/`event` fields reference their respective Mongoose models. MongoDB connection settings are read from `MONGODB_URI`; startup fails explicitly if the URI is absent or MongoDB cannot be reached.

All monetary fields (`Event.price`, `Booking.totalPrice`, and `Booking.priceSnapshot`) are stored as integer **paise**. For example, ₹2,500.00 is stored as `250000`. This keeps the representation consistent and avoids fractional monetary values.

Phase 2 does not connect to MongoDB transactions or implement authentication, event APIs, booking workflows, or cancellation logic. No transaction support is assumed; any future transaction-based features must use a MongoDB replica set or another transaction-capable deployment.

## Health endpoint

The API health check is available at `GET http://localhost:5000/api/health` and returns:

```json
{
  "success": true,
  "message": "EventBook API is running"
}
```

Phase 2 establishes database schemas and connection startup only. Authentication, event management APIs, booking, cancellation, and administration are intentionally deferred to later phases.
