# Runbook — IT & Odoo Knowledge Base

A searchable troubleshooting knowledge base and runbook catalog for IT support, infrastructure incidents, and Odoo ERP implementations.

## Tech Stack

- **Frontend:** Angular 19 (standalone components, SCSS, client-side routing)
- **Database & Auth:** Firebase Firestore & Firebase Authentication
- **Hosting:** Netlify (`netlify.toml` preconfigured for SPA routing)

## Prerequisites

- **Node.js 22 LTS** (recommended for Angular 19 compatibility; Netlify builds are pinned to Node 22)
- npm 10+

## Local Setup

1. Initialize Git (if starting fresh):
   ```bash
   git init
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the local dev server:
   ```bash
   npm start
   ```
4. Open `http://localhost:4200/` in your browser.

## Firebase & Next Steps

Firebase configuration placeholders live in:
- `src/environments/environment.ts`
- `src/environments/environment.development.ts`

Leave real secrets out of source control until your Firebase project is linked. See [docs/mvp-blueprint.md](docs/mvp-blueprint.md) for the data model, Firestore rules plan, MVP views, and deployment checklist.
