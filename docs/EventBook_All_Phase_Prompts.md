# EventBook --- Complete Development Phase Prompts

> **Purpose:** One master Markdown reference for EventBook development.
>
> **Fidelity note:** The full verbatim wording of some original Phase
> 11--19 and the UI refinements are consolidated from the recorded 
> project decisions and detailed prompts.
>
> **Stack:** React + Vite + JavaScript, Tailwind/CSS, Node.js + Express,
> MongoDB + Mongoose, JWT + bcryptjs, Razorpay Standard Checkout (Test
> Mode), Nodemailer, Vitest, Supertest, React Testing Library, Postman,
> Git/GitHub.

## Global rules for every Copilot Agent prompt

-   Inspect the existing repository before editing.
-   Preserve completed functionality and the existing architecture.
-   Use JavaScript ES modules only; do not introduce TypeScript.
-   Follow TDD: Red → Green → Refactor.
-   Never remove, weaken, or skip existing tests to make them pass.
-   Use real APIs/database data in production UI; no mock production
    data.
-   Keep secrets in backend `.env`; never expose or commit them.
-   Do not introduce paid services without approval.
-   Do not run Git add, commit, push, reset, checkout, or modify Git
    history. The owner performs Git operations manually.
-   At completion, report files, implementation, tests, build, browser
    verification, and limitations. Stop and wait for review.

------------------------------------------------------------------------

# Phase 1 --- Project Setup and Foundation

**Copilot Agent prompt**

Set up EventBook from a clean repository.

### Stack

-   Frontend: React, Vite, JavaScript.
-   Styling: Tailwind CSS and CSS.
-   Backend: Node.js, Express, JavaScript ES modules.
-   Database: MongoDB with Mongoose.
-   Routing: React Router.
-   HTTP: Axios.
-   Icons: Lucide React.
-   Tests: Vitest, Supertest, React Testing Library.

### Tasks

1.  Create clean `client` and `server` structures.
2.  Configure Vite and React.
3.  Configure Express, JSON parsing, CORS, environment variables, and
    centralized error handling.
4.  Add `GET /api/health`.
5.  Add frontend routing and basic application shell.
6.  Add `.env.example` and `.gitignore`.
7.  Add development, test, and build scripts.
8.  Keep configuration modular.

### Acceptance

-   Frontend starts and builds.
-   Backend starts and health endpoint succeeds.
-   Environment configuration works.
-   Initial tests pass.
-   No secrets or local environment files are tracked.

------------------------------------------------------------------------

# Phase 2 --- Database Configuration and Models

**Copilot Agent prompt**

Implement MongoDB connectivity and initial Mongoose models.

### Tasks

1.  Configure MongoDB using environment variables.
2.  Add connection lifecycle handling and startup errors.
3.  Create User, Event, and Booking models.
4.  Define fields, types, defaults, validation, timestamps, and
    relationships.
5.  Add unique indexes, including unique event codes.
6.  Store money as integer paise, not floating-point rupees.
7.  Add reusable validation and error handling.
8.  Do not use an in-memory database as the primary database.

### Model expectations

-   User: name, email, password hash, role, timestamps.
-   Event: title, unique code, description, category, venue, location,
    date/time, ticket price in paise, total/available seats, archive
    state, timestamps.
-   Booking: user, event, unique booking reference, quantity, price
    snapshot, total paise, status, timestamps.

### Tests

Model validation, defaults, unique constraints, invalid data, connection
lifecycle, and password-hash safety.

------------------------------------------------------------------------

# Phase 3 --- Authentication and Authorization

**Copilot Agent prompt**

Implement secure registration, login, JWT authentication, and role
authorization.

### API

-   `POST /api/auth/register`
-   `POST /api/auth/login`
-   `GET /api/auth/me`

### Requirements

-   Hash passwords with bcryptjs.
-   Never return password hashes.
-   Validate name, email, and password.
-   Normalize email consistently.
-   Use JWT with a strong backend environment secret.
-   Authentication middleware verifies the token and reloads the user
    from MongoDB.
-   Add admin role middleware.
-   Public registration must never permit admin role selection.
-   Provision admin access through a controlled process.
-   Return consistent errors without leaking internals.

### Tests

Registration, duplicate email, login, invalid credentials, hashing, JWT
errors, protected routes, role access, and prevention of public admin
registration.

------------------------------------------------------------------------

# Phase 4 --- Event Management API

**Copilot Agent prompt**

Implement event management.

### API

-   `POST /api/events` --- admin only.
-   `GET /api/events` --- public.
-   `GET /api/events/:id` --- public.
-   `PUT /api/events/:id` --- admin only.
-   `DELETE /api/events/:id` --- archive, admin only.
-   `POST /api/events/:id/add-seats` --- admin only.

### Requirements

-   Validate event fields and future dates.
-   Generate or validate unique event codes.
-   Store ticket prices as integer paise.
-   Validate integer seat counts.
-   Track total and available seats safely.
-   Archive rather than permanently delete event history.
-   Protect all admin actions.
-   Use consistent API responses.

### Tests

CRUD, authorization, duplicate event codes, invalid dates/prices/seats,
archive behavior, and seat addition.

------------------------------------------------------------------------

# Phase 5 --- Event Search, Filters, Sorting, and Pagination

**Copilot Agent prompt**

Implement event discovery using real MongoDB data.

Support search/filter by: - Event name. - Venue/location. - Category. -
Date or date range. - Minimum and maximum price. - Upcoming events. -
Sorting and pagination.

Escape user-provided regex input if regex search is used.

Extend `GET /api/events` with documented query parameters.

Frontend: - Search field. - Category, date, and price filters. - Sorting
and pagination. - Loading, empty, and error states.

Tests: independent and combined filters, invalid filters, sorting,
pagination boundaries, safe search, and archived event exclusion.

------------------------------------------------------------------------

# Phase 6 --- Ticket Booking and Seat Reservation

**Copilot Agent prompt**

Implement authenticated booking.

### API

-   `POST /api/bookings`

### Requirements

-   Require authentication.
-   Derive user identity from authenticated database user, never client
    user ID.
-   Validate event ID and positive safe integer quantity.
-   Reject past, archived, unavailable, or sold-out events.
-   Calculate price on server from current event price.
-   Save price snapshot in integer paise.
-   Prevent overselling with atomic seat updates and MongoDB
    transactions.
-   Require a MongoDB deployment supporting transactions.
-   Return a unique booking reference.

### Tests

Valid booking, invalid quantity, insufficient seats, past/archived
rejection, price snapshot, authenticated ownership, concurrent booking,
and transaction rollback.

------------------------------------------------------------------------

# Phase 7 --- Booking History, Details, and Cancellation

**Copilot Agent prompt**

Implement booking history, detail access, and cancellation.

### API

-   `GET /api/bookings/my?page=1&limit=20`
-   `GET /api/bookings/:id`
-   `PATCH /api/bookings/:id/cancel`

### Requirements

-   Users see only their own bookings.
-   Return 404 for missing or non-owned details.
-   Only confirmed bookings can be cancelled.
-   Cancellation is allowed only before event start.
-   Restore seats atomically and never above total seats.
-   Prevent duplicate cancellation and seat restoration.
-   Preserve original price snapshot.
-   Use MongoDB transactions.

### Tests

History, pagination, ownership, cancellation rules, event-start
restriction, seat restoration, duplicate and concurrent cancellation.

------------------------------------------------------------------------

# Phase 8 --- React Frontend and Core User Experience

**Copilot Agent prompt**

Build the React SPA using completed backend API contracts as the
reference. Initially implement screens and reusable components; do not
alter completed backend business logic.

Pages: - Home. - Events listing. - Event details. - Login. - Register. -
My Bookings. - Booking details.

Build responsive header/footer, event cards/grid, search and filters,
forms, loading/empty/error states, reusable controls, and accessible
navigation.

Use React Router, reusable components, and Vitest/React Testing Library.
Keep temporary development fixtures isolated; remove mock services
during API integration.

------------------------------------------------------------------------

# Phase 9 --- Frontend/Backend Integration

**Copilot Agent prompt**

Integrate the React frontend with existing Express APIs.

-   Configure Axios base URL.
-   Implement authentication context/provider.
-   Implement registration, login, session restoration, and logout.
-   Attach JWT to protected requests.
-   Connect event listing, search, filters, and details.
-   Connect booking, history, details, and cancellation.
-   Connect admin event management.
-   Handle loading, empty, validation, and server errors.
-   Prevent stale search responses from replacing newer results.
-   Remove production use of mock services.

Verify full user/admin browser journeys using an isolated test database,
including seat restoration and session reload. No console errors or
unhandled API failures.

------------------------------------------------------------------------

# Phase 10 --- Documentation and Assessment Delivery

**Copilot Agent prompt**

Prepare EventBook for assessment submission.

Deliver: 1. README with overview, features, architecture, prerequisites,
setup, environment variables, scripts, tests, and API overview. 2.
`.env.example` without secrets. 3. Postman collection and environment
template. 4. API documentation. 5. Test report with actual
commands/results. 6. Screenshots of key user/admin workflows. 7. Root
`prompts/` folder containing complete, unedited AI chat histories for
every tool session or required public share links. 8. README section
titled exactly **My AI Usage**, describing tools, usage, and reflection.
9. Fresh setup verification.

Do not fabricate test results, screenshots, AI history, or deployment
details. Redact credentials and personal information. Do not reuse an
unrelated assessment repository.

------------------------------------------------------------------------

# Phase 11 --- Security and Reliability

**Copilot Agent prompt**

Audit and improve EventBook security without breaking existing behavior.

-   Add login and registration rate limiting.
-   Return HTTP 429 with retry information.
-   Use generic authentication failure messages.
-   Add security headers and remove unnecessary server-identifying
    headers.
-   Configure CORS with explicit allowed origins.
-   Validate required environment variables at startup.
-   Handle malformed JSON safely.
-   Hide stack traces/internal errors in production.
-   Make limits configurable through environment variables.
-   Document process-local rate-limit and proxy limitations.

Test limits, reset windows, headers, CORS, startup failures, malformed
JSON, production errors, and existing auth behavior.

------------------------------------------------------------------------

# Phase 12 --- UI Redesign and Admin Dashboard Enhancement

**Copilot Agent prompt**

Redesign public EventBook UI and admin workspace while preserving routes
and APIs.

### Visual direction

Purple/violet accents, dark navy, light backgrounds, white cards, clean
typography, consistent spacing, responsive layouts.

### Public pages

Home, Events, Event Details, Login, Register, My Bookings, Booking
Details.

### Admin pages

Admin layout/sidebar, Dashboard, Manage Events, Create/Edit Events, Seat
Management.

Use real APIs. Do not add analytics/revenue charts in this phase. Add
loading skeletons, notifications, empty/error states. Verify 375, 390,
768, 1024, and 1440px. No production mock data.

------------------------------------------------------------------------

# Phase 13 --- Payment System

## Original simulated payment scope

The initial Phase 13 introduced demo payment choices (UPI, debit/credit
card, net banking), pending booking/payment records, seat reservation,
deterministic demo outcomes, expiry, seat restoration, and
payment/booking statuses.

This simulated approach was later to be replaced by Razorpay Test Mode.
Do not reintroduce the simulated payment UI when implementing Razorpay.

## Razorpay Standard Checkout Test Mode replacement

**Copilot Agent prompt**

Replace simulated payment with Razorpay Standard Checkout in Test Mode.

### Backend environment

-   `RAZORPAY_KEY_ID`
-   `RAZORPAY_KEY_SECRET`
-   `RAZORPAY_WEBHOOK_SECRET`
-   `PAYMENT_MODE=test`
-   `PAYMENT_PROVIDER=razorpay`
-   `PAYMENT_RESERVATION_EXPIRY_MS=900000`

Only public Key ID may reach the browser. Never expose Key Secret or
Webhook Secret.

### Order creation

Reuse `POST /api/payments/checkout`: - Authenticate customer. - Validate
event, quantity, date, and availability. - Calculate amount server-side
in integer paise. - Reserve seats and create pending booking/payment. -
Create Razorpay order server-side and persist order ID. - Return public
checkout data only. - Do not hold a MongoDB transaction during network
calls. - Reconcile/release reservations if order creation fails.

### Frontend

Load official Checkout script and open Standard Checkout using
server-created order. Preserve EventBook styling. Handle
dismissal/errors. Never confirm based only on frontend callback.

### Verification

Create/reuse `POST /api/payments/verify`. - Verify HMAC SHA-256
signature over `order_id|payment_id`. - Use timing-safe comparison. -
Verify ownership and order association. - Check provider status
server-side; confirm only captured/paid. - Make operations idempotent.

### Webhooks

Implement `POST /api/payments/webhook`. - Verify using separate webhook
secret and raw body. - Handle `payment.captured`, `payment.failed`,
`order.paid`. - Deduplicate provider event IDs. - Handle out-of-order
events. - Webhooks complement signature verification; they do not
replace it.

Preserve reservation expiry. Late payments after seat release must not
confirm a booking; reconcile/refund safely and never claim refund
success before provider confirmation.

Test order creation, signatures, invalid signatures, captured status,
webhook validation, duplicates, races, expiry, late payment, and
frontend failures. Use Test Mode only.

------------------------------------------------------------------------

# Phase 14 --- Digital Tickets and QR Validation

**Copilot Agent prompt**

Implement secure digital tickets integrated with confirmed bookings and
verified payments.

-   Generate tickets only after trusted server-side payment
    confirmation.
-   Create one ticket per ticket quantity.
-   Use cryptographically unpredictable ticket identifiers/tokens.
-   Store token hashes where appropriate.
-   Do not place PII or secrets in QR payloads.
-   Ticket states: `VALID`, `CHECKED_IN`, `CANCELLED`.

Customer APIs: - `GET /api/tickets/my` - `GET /api/tickets/:id` -
`GET /api/tickets/:id/pdf`

Admin APIs: - `GET /api/tickets/event/:eventId` -
`POST /api/tickets/validate` - `POST /api/tickets/:id/check-in`

Scanner: request camera permission on open, stop camera on
close/unmount, support manual token entry, require explicit staff
confirmation, prevent concurrent duplicate check-in atomically.

Build customer ticket list/detail, QR display, PDF, admin ticket
management, and scanner. Test payment gating, multi-ticket booking,
ownership, invalid/cancelled/used tokens, concurrent check-in, PDF, and
camera lifecycle.

------------------------------------------------------------------------

# Phase 15 --- Email Notification System

**Copilot Agent prompt**

Implement reliable email notifications with Nodemailer and SMTP.

Environment: - `EMAIL_ENABLED` - `EMAIL_HOST` - `EMAIL_PORT` -
`EMAIL_SECURE` - `EMAIL_USER` - `EMAIL_PASSWORD` - `EMAIL_FROM` -
`EMAIL_RETRY_LIMIT`

Notifications: - Booking confirmation only after verified payment. -
Payment success/failure/expiry. - Booking cancellation. - Event
reminders at 24 hours and 2 hours. - Appropriate admin notifications.

Use a database-backed queue/log with `PENDING`, `SENT`, `FAILED`,
attempts, timestamps, retries, idempotency, and restart recovery. Email
failure must never roll back confirmed booking. Use responsive HTML and
plain-text templates. Never log SMTP secrets.

Test queueing, SMTP success/failure, retry, duplicate prevention,
booking/payment integration, cancellation, reminders, and failure
isolation.

------------------------------------------------------------------------

# Phase 16 --- About Us, Contact Us, and Customer Support

**Copilot Agent prompt**

Implement professional About and Contact pages and customer support
management.

### About `/about`

-   Hero: "Discover Experiences. Create Memories."
-   Who We Are.
-   Mission and Vision.
-   What We Offer.
-   Why Choose EventBook, describing only implemented features.
-   Browse Events CTA.

Do not invent testimonials, awards, statistics, or business claims.

### Contact `/contact`

Fields: name, email, subject, optional booking reference, message.
Subjects: General Inquiry, Booking Issue, Payment Issue, Ticket/QR
Issue, Cancellation Request, Event Information, Other. Validate inputs,
preserve values on failure, show genuine success and unique reference.

### Backend

`POST /api/contact`

ContactMessage fields: optional user ID, name, email, subject, booking
reference, message, unique reference number, status, timestamps.
Statuses: `NEW`, `IN_PROGRESS`, `RESOLVED`.

Validate, sanitize, rate limit, and persist. Reuse Phase 15 email queue
for customer acknowledgement and admin notification. Email failure must
not fail/delete the contact submission.

### Admin

`/admin/contact-messages` Search by name/email/reference, filter by
status/subject, paginate, view inquiry, update status. Admin-only APIs.

Add accessible FAQ accordion covering booking, tickets, payment issues,
QR validation, and support.

Test validation, persistence, rate limits, reference generation, email
queue/failure, admin authorization, search, filters, pagination, and
frontend interactions.

------------------------------------------------------------------------

# Phase 17 --- Booking Limits, Event Management, and UI Polish

**Copilot Agent prompt**

Implement the following without breaking existing EventBook workflows.

### 1. Maximum 10 tickets per user per event

-   Cumulative maximum of 10 tickets per user for each event.
-   Count confirmed bookings and unexpired pending reservations.
-   Exclude cancelled, failed, and expired bookings.
-   Enforce on backend across multiple bookings.
-   Prevent concurrent requests bypassing the limit.
-   Show remaining allowance.
-   Error: "You can book a maximum of 10 tickets per event."
-   Keep Razorpay reservation/expiry consistent.

### 2. Booking button

Change "Continue to Razorpay Checkout" to "Continue Booking". Preserve
checkout behavior.

### 3. Event listing

Upcoming events first, ascending date. Past events below, descending
date. Past events cannot be booked. Use real event dates/timezone. Keep
archived events excluded and preserve filters/pagination. Handle ongoing
events according to current rules.

### 4. Admin image upload

Add upload to create/edit event forms. Accept JPG/JPEG/PNG/WebP.
Preview, replace, remove before save. Validate MIME/size on client and
server. Admin-only. Use secure persistent storage; store URL/metadata,
not large binaries in MongoDB. Safe filenames. Do not delete old image
until replacement is stored and saved. Reuse the same saved URL across
homepage, cards, details, and admin.

### 5. Name normalization

Normalize registration names so each word starts uppercase and remaining
letters lowercase. Trim whitespace. Handle existing users safely. Do not
alter email/password.

### 6. Navbar profile

Logged-in: profile icon, capitalized username, red sign-out icon.
Preserve logout/accessibility. Hide these when logged out.

### 7. Button hover

Subtle transitions on shared buttons. Preserve contrast, focus, active,
disabled states, and reduced-motion preferences.

Test cumulative limits/concurrency/expiry, name normalization, uploads,
sorting, button label, navbar, hover/focus, and Razorpay/QR/email
regressions.

------------------------------------------------------------------------

# Phase 18 --- Admin Dashboard and User Management

**Copilot Agent prompt**

Redesign admin dashboard inspired by the supplied reference: light
background, purple accents, summary cards, recent bookings, sidebar.

### Sidebar

Dashboard, Manage Events, Bookings, Users, Contact Messages (if
implemented), Logout. Active state and responsive mobile drawer.

### Four summary cards

1.  Total Events: non-archived events.
2.  Total Bookings: valid successful bookings according to lifecycle.
3.  Total Users: registered customers; clearly define whether admins are
    excluded.
4.  Total Revenue: successfully captured payments; exclude pending,
    failed, expired, and refunded amounts.

Use real MongoDB aggregation. No hardcoded stats or loading every record
into frontend.

### Recent bookings

Latest 5--10, newest first: Customer, event, booking date, ticket
quantity, amount, status, View All. Add loading, empty, and error
states.

### User management `/admin/users`

List name/avatar, email, phone only if collected, booking count, ticket
count, successfully paid total, joined date, status if supported, View
Details.

Features: search by name/email, supported filters, server-side
pagination, profile detail, booking history, aggregate statistics.

Security: admin-only; never expose password hashes, tokens, or payment
secrets; no unsafe deletion/suspension; no role escalation.

Suggested APIs: - `GET /api/admin/dashboard/stats` -
`GET /api/admin/users` - `GET /api/admin/users/:id`

Reuse equivalent existing APIs. Test aggregation, revenue exclusions,
sorting, search, filters, pagination, safe details, authorization, UI
states, and responsive layout. Do not add analytics charts or fake
records.

------------------------------------------------------------------------

# Phase 19 --- Contact Support Remarks and Customer Email Updates

**Copilot Agent prompt**

Enhance the admin Contact Message detail view.

### Admin UI

Keep contact reference, subject, customer name/email, original message,
and status. Add: - "Reply to Customer" optional multiline text area. -
Maximum 2000 characters and character count. - Update button. -
Loading/error states.

Remark is optional.

### Scenarios

1.  Status changed + remark: save both and email status + remark.
2.  Status changed without remark: save status and email status only.
3.  Remark without status change: append remark and email current
    status + remark.
4.  No change: no write and no email.

### Database

Add `remarks` history items: - Unique remark ID. - Message. - Admin
ID. - Admin display name. - Server timestamp.

Append, never overwrite. Do not store empty remarks. Maintain status
history with previous status, new status, admin ID, and timestamp.
Preserve old records.

### Customer email

Reuse Phase 15 queue. Send to email stored in contact record, not
admin-supplied frontend data.

Subject: "Update on Your EventBook Support Request".

Include customer name, contact reference, subject, current status,
optional remark, update date/time, and EventBook branding.

Send only after database persistence. Reuse retries/deduplication. Email
failure must not revert data. Mark SENT only after SMTP acceptance. No
email for unchanged data.

### API

Reuse/update: `PATCH /api/contact/admin/:id/status`

Example:

``` json
{
  "status": "IN_PROGRESS",
  "remark": "Your booking issue is being investigated."
}
```

`remark` is optional.

### History UI

Show all remarks chronologically with admin name, remark, timestamp, and
related status.

### Security

Admin-only remark creation; customers cannot alter remarks/status;
validate/sanitize; prevent duplicates; preserve history during
concurrent updates.

Test status-only, remark-only, combined, empty remark, append behavior,
timestamps, admin identity, email content/failure, duplicate requests,
authorization, validation, concurrency, and UI states.

------------------------------------------------------------------------

# Additional UI Refinement A --- Public Navbar Redesign

**Copilot Agent prompt**

Redesign public navbar based on supplied "Find E-Event" reference.

### Layout

-   Left: EventBook logo/brand.
-   Center: Home, Events, Blog (only if a real route exists), Contact
    Us, Search.
-   Right: orange Sign In button when logged out.

### Style

Dark navy around `#10263F`, white links, orange accent around `#F36B21`,
orange active link/underline, rounded orange Sign In button,
approximately 72--76px desktop height.

### Logged out

Show only Sign In in navbar; no separate Register. Sign In opens
existing login page. Login page shows "New to EventBook? Create Account"
linking to registration.

### Logged in

Hide Sign In. Show profile icon and capitalized username plus red
sign-out icon with accessible tooltip. Preserve logout.

### Responsive

Desktop: logo left, links center, Sign In right. Mobile: logo and one
hamburger; menu includes links and Sign In, closes after navigation. No
horizontal overflow.

Reuse existing router/auth. Do not create broken routes or second
authentication. Test logged-in/out, active route, registration link,
logout, and mobile menu.

------------------------------------------------------------------------

# Additional UI Refinement B --- Admin Sidebar Collapse/Expand

**Copilot Agent prompt**

Fix duplicate hamburger controls in admin dashboard.

The first purple hamburger inside dark navy sidebar must control
collapse/expand.

Expanded: approximately 260px, branding/subtitle/icons/labels visible.

Collapsed: approximately 76--84px, hide brand text/subtitle and labels,
keep centered clickable icons and active indicator, show tooltips.

Click the same control again to expand. Main content must resize
automatically without unused margins. Add smooth transition.

Remove redundant desktop hamburger from white content header. On mobile,
retain one accessible hamburger for drawer open/close, reusing the same
state.

Use one shared React state, preserve across admin route navigation. Add
`aria-label`, `aria-expanded`, `aria-controls`, keyboard access, focus
states.

Test collapse/expand, labels, icons, active state, content resize, route
changes, duplicate removal, mobile drawer, and build.

------------------------------------------------------------------------

# Additional UI Refinement C --- Admin Contact Message Detail

This is part of Phase 19. Preserve the existing reference, subject,
customer identity, original message, and status selector. Add the
optional customer reply/remark, Update action, and persistent support
history defined in Phase 19.

------------------------------------------------------------------------

## Project-wide final verification checklist

Before declaring any phase complete: - Run all backend tests. - Run all
frontend tests. - Run production build. - Run relevant integration tests
against disposable test database. - Verify browser workflows for changed
feature. - Check 375, 390, 768, 1024, and 1440px where relevant. -
Ensure no secrets are staged. - Record actual test counts and
failures. - Update phase documentation. - Provide completion report and
wait for owner review.

## Git workflow --- owner performs manually

At the end of each accepted phase, the owner reviews changes and
commits/pushes manually. AI-assisted commits should include the correct
co-author trailer. Copilot must not stage, commit, or push
automatically.
