# Vercel `FUNCTION_INVOCATION_FAILED` investigation

## Root cause and current source

The reported runtime stack mentions `fs.mkdirSync()` creating
`/var/task/uploads/events` during import of `server/src/middleware/event-image-upload.js`.
That code is not present in the current checkout: the middleware configures
Multer with `memoryStorage()`, a single-file limit, and a 4 MB size limit. It
does not import `node:fs` or create a directory.

The current upload route passes the in-memory file buffer to the existing
Cloudinary upload service. That service validates MIME type, file signature,
and size, then uses Cloudinary `upload_stream`; its response contains
`secure_url` and `public_id`. Event documents persist `imageUrl`,
`imagePublicId`, and `imageSource`.

Cloudinary credentials are read and validated only when a Cloudinary
operation is requested. Missing credentials therefore do not prevent Express
or the serverless function from importing; an attempted Cloudinary operation
returns a controlled configuration error. Cloudinary provider failures return
a safe provider error.

The only remaining `/uploads/events/` filesystem reads are in
`server/src/scripts/migrate-event-images-to-cloudinary.js`, a manually run
legacy migration script. It is not imported by the application, upload
middleware, or Vercel entry point. The tracked `server/uploads/events` image
is a legacy migration input, not an active upload destination. Do not configure
Express static serving for it or use it for new uploads.

Because the runtime stack refers to code absent from this checkout, verify
that Vercel is deploying the expected Git branch/commit and has **Root
Directory** set to `server`. Check the deployment build output/source before
re-deploying; changing environment variables alone cannot fix an older
artifact that still runs `mkdirSync()`.

## Vercel and local entry points

- `server/api/index.js` imports the Express app, validates backend
  configuration, reuses the MongoDB connection, and exports a request handler.
  It does not call `app.listen()`.
- `server/src/server.js` remains the local development HTTP startup file and
  starts the existing local background workers.
- `server/vercel.json` routes requests to the `@vercel/node` function. The
  image upload workflow does not depend on writable or persistent Vercel
  filesystem storage.

`GET /api/health` is the API smoke check. The Express app does not define a
root `/` or `/favicon.ico` route, so those paths may return 404 after
successful initialization; they must no longer fail with a function startup
error.

## Image behavior

- Uploads use Multer `memoryStorage()` and are never written to a local upload
  directory.
- Cloudinary uploads stream the validated file buffer and return a secure URL
  and managed public ID.
- MongoDB retains the URL, public ID, and source metadata. Existing external
  image URLs and bundled `/images/...` fallback artwork remain supported.
- Image replacement persists the new event data before attempting to remove
  the old Cloudinary object. Existing references are protected from deletion.
- MIME type, file signature, and the 4 MB maximum are checked. Cloudinary
  failures are returned through the existing centralized error handling.

Keep `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` only in the backend Vercel project's environment.
They are not needed to import the app or serve non-upload API routes.

## Validation and deployment

Run from the repository root:

```sh
npm run test:server
npm run test:client
npm run build:client
```

The backend tests include a mocked Cloudinary stream, MIME/size rejection,
safe Cloudinary errors, replacement and deletion behavior, legacy URL
handling, and an import-time guard against filesystem directory creation.
The existing event API tests create events without supplying an image.

After confirming the Vercel **Root Directory** is `server` and the deployment
is using the expected commit, redeploy the backend and request
`https://YOUR-BACKEND-DOMAIN/api/health`. Then exercise an authenticated admin
upload with valid backend Cloudinary credentials. A local test or successful
build does not prove that a new Vercel deployment has completed successfully.
