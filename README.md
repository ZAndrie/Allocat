# Allocat

**Allocat** is a dynamic, customizable, local-first personal finance Web System built for **everyone** (professionals, freelancers, households, students, and shared groups)—with a future-ready headless **Laravel REST API** (SQLite in local dev → **Neon Serverless PostgreSQL** in production) and a portable TypeScript core engine.

## Project Location & Layout

Root directory: `D:\Projects\Allocat` (intentionally stored outside OneDrive for fast HDD performance).

```text
Allocat/
├── docs/                          # Reference architecture, financial rules, schema & Neon prod guide
├── frontend/                      # React + Vite + TypeScript + Tailwind + Dexie (IndexedDB) + PWA
│   └── src/
│       ├── api/                   # Headless Laravel /api/v1 HTTP client & Sanctum auth helpers
│       ├── app/                   # App root, router, and shared layouts
│       │   ├── App.tsx
│       │   └── layouts/           # WorkspaceLayout (auth guard, sidebar, mobile nav)
│       ├── components/            # Reusable UI building blocks (barrel: components/index.ts)
│       │   ├── brand/             # AllocatLogo
│       │   ├── charts/            # SafeToSpendGauge, BurnRateChart
│       │   ├── sheets/            # ExpenseSheet, IncomeSheet, InstallAppModal, SharedPotDetailSheet
│       │   └── ui/                # AppIcon & icon helpers
│       ├── context/               # React providers (ToastContext)
│       ├── core/                  # Pure TypeScript financial engine (zero React/DOM imports)
│       │   └── __tests__/         # Vitest unit tests (core.test.ts)
│       ├── db/                    # Dexie (IndexedDB) schema, auth, repositories, hooks & demo seed
│       ├── pages/                 # Route screens grouped by area (barrel: pages/index.ts)
│       │   ├── public/            # LandingPage
│       │   ├── auth/              # LoginPage, RegisterPage
│       │   ├── onboarding/        # OnboardingPage
│       │   └── workspace/         # DashboardPage, AnalyticsPage, WalletsPage, PlanPage, LedgerPage, SettingsPage
│       ├── styles/                # Global Tailwind theme & editorial motion (index.css)
│       └── main.tsx               # React entry point
└── backend/                       # Laravel 13 Headless REST API + Sanctum (SQLite dev → Neon Postgres prod)
    ├── app/Http/Controllers/Api/V1/  # AuthController (/api/v1/auth/*)
    ├── app/Http/Requests/Api/V1/     # RegisterRequest, LoginRequest
    ├── app/Http/Resources/Api/V1/    # UserResource
    ├── app/Models/                   # UUID User model with Sanctum HasApiTokens
    ├── database/migrations/          # PostgreSQL-safe UUID migrations
    ├── routes/api.php                # Versioned /api/v1/* endpoints
    └── tests/Feature/Api/V1/         # PHPUnit auth feature suite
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

## Built-In Demo Account

For exploring all workspace features without creating an account, click **Continue with demo account** on `/login` (or sign in manually with `demo@allocat.ph` / `demo1234`).

You can also register any number of personal accounts via `/register`—each account supports its own currency (`PHP`, `USD`, `EUR`, `GBP`, `SGD`, `AUD`, `JPY`), starter setup, categories, quick-log presets, savings target %, and active modules, with strict per-user isolation in IndexedDB.
