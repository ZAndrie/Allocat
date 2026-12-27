# 01 — Tech Stack, Environment & Constraints

## 1. Approved Architecture Overview

PocketPace uses a **Decoupled Local-First PWA + Headless REST API** architecture:

```text
┌──────────────────────────────────────────────────────────┐
│  FRONTEND: React + Vite + TypeScript + Tailwind (PWA)    │
│  ├── /        Mobile-First Offline Finance Companion     │
│  ├── src/core/ Pure TS Engine (Math, Splits, Zod, Tests) │
│  └── Dexie.js (IndexedDB) — Primary Local-First Storage  │
└──────────────────────────┬───────────────────────────────┘
                           │ Optional Background Sync (HTTPS JSON)
                           │ Laravel Sanctum Bearer Token
                           ▼
┌──────────────────────────────────────────────────────────┐
│  BACKEND (Phase 4): Laravel 12 Headless REST API         │
│  ├── /api/v1/auth/*      Sanctum Registration / Login    │
│  ├── /api/v1/sync/*      Delta Push & Pull Endpoints     │
│  ├── /api/v1/receipts/*  Receipt Photo Storage (R2/S3)   │
│  ├── /api/v1/shared/*    Read-Only Shared Pot Web Links  │
│  └── Database: SQLite (Local Dev) → Neon Postgres (Prod) │
└──────────────────────────────────────────────────────────┘
                           ▲
                           │ Reuses the EXACT same /api/v1/* API
┌──────────────────────────┴───────────────────────────────┐
│  FUTURE ANDROID APP (Phase 5)                            │
│  Option A: Capacitor wrapping React/Vite PWA             │
│  Option B: React Native / Expo reusing src/core/ + API   │
└──────────────────────────────────────────────────────────┘
```

---

## 2. Locked-In Tech Stack

### Frontend (`frontend/`) — Built First
| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Build Tool** | **Vite** | Instant dev startup (~1–2 s) and low RAM (~150–250 MB) on 8 GB RAM / HDD hardware; clean static bundle output. |
| **UI Framework** | **React 19 + TypeScript (strict)** | Industry-standard component ecosystem; strict types protect financial calculations. |
| **Routing** | **React Router** | Serves the mobile-first PocketPace app directly at `/` (bottom-tab views & setup). Marketing/download web page is deferred until Phase 5 Android distribution. |
| **Styling & Icons** | **Tailwind CSS + Lucide React** | Desktop-first responsive Web Application layout (left sidebar, multi-column grids, centered dialogs, full ledger table) that also adapts gracefully to smaller screens. |
| **Offline Local DB** | **Dexie.js (`dexie` + `dexie-react-hooks`)** | Native browser IndexedDB wrapper with ACID transactions, versioned migrations, reactive live queries (`useLiveQuery`), and large offline capacity (including compressed receipt blobs). |
| **PWA Support** | **`vite-plugin-pwa`** | Generates Web App Manifest + offline Service Worker so students can install PocketPace to Android Home Screen ("Add to Home Screen") and use it with zero mobile data. |
| **Validation & Testing** | **Zod + Vitest** | Runtime schema validation for imports/sync + fast unit tests for all financial formulas in `src/core/`. |
| **Charts & Visuals** | **Custom SVG + Recharts** | Custom zero-dependency SVG for the Daily Safe-to-Spend Gauge and Milestone Jars; Recharts for Burn-Rate & Category Breakdown charts. |
| **Exports** | **Browser Blob Download + Print CSS** | 1-tap local JSON backup/restore, CSV ledger export, and clean printable PDF reports for Shared Group Pots. |

### Backend (`backend/`) — Built After Offline-First Frontend MVP
| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Framework** | **Laravel 12 (PHP 8.4)** | Mature REST API framework with Eloquent ORM, FormRequest validation, migrations, queues, and storage abstractions. |
| **Authentication** | **Laravel Sanctum** | Lightweight Bearer token auth that works seamlessly for both SPAs and future Android mobile apps. |
| **Local Dev Database** | **SQLite** | Zero RAM overhead (no MySQL daemon needed during local development). |
| **Production Database** | **Neon (Serverless PostgreSQL)** | Managed Postgres with generous free tier, branching, SSL, and built-in connection pooling. |
| **File Storage (Prod)** | **Cloudflare R2 or S3-compatible** | Offloads compressed Shared Pot receipt photos outside the database and ephemeral app containers. |

---

## 3. Verified Development Machine & Hardware Constraints

Recorded from hardware audit on 2026-12-27:

| Spec / Tool | Measured Value | Operational Rule |
| :--- | :--- | :--- |
| **OS** | Windows 10 Home 64-bit (Build 19045) | Use Windows-compatible paths & scripts. |
| **CPU** | Intel Core i5-6300U @ 2.40 GHz (2C / 4T) | Avoid heavy parallel bundlers/compilers. |
| **RAM** | **7.86 GB total** (~1.6–3 GB free under load) | **Run only one dev server at a time** when possible; do NOT install Docker Desktop or Android Studio. |
| **Storage** | 500 GB mechanical HDD (`C:` 41 GB free, `D:` 361 GB free) | Store project strictly at **`D:\Projects\PocketPace`** — **never inside OneDrive** (OneDrive locks and slows `node_modules` & `vendor/`). |
| **Node.js / npm** | Node `v22.23.4`, npm `10.9.9` | PowerShell `ExecutionPolicy` is `Undefined` (`npm.ps1` blocked); run via `npm.cmd` / `npx.cmd` (or allow `RemoteSigned` for `CurrentUser`). |
| **PHP / Composer** | PHP `8.4.27`, Composer `2.10.3` | Both **`pdo_sqlite`** and **`pdo_pgsql`** extensions are already enabled and verified ready. |
| **Git** | Git `2.56.0` | Ready for version control and CI/CD deployment. |

---

## 4. Hard Architectural Constraints (Do's and Don'ts)

### MUST DO
- **Keep `frontend/src/core/` 100% framework-agnostic**: Only pure TypeScript + Zod. No imports from `react`, `dexie`, `window`, or `localStorage`. This guarantees direct portability to React Native/Expo later.
- **Treat local IndexedDB as the primary read/write store**: Never block UI interactions on network requests.
- **Design every entity with sync metadata from Day 1**: Client-generated UUIDs, integer centavos, UTC ISO timestamps (`created_at`, `updated_at`), and soft deletes (`deleted_at`).
- **Keep frontend dependencies minimal**: Avoid bulky UI component libraries or unnecessary background watchers to preserve fast reloads on HDD hardware and fast mobile loading on campus 4G/data passes.

### MUST NOT DO
- **Do NOT use Inertia.js or server-rendered Blade views** for the app screens—doing so breaks offline-first capability and blocks native mobile reuse.
- **Do NOT duplicate real-time Safe-to-Spend math on the backend**: `src/core/` owns real-time client calculations; Laravel owns auth, structural validation, durable storage, delta sync, and server-side exports/shared links.
- **Do NOT store monetary amounts as `float`, `double`, or JS floating-point pesos**.
- **Do NOT run Docker Desktop or Android Studio emulators** on the current dev machine.
