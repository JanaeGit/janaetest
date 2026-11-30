# Tropic West Health Staff Content Console

Separate secure-by-default Webflow Cloud Next.js application for **nonclinical website administration**, intentionally independent from the existing production `tropic-west-booking` Worker. The production booking branch stays untouched.

Features: server-side staff login, signed HttpOnly cookie, same-origin mutation checking, IP-based login throttling using Webflow Cloud KV, shared nonclinical tasks/notes/documents via Webflow Cloud KV, Webflow CMS blog draft/updated/publish operations, upload asset to the existing Webflow library, SEO metadata editing for static pages, media browsing, analytics links, and authenticated content navigation. The app makes no calls to the booking Worker and stores no patient information.

## Required Webflow Cloud secret variables

Add **secret** environment variables to the Webflow Cloud app deployment (do not commit `.env`):

- `ADMIN_PASSWORD`: a new private strong password for `nurse@tropicwesthealth.com` (the email is fixed in server code). Never commit or paste it into page HTML. The previously supplied password was shared in chat, so **rotate it before activation**.
- `SESSION_SECRET`: at least 32 randomly generated characters. Use a secure random generator; changing it signs everyone out.
- `WEBFLOW_API_TOKEN`: site-scoped token for Tropic West Health with `cms:read`, `cms:write`, `assets:read`, `assets:write`, `pages:read`, `pages:write`, and `sites:publish` permissions.
- `NEXT_PUBLIC_BASE_PATH`: `/staff-admin` (not secret).

Do not enable the login unless all three secrets are configured. This app intentionally returns a 503 setup error rather than letting anyone sign in with hard-coded or default credentials. For sensitive health records, use a separate appropriately secured and audited platform; this app does not process them.

## Deployment

Deploy this branch `twh-staff-cloud-app` to Webflow Cloud as a site-attached app mounted at `/staff-admin`. It will not overwrite your existing static `/staff-portal` preview or `/book` route. Once verified and secrets are configured, update your footer link to `/staff-admin`.

Webflow Cloud integrates GitHub and compiles Next.js; it supplies its own Workers adapter and routing configuration. On a private test deployment, verify server secrets, secure login/logout, article listing, saving a draft, updating a test article, publishing a test article, image upload, SEO updates, and a site publish.

## Important limits

- CMS article content is editable and publishable through the supported Webflow API when the token is installed.
- Native page headings and page SEO can be edited in Webflow directly. The Webflow Data API does **not** support editing all primary-locale Designer elements/HTML embeds as if they were CMS fields; leave those edits in the Webflow Designer until converted to CMS-driven components. This app links staff directly to that editor rather than pretending to edit unexposed sections.
- Clinical appointments, allergy histories, protected health data, and staff clinical notes are outside this app and remain untouched.
- The code has been built and committed for review, but a successful live deployment and backend connectivity must be verified before describing it as fully operational.

The `PORTAL_KV` binding declared in `wrangler.json` automatically provisions storage for nonclinical tasks, notes, and documents on Webflow Cloud. Do not store protected patient details in this KV namespace.
