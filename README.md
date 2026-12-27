# Allocat

**Allocat** is a mobile-first, local-first personal finance Progressive Web App (PWA) engineered specifically for college and university student cashflow workflows—with a future-ready headless **Laravel REST API** (SQLite in local dev → **Neon Serverless PostgreSQL** in production) and a portable core engine ready for Android packaging.

## Project Location & Layout

Root directory: `D:\Projects\Allocat` (intentionally stored outside OneDrive for fast HDD performance).

```text
Allocat/
├── docs/                  # Reference architecture, financial rules, schema & Neon prod guide
├── frontend/              # React + Vite + TypeScript + Tailwind + Dexie (IndexedDB) + PWA
│   └── src/core/          # Pure TypeScript financial engine (portable to future Android apps)
└── backend/               # Laravel REST API + Sanctum (added after offline-first MVP)
```

## Reference Documentation

Read these before making architectural, schema, or production changes:

1. [Documentation Index & Quick Rules](docs/README.md)
2. [Tech Stack, Environment & Constraints](docs/01-tech-stack-and-constraints.md)
3. [Financial Rules, Formulas & Feature Constraints](docs/02-financial-rules-and-formulas.md)
4. [Data Schema, Ledger Invariants & Sync Contract](docs/03-data-schema-and-sync.md)
5. [Build Roadmap & SQLite-to-Neon Production Guide](docs/04-roadmap-and-neon-production.md)
6. [Labeled GitHub Push & Release Changelog](CHANGELOG.md)

## Current Status

- [x] Product concept audited & formula/schema gaps resolved
- [x] Tech stack & hardware constraints documented
- [x] Phase 1: Offline-first React (Vite) PWA MVP (direct app at `/`, landing page deferred)
- [x] Phase 2: Retention, Milestone Goals + Live ETA, Bi-Directional Debt Ledger, 9 PM Pocket Sweep, Dual Streaks, Weekly Burn-Rate & 20% Net Savings Rate
- [x] Phase 3: Campus Leakage Radar, Isolated Shared Group Pots (classmate checklist, compressed receipt photos, PDF/CSV export) & Semester Health Digest
- [ ] Phase 4: Laravel REST API + Sanctum Cloud Sync (SQLite dev → Neon PostgreSQL prod)
- [ ] Phase 5: Android packaging (Capacitor or Expo reusing `src/core/` & Laravel API)

## Deploying Frontend PWA to Vercel

1. Push `D:\Projects\Allocat` to a GitHub repository.
2. Import the repo in **Vercel**:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Deploy — `frontend/vercel.json` handles SPA route rewrites and PWA service-worker cache headers automatically.

## Built-In Demo Testing Account

For testing all system features without creating a new account, sign in on `/login` (or click **1-Click Demo Login** on the Homepage) using:

- **Email**: `demo@allocat.ph`
- **Password**: `demo1234`

You can also register any number of fresh personal accounts via `/register`—each account can customize its own currency (`PHP`, `USD`, `EUR`, `GBP`, `SGD`, `AUD`, `JPY`), tracker preset, categories, quick-log chips, savings benchmark %, and active modules, with strict per-user isolation in IndexedDB.
