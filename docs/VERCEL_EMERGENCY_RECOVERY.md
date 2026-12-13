# Historical: Vercel emergency recovery

> **Historical only.** This guide documented an earlier recovery while
> EventBook still used Cloudinary for event images. That integration has been
> removed. Do not apply its former image-storage instructions. The current
> workflow, environment variables, tests, and Vercel steps are in
> [CLOUDINARY_REMOVAL.md](./CLOUDINARY_REMOVAL.md).

The incident work separated the serverless Express export from the local HTTP
listener and added controlled `503` responses for database-dependent API
requests when MongoDB is unavailable. That startup behavior remains part of
the current application.

Current event images are external HTTPS URLs saved in the event's `imageUrl`
field. The browser uses bundled category artwork if a URL is missing or fails.
Existing event records and image URLs are not migrated or deleted.
