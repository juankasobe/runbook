# Runbook MVP Blueprint

Handoff specification for building and deploying the **Runbook** IT & Odoo Knowledge Base application.

## 1. Goal & Portfolio Positioning

- **Purpose:** Serve both as a live, interactive portfolio project and as a practical day-to-day troubleshooting reference for IT support, hardware/network incidents, and Odoo implementations.
- **Visitor experience:** Anyone opening the live URL from the portfolio can immediately browse, search, and read published runbooks without hitting a mandatory login wall.

## 2. Firestore Data Model

Primary collection: `runbooks/{id}`

Each document stores an embedded, self-contained runbook matching `Runbook` in `src/app/core/models/runbook.model.ts`:

- `title` (`string`): Short problem title (e.g., `"Odoo: Chart of accounts lock after fiscal closing"`).
- `slug` (`string`): URL-friendly identifier for clean detail routes (`/runbooks/:slug`).
- `category` (`'Odoo' | 'Hardware' | 'Network' | 'Software'`)
- `tags` (`string[]`): Searchable topic keywords (e.g., `["accounting", "odoo-17", "permissions"]`).
- `symptom` (`string`): Observable error or user-reported behavior.
- `rootCause` (`string`): Underlying technical cause.
- `steps` (`RunbookStep[]`): Ordered resolution steps (`order`, `title`, `detail`, optional `command`). Keeping steps embedded avoids extra reads and joins.
- `helpfulCount` (`number`): Counter incremented when a reader marks the runbook useful.
- `status` (`'draft' | 'published'`): Controls public visibility.
- `createdAt` / `updatedAt` (`string` ISO timestamps or Firestore server timestamps).

## 3. Authentication & Firestore Security Rules Plan

- **Public access:** Read-only queries on `runbooks` restricted to documents where `status == 'published'`.
- **Authenticated admin writes:** Create, update, and delete operations require Firebase Authentication plus an explicit admin/author check in `firestore.rules` (for example, custom claims or an allowlisted UID), not just UI route guards.
- **Helpful vote increment (optional refinement):** Either gate via a narrow rule allowing only a `+1` increment on `helpfulCount` for published docs, or keep mutations authenticated.
- **Rules authoring note:** Once the Firebase project and Firestore database exist, check the Firestore instance edition first (`STANDARD` vs `ENTERPRISE`) and delegate `firestore.rules` authoring to the `firestore-rules-author` subagent (or follow the `firestore-rules-creation` skill).

## 4. MVP Views

1. **Catalog (`/`)**
   - Instant client-side filtering over published runbooks by search text (title, symptom, tags), category chips, and tags.
   - Clean card list showing category, title, symptom preview, tags, and helpful count.
2. **Runbook Detail (`/runbooks/:slug`)**
   - Displays symptom, root cause, and numbered resolution steps.
   - Copy-to-clipboard button for CLI/Odoo commands and a `"Helpful"` feedback button.
3. **Admin Editor (`/admin`, `/admin/new`, `/admin/edit/:id`)**
   - Protected by Firebase Auth login screen + route guard.
   - Reactive form to create/edit runbooks, manage ordered steps, toggle `draft` vs `published`, and seed 8–10 sanitized real-world cases (no real client data).
   - **Portfolio tip:** Consider a clearly labeled demo account or read-only preview mode so recruiters can inspect the admin UX safely without compromising production data.

## 5. Deployment Checklist

- **Firebase (Spark plan):**
  1. Create Firebase project and register a Web app.
  2. Enable Firestore Database and Firebase Authentication (Email/Password and/or Google Sign-In).
  3. Populate `src/environments/environment.ts` and `src/environments/environment.development.ts` (note: Firebase Web config identifiers are public client config; never commit service account keys).
  4. Author and deploy `firestore.rules` and any required composite indexes (`status` + `updatedAt`).
- **GitHub + Netlify:**
  1. Push the repository to GitHub.
  2. Connect the GitHub repository to Netlify.
  3. Netlify will pick up `netlify.toml` automatically (`npm run build` -> `dist/runbook/browser`, `NODE_VERSION = "22"`, and `/* -> /index.html 200` SPA fallback).
  4. Add the Netlify production domain (and `localhost` for local dev) to Firebase Authentication Authorized Domains.
