# EventBook Phase 17 Implementation Report

## Scope

Phase 17 adds cumulative per-event ticket limits, the Continue Booking label, upcoming/past event sections, secure admin event-image uploads, name normalization, profile/sign-out navigation improvements, and shared button hover/focus styles.

## Booking limit

Confirmed bookings and valid pending or authorized Razorpay reservations count toward a maximum of 10 tickets per user per event. Cancelled, failed, and expired reservations do not count. The payment and direct booking services check the allowance in their existing transactions.

## Event sorting

The event API supports `section=upcoming` and `section=past`. Public UI calls separate section requests, shows upcoming dates ascending and past dates descending, and hides booking actions for past cards.

## Image storage

The server uses Multer disk storage at `server/uploads/events` with 5 MB limits and MIME allowlisting for JPEG, PNG, and WebP. The admin-only upload endpoint stores a generated safe filename and returns a local `/uploads/events/...` URL. Event updates replace the document URL before asynchronous cleanup of replaced uploaded files.

## Name and navigation

Names are normalized on registration and in safe user responses. Existing lowercase names remain compatible. The header uses the Lucide profile and red sign-out icons with accessible labels/tooltips.

## Verification

Run the complete backend and frontend suites and the production frontend build before release.

## Verification results

- Backend: 14 test files passed, 255 tests passed.
- Frontend: 9 test files passed, 75 tests passed.
- Production frontend build: passed.
- Focused booking/payment, name normalization, contact, and app tests passed.
- The frontend now shows upcoming and past sections from separate API section requests.
- Shared `Button` styles include transition, elevation, focus, disabled, active, and reduced-motion behavior.
