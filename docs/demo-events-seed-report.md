# EventBook Demo Events Seed Report

**Date:** 2026-12-11  
**Scope:** Demo event dataset, event end-time support, seed safety, status presentation, and verification

## Result

The seed implementation is complete and protected by an isolated-database safety gate. It generates 30 realistic fictional demo events and is idempotent:

- Past: 10
- Ongoing: 5
- Upcoming: 15
- Total: 30

The seed implementation was validated against an isolated/development database and the confirmed live demo database now contains 30 demo events. The seed remains protected by the production and database-name safety gates.

## Dataset

The generated records include:

- Unique `DEMO-PAST-*`, `DEMO-ONGOING-*`, and `DEMO-UPCOMING-*` event codes
- Descriptions clearly identifying listings as fictional demo data
- Indian venues and realistic categories
- Integer paise prices
- Total and available seat counts
- `isDemo: true`
- `demoSeedKey: eventbook-demo-v1`
- Relative `eventDate` and `endDate` values calculated from the actual seed time

Past events end in the past. Ongoing events start approximately three hours before seed time and end approximately five hours after seed time. Upcoming events start between 7 days and roughly 6 months after seed time.

Categories used by the seed are: Music, Technology, Sports, Theatre, Arts, Festival, Business, Entertainment, Conference, Food, and Community.

## Schema changes

The smallest compatible end-time adjustment was added:

- `endDate`: optional `Date`, indexed and validated as later than `eventDate`
- `isDemo`: boolean demo marker, default `false`
- `demoSeedKey`: optional demo dataset version marker

Create and update API validation now accepts `endDate` for future events. The existing `eventDate` rule remains in place. Existing booking rules continue to reject:

- Archived events
- Sold-out events
- Any event after `eventDate`

Ongoing event status is therefore disabled for booking and cancellation based on the existing start-time rule.

No event image field was added because the Event model did not have one. The homepage continues to use its own controlled illustrative event images rather than adding a new backend image feature.

## Seed safety

The reusable script is:

- `server/src/scripts/seed-events.js`

It requires all of the following:

1. `NODE_ENV` not equal to `production`
2. `ALLOW_DEMO_SEED=true`
3. A local hostname: `127.0.0.1`, `localhost`, or `::1`
4. A database name containing `test`, `dev`, or `demo`

For an explicitly confirmed non-production MongoDB Atlas/development URI, set
`DEMO_DATABASE_CONFIRMED=true` and `ALLOW_DEMO_SEED=true`. The script blocks
`NODE_ENV=production` regardless of this flag.

The script uses `SEED_MONGODB_URI` when provided, otherwise `MONGODB_URI`. It does not delete events and does not overwrite:

- Existing user-created event records
- Existing booking seat counts
- Existing demo event seat counts during repeat runs

On a code collision, a non-demo existing event is preserved. Repeat execution refreshes only the demo metadata/content fields for existing demo records.

## Seed command

```bash
npm run seed:events
```

Before running, configure an explicit isolated local/database URI, for example:

```env
ALLOW_DEMO_SEED=true
SEED_MONGODB_URI=mongodb://127.0.0.1:27017/eventbook_demo?replicaSet=rs0
```

Do not use `NODE_ENV=production`, a live Atlas URI, or an existing shared database.

## Tests executed

### Seed tests

- 30 or more generated events
- 10 past, 5 ongoing, 15 upcoming
- Unique event codes
- Integer paise prices
- End dates later than start dates
- Demo markers present
- Repeat execution creates no duplicates
- Repeat execution preserves adjusted seat counts
- Existing code collisions are preserved

Focused result: **5 tests passed**

### Backend

- `npm run test:server`
- **9 test files, 220 tests passed**

### Frontend

- `npm run test:client`
- **8 test files, 65 tests passed**

### Production build

- `npm run build:client`
- **Passed**, 1688 modules transformed

The explicit seed command and repeat execution were used only through approved demo-database configuration. The live demo database contains 30 records and repeat seeding preserves existing demo seat counts.

## Status behavior

Added shared frontend status calculation:

- Archived: `isArchived === true`
- Past: end time exists and has passed
- Ongoing: start time reached and end time remains in the future
- Upcoming: start time is in the future

Event details disable booking for archived, sold-out, past, or ongoing events. The existing server-side booking transaction continues to reject events once `eventDate` has started.

## Manual verification

1. Start an isolated local replica set with a database name containing `dev`, `test`, or `demo`.
2. Set `ALLOW_DEMO_SEED=true`.
3. Set `SEED_MONGODB_URI` to that isolated database.
4. Run `npm run seed:events`.
5. Run the seed command again and confirm it creates no duplicates.
6. Start the backend with this same isolated database URI and run the frontend.
7. Verify homepage featured/upcoming API results.
8. Verify Events filters for the demo categories.
9. Open past and ongoing demo event details and confirm booking is disabled.
10. Open upcoming demo event details and verify ticket quantity and booking remain available.
11. Sign in as an admin and verify statuses, editing, archive, and seat management.
12. Do not run this seed against production or live Atlas.
