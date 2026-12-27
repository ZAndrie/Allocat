# PocketPace

**PocketPace** is a mobile-first, local-first personal finance Progressive Web App (PWA) engineered specifically for college and university student cashflow workflows—with a future-ready headless **Laravel REST API** (SQLite in local dev → **Neon Serverless PostgreSQL** in production) and a portable core engine ready for Android packaging.

## Project Location & Layout

Root directory: `D:\Projects\PocketPace` (intentionally stored outside OneDrive for fast HDD performance).

```text
PocketPace/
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

## Current Status

- [x] Product concept audited & formula/schema gaps resolved
- [x] Tech stack & hardware constraints documented
- [x] Phase 1: Offline-first React (Vite) PWA MVP (direct app at `/`, landing page deferred)
- [x] Phase 2: Retention, Milestone Goals + Live ETA, Bi-Directional Debt Ledger, 9 PM Pocket Sweep, Dual Streaks, Weekly Burn-Rate & 20% Net Savings Rate
- [x] Phase 3: Campus Leakage Radar, Isolated Shared Group Pots (classmate checklist, compressed receipt photos, PDF/CSV export) & Semester Health Digest
- [ ] Phase 4: Laravel REST API + Sanctum Cloud Sync (SQLite dev → Neon PostgreSQL prod)
- [ ] Phase 5: Android packaging (Capacitor or Expo reusing `src/core/` & Laravel API)

## Deploying Frontend PWA to Vercel

1. Push `D:\Projects\PocketPace` to a GitHub repository.
2. Import the repo in **Vercel**:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Deploy — `frontend/vercel.json` handles SPA route rewrites and PWA service-worker cache headers automatically. On Android Chrome, open the Vercel HTTPS URL and tap **Add to Home Screen** to install PocketPace offline.
