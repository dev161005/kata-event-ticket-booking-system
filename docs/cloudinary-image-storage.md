# Cloudinary image storage

EventBook uploads administrator event images through the authenticated backend
to Cloudinary using the official Node.js SDK. Multer keeps at most one 4 MB
image in memory; the server validates its MIME type and file signature before
upload. SVG is rejected. New event assets use unique public IDs under
`eventbook/events/`. MongoDB stores the Cloudinary `secure_url` and
`public_id`, never image bytes. Cloudinary credentials are server-only.

## Create Cloudinary credentials

1. Create or sign in to a Cloudinary account.
2. In the Cloudinary Console, find **Cloud name**, **API Key**, and **API
   Secret** in the account dashboard/API Keys section.
3. Keep the API Secret private. Do not put credentials in the React app,
   `client/.env`, Vite variables, source code, or version control.

## Local configuration

Copy `server/.env.example` to `server/.env` if the latter does not already
exist, then set:

```env
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

The backend validates these values before upload or deletion operations. An
empty or missing value returns a configuration error; the browser never gets
the API secret.

## Vercel

Add all three variables to the Vercel **server** service for each environment
that needs image uploads (Preview and Production as appropriate). Do not add
them to the client service. The browser continues to upload to the admin-only
`POST /api/events/upload-image` endpoint, which works with the existing
same-origin `/api` routing and does not rely on persistent local storage.

## Test an upload

Run the backend and client with Cloudinary configured, sign in as an
administrator, and create or edit an event. Select a JPEG, PNG, WebP, or AVIF
image no larger than 4 MB. Confirm the local preview, save the event, refresh,
and verify the saved Cloudinary image remains visible. Automated tests mock
Cloudinary and do not perform real uploads.

## Migrate existing R2 images

Back up the database, configure Cloudinary and `MONGODB_URI` in `server/.env`,
and ensure the existing R2 URLs are publicly readable from the backend. Run:

```sh
npm run migrate:event-images --workspace server -- --confirm
```

The script processes records marked `imageSource: "cloudflare-r2"` and
available legacy `/uploads/events/*` files. It also uploads supported local
event image files that have no matching event record. Those unreferenced files
are logged with their Cloudinary URL but cannot be attached to an event
automatically. The script validates bytes, uses deterministic migration public
IDs, verifies Cloudinary delivery, then updates associated events' URL, public
ID, and source. Re-running uses the same IDs and does not create duplicates.
It logs successes and failures and never deletes R2 originals.

If an R2 image URL is private/unavailable or an old local file is missing, the
script leaves the event unchanged and reports failure. Restore public
readability or the source file and rerun, or migrate that image manually.
External URLs not marked as R2 are left untouched.
