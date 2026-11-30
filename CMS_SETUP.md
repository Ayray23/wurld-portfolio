# Wurld Studio — deployment and operations

## Included features

- Original responsive portfolio design, lightbox, gallery filters, WhatsApp and email enquiry draft workflows.
- Firebase Authentication with manual approved-artist allowlist.
- Artist dashboard at `/admin.html`: create/edit/delete paintings, image upload, prices, year, category, description, availability, draft/published state, sort order and artwork search.
- One-click migration of the five existing artworks.
- Editable public hero introduction, biography intro, commission starting price, WhatsApp contact, email and live-gallery setting.
- Dynamic published art catalogue, featured painting, and series highlight.
- Collector inbox with request statuses: new, contacted and closed.
- App Check-protected Cloud Function for public website enquiries, with request validation and per-IP hourly rate limit.
- Static fallback if Firebase configuration is missing.
- JavaScript syntax/build tests and Firestore Emulator authorization tests in GitHub Actions.

## Free-plan deployment

Use Firebase Spark with Email/Password Authentication and a default Firestore database. Add the Vercel hostname to authorized domains. Deploy the repository's Firestore rules before connecting the artist. The new image uploader uses Cloudinary. Firebase Storage and Cloud Functions are optional legacy components and are unnecessary for this configuration.

Set the Firebase Web App values listed in .env.example in Vercel. The Storage bucket field is optional. Set CLOUDINARY_URL as a sensitive server-side variable in the intended environments and redeploy. Never put this credential in firebase-config.js. Keep FIREBASE_APPCHECK_SITE_KEY unset for the WhatsApp/email-only configuration.

The artist selects a JPEG, PNG or WebP up to 25 MiB. The browser creates a copy at most 2048 pixels on the long edge and 1 MiB, preserving proportions. The server verifies the Firebase token and the artist's Firestore access before issuing a signed upload. Listing cards request smaller versions. Uploaded images have shareable delivery URLs. Draft document visibility controls listing on the site. Removing or replacing a Cloudinary image reference does not remove the asset from the Cloudinary media library. Review unused assets there before deleting them.

## 3. Create the approved artist account

1. In Firebase Authentication create an Email/Password user for Wurld.
2. Copy the exact user UID.
3. In Firestore manually create `admins/<UID>` with `role: "artist"` (string).
4. Open `https://YOUR-DOMAIN/admin.html`. Sign in with that account. All other accounts are denied.
5. Use **Import original gallery** once. This brings the current five artworks into Firestore and activates the live catalogue.
6. Replace generic artwork titles and enrich descriptions, image alternatives, dimensions and pricing. Upload new artworks and publish when ready.

**Never** add client-side admin signup or allow the browser to write `admins/{uid}`.

## 4. Public enquiries

The WhatsApp and email buttons work with or without Firebase and let the visitor send a message in their chosen app. With Cloud Functions + App Check configured, the **Send to studio inbox** button stores a new enquiry in Firestore for the artist dashboard.

Only backend Admin SDK can create an enquiry. Firestore rules intentionally deny direct browser creates. Callable function checks name/email/message, hidden honeypot, App Check token and a hashed-IP hourly limit. This is a basic anti-abuse layer, not a substitute for monitoring and more advanced spam protection as traffic grows.

## 5. Test and release

Run locally with Node.js 22:
```bash
npm run check
```
This runs static regression tests and builds `dist/`. For a complete end-to-end release, also test against a staging Firebase project or Firebase emulators:

1. Unapproved signed-in user cannot access `artworks` drafts, admin records, settings writes or uploads.
2. Signed-out visitor can read only published art; unpublished art never appears in the gallery.
3. Approved artist can upload a JPEG, PNG and WebP up to 25 MiB, and rejects other MIME types/oversized files.
4. Gallery filters, lightbox/share deep links, featured artwork and category ordering work on desktop and mobile.
5. Website enquiries create records only with valid App Check tokens; invalid input and spam are rejected.
6. Artist can read and update enquiry status; visitor cannot read enquiries.
7. Unpublish all art after activating live catalogue and verify that static pieces do not reappear.
8. Confirm Vercel build and Firebase permissions before merging to `main`.

## Operational notes

- The `published` switch controls catalogue visibility. If `catalogueLive` is false and there are no published records, the old static gallery is retained.
- Cloud Functions automatically remove storage images when their artwork is deleted or its image is replaced, for files uploaded through this dashboard. Original static assets and manually entered external image URLs are not deleted. Those triggers apply only to legacy Firebase Storage paths.
- Set Firebase billing alerts and enable backups / periodic exports. Firebase budget alerts do not automatically cap spending.
- Firebase Web App configuration is safe to expose; service-account keys and private tokens are **not**.
- No Firebase project, privileged artist identity, actual email delivery or hosted production release is generated automatically by these source-code changes.
