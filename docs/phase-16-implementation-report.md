# EventBook Phase 16 - About Us, Contact Us and Customer Support

## Implementation summary

Phase 16 adds public About and Contact pages, a MongoDB-backed contact API, support email notifications through the existing queue, and an administrator support dashboard.

## Public routes

- `/about`
- `/contact`

## Admin route

- `/admin/contact-messages`

## Backend endpoints

- `GET /api/contact/config`
- `POST /api/contact`
- `GET /api/contact/admin`
- `GET /api/contact/admin/:id`
- `PATCH /api/contact/admin/:id/status`

## Database

`ContactMessage` stores optional `userId`, customer details, subject, optional booking reference, message, unique reference number, status, and timestamps. Allowed statuses are `NEW`, `IN_PROGRESS`, and `RESOLVED`.

Indexes support email, reference, status, subject, and text-style search fields.

## Email workflow

The existing `EmailLog` and `enqueueEmail` queue receive:

- A customer acknowledgement keyed by `contact-ack-<contactId>`.
- One support/admin notification per configured support/admin recipient keyed by `contact-admin-<contactId>-<recipient>`.

Email queue failures are isolated; a successfully persisted contact message remains successful. SMTP credentials remain in server environment variables.

## Validation and security

The contact API validates required fields, email format, subject, message length, and IDs. User-provided text is escaped before persistence. Optional bearer authentication associates a valid authenticated user; guest submissions remain supported. Contact submissions use an in-memory per-IP fixed-window limiter. Admin list/detail/status endpoints require authentication and administrator role.

## UI

The implementation uses the existing EventBook header, footer, purple/dark-navy theme, responsive layout, loading/empty/error states, and accessible FAQ accordion.

The About page describes only implemented discovery, filtering, booking, Razorpay Test Mode payment, booking management, and email notification functionality.

The Contact page does not display business details unless `SUPPORT_HOURS` or `BUSINESS_LOCATION` is genuinely configured. `SUPPORT_EMAILS` controls the public support email and support/admin recipient routing.

## Testing

Run:

- `npm run test:server`
- `npm run test:client`
- `npm run build:client`

## Verification results

- Backend: 13 test files passed, 252 tests passed.
- Frontend: 9 test files passed, 75 tests passed.
- Contact API: 6 focused integration tests passed.
- Production frontend build: passed.
- Browser: `/about` and `/contact` loaded successfully.
- Browser admin: `/admin/contact-messages` loaded through the existing administrator authentication and displayed the empty-state view.
- Responsive smoke: no horizontal overflow at 375px, 390px, 768px, 1024px, or 1440px.

## Known limitations

- `SUPPORT_HOURS` is configured as `9:00 AM - 6:00 PM`. `BUSINESS_LOCATION` remains empty unless a genuine location is configured.
- QR ticket generation and QR ticket validation were not added because they are not implemented by the existing application. The FAQ and UI do not claim that this functionality exists.
