# EventBook image URLs and Vercel deployment

## Why the image provider was removed

EventBook no longer needs a server-side image upload or image-storage
integration. Admins now provide HTTPS image URLs directly. The backend
validates and stores each URL in the existing event `imageUrl` field; it does
not download, upload, copy, or delete image files.

The Cloudinary service, Multer upload middleware, upload/delete endpoints, and
old R2-to-Cloudinary migration script have been removed. The verified-unused
`cloudinary` and `multer` server dependencies were also removed. No local
filesystem upload storage was added.

## Event image workflow

1. An administrator enters an HTTPS image URL on the create/edit event form.
   The form previews the URL and reports invalid values before submission.
   The existing optional Wikimedia Commons image search remains and returns
   HTTPS URLs; it does not upload or copy images.
2. The API accepts syntactically valid HTTPS URLs without embedded username or
   password credentials. The URL is saved in `Event.imageUrl` and returned by
   the existing create, update, list, and detail APIs.
3. If an event has no image, a bundled category fallback is saved for new
   events. If an external image later fails to load, the browser displays that
   category fallback.
4. Existing event documents and `imageUrl` values are not migrated or deleted.
   The schema continues to read legacy HTTP(S) and bundled `/images/*` URLs;
   new admin-supplied URLs must use HTTPS. The obsolete provider-ID field was
   removed from the Mongoose schema without a database migration, so no stored
   data is bulk-modified.

There is no multipart upload route or image deletion route. The backend does
not require a writable upload directory.

## Removed files and settings

Removed active code and its tests:

- `server/src/services/cloudinary-image-storage.service.js`
- `server/src/middleware/event-image-upload.js`
- `server/src/scripts/migrate-event-images-to-cloudinary.js`
- `server/tests/unit/cloudinary-image-storage.test.js`
- `server/tests/unit/event-image-upload.test.js`
- `server/tests/unit/migrate-event-images-to-cloudinary.test.js`

The old integration upload tests were replaced with URL creation, validation,
update, listing/detail, fallback, and retired-endpoint tests. The admin form
and event API adapter no longer support file upload or provider-ID deletion.

Removed server dependencies: `cloudinary` and `multer`. Removed the
`migrate:event-images` script.

Remove these variables from local and Vercel backend environments if present:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

No replacement image-provider credentials or environment variables are
required.

## Vercel deployment

The existing two-project setup remains:

### Frontend project

- Import the repository as a separate Vercel project.
- Set Root Directory to `client`; use the Vite framework.
- Build command: `npm run build`; output directory: `dist`.
- Set `VITE_API_BASE_URL=https://kata-event-ticket-booking-system-rv.vercel.app/api`.
- `client/vercel.json` retains the SPA fallback for React Router refreshes.

### Backend project

- Import the same repository as a second Vercel project.
- Set Root Directory to `server`; retain the existing `server/vercel.json`
  `@vercel/node` entry at `api/index.js`.
- Configure `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and `NODE_ENV` as needed
  for the application. Set `CLIENT_URL=https://kata-event-ticket-booking-system-rl.vercel.app`
  (or a comma-separated list that includes it). Razorpay and SMTP variables
  remain conditional on those features being enabled.
- Do not configure any image-provider secrets.
- Configure MongoDB Atlas network access and transaction support as before.

Deploy the backend, then set the backend URL in the frontend's
`VITE_API_BASE_URL` and deploy the frontend. Verify `/api/health`, event list
and detail pages, admin event create/edit, authentication, and booking/payment
flows. No live Vercel deployment was performed during this change.

## Verification

Run from the repository root:

```sh
npm run test:server
npm run test:client
npm run build:client
```

The backend tests cover HTTPS URL acceptance and rejection, event image URL
creation/update/list/detail, preservation of existing URLs, safe fallbacks,
admin authorization, and import of the Vercel app without the removed package.
The frontend tests cover URL preview, validation, fallback behavior, and
admin-form submission.

Latest local verification:

- Backend: 18 test files passed; 282 tests passed.
- Frontend: 11 test files passed; 87 tests passed.
- Frontend production build: passed.
- Vercel JSON parsing and serverless app import: passed.
- No live Vercel deployment or external image-host availability check was
  performed.

The backend suite's first attempts could not start MongoDB Memory Server because
the system `C:` drive had insufficient free space for WiredTiger. The successful
rerun used a temporary directory on `E:`; no repository code or test settings
were changed for this workaround.

## Limitations

- EventBook does not host or proxy image content. The external host must remain
  reachable and permit browser embedding; otherwise the bundled fallback is
  shown.
- Validation checks HTTPS URL syntax and rejects embedded credentials; it does
  not fetch the URL or verify that the response is an image. Broken or
  non-image responses fall back in the UI.
- Existing external URLs are left untouched. If an old provider later removes
  an image, an administrator must replace its URL.
- `VERCEL_FUNCTION_INVOCATION_FIX.md` and `VERCEL_EMERGENCY_RECOVERY.md` are
  retained as clearly marked historical incident notes. Their former image
  provider instructions are superseded by this document.
