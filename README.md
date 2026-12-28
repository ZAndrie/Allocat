# Allocat

**Allocat** is a dynamic, customizable, local-first personal finance Web System built for **everyone** (professionals, freelancers, households, students, and shared groups)—with a future-ready headless **Laravel REST API** (SQLite in local dev → **Neon Serverless PostgreSQL** in production) and a portable TypeScript core engine.

## Project Location & Layout

Root directory: `D:\Projects\Allocat` (intentionally stored outside OneDrive for fast HDD performance).

```text
Allocat/
├── docs/                          # Reference architecture, financial rules, schema & Neon prod guide
├── frontend/                      # React + Vite + TypeScript + Tailwind + Dexie (IndexedDB) + PWA
│   └── src/
│       ├── api/                   # Headless Laravel /api/v1 HTTP client, auth, sync, receipts & shared pots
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
│       ├── db/                    # Dexie (IndexedDB) schema, auth, sync engine, repositories, hooks & receipts
│       ├── pages/                 # Route screens grouped by area (barrel: pages/index.ts)
│       │   ├── public/            # LandingPage, SharedPotPublicPage (/shared/:shareToken)
│       │   ├── auth/              # LoginPage, RegisterPage
│       │   ├── onboarding/        # OnboardingPage
│       │   └── workspace/         # DashboardPage, AnalyticsPage, WalletsPage, PlanPage, LedgerPage, SettingsPage
│       ├── styles/                # Global Tailwind theme & editorial motion (index.css)
│       └── main.tsx               # React entry point
└── backend/                       # Laravel 13 Headless REST API + Sanctum (SQLite dev → Neon Postgres prod)
    ├── app/Http/Controllers/Api/V1/  # AuthController, SyncController, ReceiptController, SharedPotPublicController
    ├── app/Http/Requests/Api/V1/     # Auth & Sync FormRequests
    ├── app/Http/Resources/Api/V1/    # UserResource
    ├── app/Models/                   # UUID User + 11 soft-deleted financial Eloquent models
    ├── database/migrations/          # PostgreSQL-safe UUID + bigInteger centavo migrations
    ├── docker/start.sh               # Neon DIRECT_DB_URL migration + pooled runtime entrypoint
    ├── Dockerfile                    # PHP 8.4 Alpine container for Render / Railway / Fly.io
    ├── routes/api.php                # Versioned /api/v1/* endpoints
    └── tests/Feature/Api/V1/         # PHPUnit auth, delta sync, receipts & public shared pot tests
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
- [x] Phase 1: Offline-first React (Vite) PWA MVP
- [x] Phase 2: Retention, Milestone Goals + Live ETA, Bi-Directional Debt Ledger, 9 PM Pocket Sweep, Dual Streaks, Weekly Burn-Rate & 20% Net Savings Rate
- [x] Phase 3: Spending Radar, Isolated Shared Group Pots (contributor checklist, compressed receipt photos, PDF/CSV export) & Monthly Health Digest
- [x] Phase 4: Laravel 13 REST API + Sanctum Auth, Delta Sync, Cloud Receipts, Shareable Group Pot Links & Neon PostgreSQL Docker Deploy Config
- [ ] Phase 5: Native Android packaging (Capacitor or Expo reusing `src/core/` & Laravel API)

## Running Full-Stack Locally

1. **Start Laravel 13 API** (port `8000`, uses local SQLite out of the box):
   ```powershell
   cd backend
   php artisan migrate --seed
   php artisan serve --host=127.0.0.1 --port=8000
   ```
2. **Start Vite Frontend** (port `5173`, automatically proxies `/api/*` to `127.0.0.1:8000`):
   ```powershell
   cd frontend
   npm run dev
   ```

## Deploying Production (Neon PostgreSQL + Render/Railway + Vercel)

1. **Database (Neon Serverless PostgreSQL)**: Create a project at [neon.tech](https://neon.tech) and copy both the **Pooled connection string** (`DB_URL`) and the **Direct connection string** (`DIRECT_DB_URL`).
2. **Backend API (Render, Railway, or Fly.io)**: Deploy the `backend/` folder using `backend/Dockerfile` and set the environment variables from `backend/.env.example`:
   - `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` (run `php artisan key:generate --show`), `APP_URL=https://<your-api-domain>`
   - `DB_CONNECTION=pgsql`, `DB_URL=<neon-pooled-url>`, `DIRECT_DB_URL=<neon-direct-url>`
   - `FRONTEND_URLS=https://allocat-ph.vercel.app`
   - Optional cloud receipt storage: `RECEIPT_DISK=r2` + `R2_*` credentials (defaults to `public` disk)
   - `backend/docker/start.sh` automatically runs `php artisan migrate --force` via `DIRECT_DB_URL` before serving requests on `$PORT`.
3. **Frontend PWA (Vercel)**:
   - **Root Directory**: `frontend` | **Framework Preset**: `Vite` | **Build Command**: `npm run build` | **Output Directory**: `dist`
   - Add environment variable `VITE_API_URL=https://<your-api-domain>` and redeploy — `frontend/vercel.json` handles SPA route rewrites and PWA service-worker cache headers automatically.

## Built-In Demo Account

For exploring all workspace features without creating an account, click **Continue with demo account** on `/login` (or sign in manually with `demo@allocat.ph` / `demo1234`).

You can also register any number of personal accounts via `/register`—each account supports its own currency (`PHP`, `USD`, `EUR`, `GBP`, `SGD`, `AUD`, `JPY`), starter setup, categories, quick-log presets, savings target %, and active modules, with strict per-user isolation in IndexedDB.
