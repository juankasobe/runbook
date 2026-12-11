# Runbook

**Runbook** is an IT & Odoo operational knowledge base built with **Angular 19** and **Firebase** (Cloud Firestore + Firebase Auth). It pairs a warm, editorial Paper & Espresso reading experience with an isolated portfolio Demo Mode and strict Firestore Security Rules.

## Key Features

- **Public Catalog (`/`)**: Instant accent-insensitive filtering across titles, symptoms, root causes, commands, categories (`Odoo`, `Network`, `Hardware`, `Software`), and tags, with keyboard shortcuts (`/` to search, `Esc` to clear) and newest-first ordering.
- **Interactive Guide Detail (`/runbooks/:slug`)**: Editorial callouts for symptom and root cause, persistent step-by-step progress checklist, copyable paper command blocks, sticky marginalia table of contents, and single-vote session-guarded `Útil` feedback.
- **Admin Studio (`/admin`)**: Protected by Google Sign-In (`soberonjuandev@gmail.com`) for live Firestore management, plus a 1-click **Demo Mode** stored purely in browser `localStorage` / `sessionStorage` so reviewers can explore CRUD and step reordering safely without touching production data.
- **AI Runbook Draft Generator (`/admin/new`, `/admin/edit/:id`)**: Paste incident notes, logs, or an error screenshot (file upload or `Ctrl+V`) to generate a structured `RunbookDraft` (`title`, `category`, `tags`, `symptom`, `rootCause`, ordered `steps` & commands) via **Gemini (`gemini-3.5-flash-lite`, overridable with `GEMINI_MODEL`) Interactions API Structured Output** behind an authenticated Netlify Function (`POST /api/generate-runbook`). Demo Mode provides a safe local preview without calling the API.
- **Warm Editorial Theme**: Light Paper (`#FAF8F2`) default with Espresso Dark (`#171513`) toggle persisted in `localStorage` and reduced-motion accessibility support.

## Architecture (Ports & Adapters)

UI features depend only on `InjectionToken` ports (`RUNBOOK_REPOSITORY`, `AUTH_PORT`), decoupled from data adapters:

- `src/app/core/ports/` — Domain contracts (`RunbookRepository`, `AuthPort`, `RunbookAiPort`)
- `src/app/core/adapters/` — `FirestoreRunbookRepository` (using `firebase/firestore/lite`), `FirebaseAuthAdapter`, `GeminiRunbookAiAdapter`, `LocalRunbookRepository`, `LocalAuthAdapter`
- `netlify/functions/` — `generate-runbook.mts` (`POST /api/generate-runbook`) calling `@google/genai` Interactions API server-side after Firebase ID token admin verification
- `src/app/core/utils/` — Pure functions (`slugify`, `ensureUniqueSlug`, `filterRunbooks`, `extractTagCounts`)
- `src/app/features/` — Lazy-loaded feature routes (`catalog`, `runbook-detail`, `admin`)
- `src/styles/` — Design tokens (`_tokens.scss`), typography/base (`_base.scss`), and editorial primitives (`_editorial.scss`)

## Security Model

1. **Firestore Security Rules (`firestore.rules`)**:
   - Default deny on `/{document=**}`.
   - Public reads restricted strictly to `status == 'published'` (`draft` documents are unreadable without verified admin auth).
   - Admin `create` / `update` / `delete` enforce full 11-field schema validation, bounded string/list lengths, immutable `createdAt`, and verified admin email/claim check.
   - Public `helpfulCount` votes are restricted to published runbooks and must modify **only** `helpfulCount` by exactly `+1`.
2. **Demo Mode Isolation**: Demo Mode delegates exclusively to `LocalRunbookRepository` (`localStorage`) and never authenticates against Firebase or writes to Firestore.
3. **Web & Netlify Hardening (`netlify.toml`)**: Enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` (for Google Sign-In popups), and `Strict-Transport-Security`, plus Angular template binding (no `[innerHTML]`).

## Commands

```bash
# Development server
npm start

# Production build (outputs to dist/runbook/browser)
npm run build

# Unit & component integration tests (Jasmine + Karma)
npx ng test --watch=false --browsers=ChromeHeadless

# Netlify Function unit tests (Node test runner)
npm run test:functions

# Local full-stack dev (serves Angular + /api/generate-runbook function)
npm run dev:netlify

# Firestore Security Rules suite against local Firestore Emulator
npm run test:rules

# Deploy Firestore rules and composite indexes
npx -y firebase-tools@latest deploy --only firestore
```

## Deployment Checklist

1. In Firebase Console (`runbook-kb-soberon` > **Authentication > Sign-in method**), enable **Google** sign-in.
2. Push this repository to GitHub and connect it to Netlify (`netlify.toml` configures build, SPA fallback, and security headers automatically).
3. Add your production Netlify domain (alongside `localhost`) under **Firebase Console > Authentication > Settings > Authorized domains**.
4. In Netlify (**Site configuration > Environment variables**, scope **Functions**), set `GEMINI_API_KEY`, `FIREBASE_WEB_API_KEY`, and `ADMIN_EMAIL` (see `.env.example` for local `netlify dev`).
5. Log in to `/admin` with your authorized Google account and click **Cargar guías iniciales** if the Firestore collection starts empty.
