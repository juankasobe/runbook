# Feature: Runbook Frontend MVP
Branch: `feat/frontend-mvp`
Status: `completed`

## Specs
- S1: Warm editorial Paper & Espresso design system (`#FAF8F2` paper light default, `#171513` espresso dark toggle, `#B54B2B` terracotta accent, `#3F6A52` sage, `#9A6B16` ochre; `Newsreader` + `Source Sans 3` + `JetBrains Mono`) implemented in native SCSS + CSS Custom Properties (`src/styles/`).
- S2: Hexagonal ports & adapters (`RUNBOOK_REPOSITORY`, `AUTH_PORT`) backed first by `LocalRunbookRepository` (`localStorage`) and `LocalAuthAdapter` (`sessionStorage`) with 8 sanitized IT/Odoo seed runbooks in neutral professional Spanish.
- S3: Catalog view (`/`) with left linen sidebar (categories + tags + mobile drawer), rule-separated open index, search input (`/` and `Esc` shortcuts), and live filtering.
- S4: Detail view (`/runbooks/:slug`) with Symptom/Root Cause callouts, interactive persistent step checklist with sage progress bar, copyable paper command blocks, sticky right margin index, and Helpful vote.
- S5: Admin Demo (`/admin/*`) with 1-click Demo login, `adminAuthGuard`, dashboard (`Publicado`/`Borrador`, reset demo data), and strongly-typed reactive step editor with `↑`/`↓` reorder.
- S6: Firebase integration (`firestore.rules` via `firestore-rules-author`, `FirestoreRunbookRepository`, `FirebaseAuthAdapter`, composite indexes), Netlify security headers, and full unit/integration/rules test verification.

## Tasks
| ID | Task | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- | --- |
| T0 | Fase 0: Design system tokens, ThemeService, and editorial AppHeader/shell | S1 | inline | done | a5c3fe5 |
| T1 | Fase 1: Domain ports, pure utils, 8 seed runbooks, local adapters, guard, and unit tests | S2 | inline | done | 052daf7 |
| T2 | Fase 2: Catalog page, linen sidebar, and search/filter UI | S3 | inline | done | ab7ef43 |
| T3 | Fase 3: Runbook detail page, checklist progress, command copy, and helpful vote | S4 | inline | done | ddac7da |
| T4 | Fase 4: Admin Demo login, dashboard, and reactive step editor | S5 | inline | done | d2ddcc7 |
| T5 | Fase 5: Firebase Auth, Firestore repository, firestore.rules, and emulator tests | S6 | inline | done | ba0428a, 091775f |
| T6 | Fase 6: Netlify security headers, production build verification, and deploy prep | S6 | inline | done | eeb93fd |

## Log
- L1: User approved warm editorial design and authorized start + Git initialization ("empecemos y si inicia git").
- L2: Completed Fase 0 (`a5c3fe5`) and Fase 1 (`052daf7`); 23/23 headless unit tests and production build passed.
- L3: Completed Fase 2 (`ab7ef43`) and Fase 3 (`ddac7da`); 30/30 headless unit tests and production build (`276.63 kB` initial + lazy chunks) passed.
- L4: Completed Fase 4 (`d2ddcc7`); 36/36 headless unit tests and production build (`283.00 kB` initial + lazy admin chunks) passed.
- L5: Provisioned Firebase project `runbook-kb-soberon` (`STANDARD` Firestore `(default)` in `us-east1`), authored `firestore.rules` via `firestore-rules-author`, deployed rules & indexes, and updated environment configs (`ba0428a`).
- L6: Completed Fase 5B (`091775f`): installed `firebase` + `@firebase/rules-unit-testing`, implemented `FirebaseService`, `FirebaseAuthAdapter`, `FirestoreRunbookRepository`, updated Admin/Catalog UI, passed 44/44 Karma specs, 7/7 Firestore emulator rules tests, and production build (`499.41 kB` initial).
- L7: Completed Fase 6 (`eeb93fd`): hardened HTTP security & CSP headers in `netlify.toml`, updated `README.md`, and verified final build (`499.41 kB` initial), 44/44 Karma specs, and 7/7 Firestore emulator rules tests.
