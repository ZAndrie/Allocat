# Allocat

**Allocat** is a dynamic, customizable, local-first personal finance Web System built for **everyone** (professionals, freelancers, households, students, and shared groups)—with a future-ready headless **Laravel REST API** (SQLite in local dev → **Neon Serverless PostgreSQL** in production) and a portable TypeScript core engine.

## Project Location & Layout

Root directory: `D:\Projects\Allocat` (intentionally stored outside OneDrive for fast HDD performance).

```text
Allocat/
├── docker-compose.yml             # Full-stack Docker setup (PostgreSQL 16 + Laravel 13 + Nginx React PWA)
├── docker-compose.dev.yml         # Hot-reload Docker override (Vite + live Laravel bind mounts)
├── docker-compose.scale.yml       # Load-balanced 2-replica backend overlay behind Nginx least_conn
├── .env.docker.example            # Optional Docker Compose environment overrides
├── docs/                          # Reference architecture, financial rules, schema & Neon prod guide
├── frontend/                      # React + Vite + TypeScript + Tailwind + Dexie (IndexedDB) + PWA
│   ├── Dockerfile                 # Multi-stage Node 22 builder → Nginx 1.27 Alpine SPA/proxy runtime
│   ├── docker/nginx.conf          # SPA routing, PWA cache headers & /api + /storage reverse proxy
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
    ├── docker/start.sh               # DB readiness wait, Neon DIRECT_DB_URL migration & startup script
    ├── Dockerfile                    # PHP 8.4 Alpine container with PostgreSQL/SQLite/GD & healthcheck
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
6. [Neon PostgreSQL + Microsoft Azure + Vercel Deployment Guide](docs/05-azure-neon-deployment.md)
7. [Labeled GitHub Push & Release Changelog](CHANGELOG.md)

## Current Status

- [x] Product concept audited & formula/schema gaps resolved
- [x] Tech stack & hardware constraints documented
- [x] Phase 1: Offline-first React (Vite) PWA MVP
- [x] Phase 2: Retention, Milestone Goals + Live ETA, Bi-Directional Debt Ledger, 9 PM Pocket Sweep, Dual Streaks, Weekly Burn-Rate & 20% Net Savings Rate
- [x] Phase 3: Spending Radar, Isolated Shared Group Pots (contributor checklist, compressed receipt photos, PDF/CSV export) & Monthly Health Digest
- [x] Phase 4: Laravel 13 REST API + Sanctum Auth, Delta Sync, Cloud Receipts, Shareable Group Pot Links & Neon PostgreSQL Docker Deploy Config
- [ ] Phase 5: Native Android packaging (Capacitor or Expo reusing `src/core/` & Laravel API)

## Running with Docker (Full System)

Run the entire stack (**PostgreSQL 16 + Laravel 13 API + Nginx React PWA**) with one command:

```powershell
# Production-like local stack → open http://localhost:8080 (API at http://localhost:8000)
docker compose up --build

# Load-balanced 2-replica API mode (requires APP_KEY in root .env) → http://localhost:8080
docker compose -f docker-compose.yml -f docker-compose.scale.yml up --build

# Or hot-reload development mode → open http://localhost:5173
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

# Stop and keep database/receipt volumes
docker compose down
```

*(Optional: copy `.env.docker.example` to `.env` at the repo root to customize ports, set a persistent `APP_KEY`, or point Docker at an external Neon PostgreSQL database.)*

## Running Full-Stack Locally (Without Docker)

1. **Start Laravel 13 API** (port `8000`, uses local SQLite out of the box):
   ```powershell
   cd backend
   php artisan migrate --seed
   php artisan serve --host=127.0.0.1 --port=8000
   ```
2. **Start Vite Frontend** (port `5173`, automatically proxies `/api/*` and `/storage/*` to `127.0.0.1:8000`):
   ```powershell
   cd frontend
   npm run dev
   ```

## Deploying Production (Neon PostgreSQL + Microsoft Azure + Vercel)

See the complete step-by-step guide in [docs/05-azure-neon-deployment.md](docs/05-azure-neon-deployment.md) (including Azure CLI commands, Azure Container Apps, Azure App Service, Azure Blob Storage, and GitHub Actions automation).

1. **Database (Neon Serverless PostgreSQL)**: Create a project at [neon.tech](https://neon.tech) and copy both the **Pooled connection string** (`DB_URL`) and the **Direct connection string** (`DIRECT_DB_URL`).
2. **Backend API (Microsoft Azure Container Apps / App Service, Render, or Railway)**: Deploy the `backend/` folder using `backend/Dockerfile` (**FrankenPHP + PHP 8.4**) and set the environment variables from `backend/.env.example`:
   - `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` (run `php artisan key:generate --show`), `APP_URL=https://<your-api-domain>`
   - `DB_CONNECTION=pgsql`, `DB_URL=<neon-pooled-url>`, `DIRECT_DB_URL=<neon-direct-url>`, `DB_SSLMODE=require`
   - `FRONTEND_URLS=https://allocat-ph.vercel.app`
   - Permanent receipt storage: **Azure Blob Storage** (`RECEIPT_DISK=azure` + `AZURE_STORAGE_*`) or **Cloudflare R2 / S3** (`RECEIPT_DISK=s3` + `AWS_*`)
   - `backend/docker/start.sh` automatically supports `PORT` & Azure's `WEBSITES_PORT` and runs `php artisan migrate --force` via `DIRECT_DB_URL` before starting FrankenPHP.
3. **Frontend PWA (Vercel)**:
   - **Root Directory**: `frontend` | **Framework Preset**: `Vite` | **Build Command**: `npm run build` | **Output Directory**: `dist`
   - Add environment variable `VITE_API_URL=https://<your-api-domain>` and redeploy — `frontend/vercel.json` handles SPA route rewrites and PWA service-worker cache headers automatically.

## Built-In Demo Account

For exploring all workspace features without creating an account, click **Continue with demo account** on `/login` (or sign in manually with `demo@allocat.ph` / `demo1234`).

You can also register any number of personal accounts via `/register`—each account supports its own currency (`PHP`, `USD`, `EUR`, `GBP`, `SGD`, `AUD`, `JPY`), starter setup, categories, quick-log presets, savings target %, and active modules, with strict per-user isolation in IndexedDB.
