# Historical: Vercel function invocation incident

> **Historical only.** This note describes an earlier EventBook deployment
> that used Cloudinary for event images. That integration and its upload route
> have been removed. Do not use any former image-provider setup from this
> incident; see [CLOUDINARY_REMOVAL.md](./CLOUDINARY_REMOVAL.md) for the
> current image workflow and deployment instructions.

The original production log reported an import-time `mkdir
'/var/task/uploads/events'` error. That exact middleware implementation was
absent from the source checkout investigated at the time. The later emergency
startup fix separated the Express app from local server startup and made
database-dependent APIs return a controlled `503` when MongoDB was unavailable.

The current image workflow accepts externally hosted HTTPS image URLs. No
upload middleware, local upload directory, or image-storage provider is part
of the active application.
