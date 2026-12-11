# EventBook

EventBook is a full-stack event ticket booking application. This repository is currently at **Phase 1: project setup and architecture**. This phase establishes the frontend and backend foundations; product features will be developed in later phases.

## Technology stack

- **Frontend:** React, JavaScript, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React
- **Backend:** Node.js, Express.js, JavaScript ES modules
- **Testing:** Vitest, Supertest, React Testing Library, jest-dom, jsdom
- **Database:** MongoDB integration is planned for a later phase; Phase 1 does not connect to a database.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer

## Installation

From the repository root, install all workspace dependencies:

```sh
npm install
```

Copy `client/.env.example` to `client/.env` and `server/.env.example` to `server/.env` if you need to customize local settings. The example values support the default local development ports.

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

The client runs on Vite's default development URL (`http://localhost:5173`). The API listens on port `5000` by default.

Run all tests or a specific suite:

```sh
npm test
npm run test:client
npm run test:server
```

Create a production client build with `npm run build:client`.

## Project structure

```text
eventbook/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── context/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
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

`client/src` contains the application shell and feature-oriented frontend folders. `server/src/app.js` configures Express middleware and routes; `server/src/server.js` starts the HTTP server. Backend tests are kept separate from application code.

## Health endpoint

The API health check is available at `GET http://localhost:5000/api/health` and returns:

```json
{
  "success": true,
  "message": "EventBook API is running"
}
```

Phase 1 intentionally does not include authentication, event management, booking, administration, or database integration.
