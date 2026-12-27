# 04 — Phased Build Roadmap & SQLite-to-Neon Production Guide

## 1. Approved Build Order

We build **offline-first frontend first**, then add the **Laravel cloud sync API** cleanly on top:

| Stage | Scope | Deliverable |
| :--- | :--- | :--- |
| **Stage 1A** | `frontend/src/core/` + Vitest unit suite | Battle-tested integer-centavo formulas (Two-Stage Safe-to-Spend, Rollover, Split Rules + Guardrails, Cold-Start ETA, Leakage Radar). |
| **Stage 1B** | **Phase 1 MVP (React + Vite + Dexie + PWA)** | Direct app at `/` (no marketing landing page yet): Onboarding wizard, Daily Safe-to-Spend Gauge, 1-Tap Quick-Log Chips + Undo, Rapid Multi-Entry & Split-Inflow Sheet, 11 Campus Categories, Accounts & Buckets, Fixed Obligations ($O_{fixed}$), Local JSON Backup/Restore + CSV Export, Offline PWA installability. |
| **Stage 2** | **Phase 2 — Retention & Gamification** | Visual Milestone Jars + Live ETA, Bi-Directional Debt Ledger, 9:00 PM Pocket Sweep workflow, Dual Streaks (`UNDER_BUDGET` + `NO_SPEND`), Weekly Burn-Rate variance chart & Net Savings Rate meter. |
| **Stage 3** | **Phase 3 — Smart Insights & Group Pots** | On-device Campus Leakage Radar, Isolated Shared / Solicited Group Pots (classmate checklist, compressed local receipt photos, 1-tap printable PDF & CSV ledger export), Semester Health Digest. |
| **Stage 4** | **Backend — Laravel 12 REST API + Sync** | Sanctum auth, PostgreSQL-safe migrations (SQLite locally), `/api/v1/sync/push` & `/pull`, receipt uploads, shareable read-only Shared Pot web links, then migrate production DB to **Neon Serverless PostgreSQL**. |
| **Stage 5** | **Android Distribution (Future)** | Package for Android via **Capacitor** (fastest) or **Expo / React Native** (reusing `src/core/` + Laravel `/api/v1/*`), hosted via GitHub Releases / Google Play and linked from the Landing Page (`/`). |

---

## 2. SQLite (Local Dev) → Neon (Serverless PostgreSQL) Compatibility Rules

Because Laravel runs on **SQLite** during local development and deploys to **Neon PostgreSQL** in production, **all Laravel migrations and Eloquent queries MUST obey these rules**:

### Schema & Migration Rules
1. **Never use native DB `ENUM` columns**:
   - ❌ `$table->enum('bucket_type', [...])`
   - ✅ `$table->string('bucket_type', 24)->index()` + validate with PHP Enums & `FormRequest` rules.
2. **Use UUID primary keys consistently**:
   - ✅ `$table->uuid('id')->primary();` — works identically in SQLite and Neon Postgres and matches client-side Dexie UUIDs.
3. **Use `bigInteger` for all currency centavos**:
   - ✅ `$table->bigInteger('amount_cents');` — exact integer parity across JS/IndexedDB, SQLite, and Neon Postgres.
4. **Use standard Laravel timestamps & soft deletes**:
   - ✅ `$table->timestamp('occurred_at');`, `$table->timestamps();`, `$table->softDeletes();` (always store UTC in Laravel with `'timezone' => 'UTC'` in `config/app.php`).
5. **Avoid SQLite-only or MySQL-only syntax**:
   - ❌ Raw `strftime(...)`, `PRAGMA ...`, `UNSIGNED` assumptions, `ON UPDATE CURRENT_TIMESTAMP`, or `ENUM`.
   - ✅ Use standard Eloquent query builder methods and portable SQL expressions.
6. **Avoid case-sensitive `LIKE` surprises**:
   - SQLite `LIKE` is case-insensitive for ASCII; PostgreSQL `LIKE` is case-sensitive (`ILIKE` does not exist in SQLite).
   - ✅ Compare lowercased values (`WHERE LOWER(name) LIKE ?`) or perform search client-side in Dexie.
7. **Foreign key enforcement**:
   - Keep `DB_FOREIGN_KEYS=true` enabled in SQLite local `.env` so FK constraint bugs are caught locally before Neon Postgres rejects them in production.

---

## 3. Local Dev vs. Neon Production Configuration

### Local Development (`.env` in `backend/`)
```env
APP_ENV=local
APP_TIMEZONE=UTC
DB_CONNECTION=sqlite
DB_FOREIGN_KEYS=true
# Uses backend/database/database.sqlite (zero RAM overhead, no XAMPP daemon required)
```

### Production on Neon PostgreSQL (`.env` in Production)
> **Important Neon Rule**: Neon provides **two** connection strings:
> - **Pooled connection** (hostname includes `-pooler`) → use for **`DB_URL` / runtime traffic** (prevents connection exhaustion under serverless/concurrent requests).
> - **Direct (unpooled) connection** (no `-pooler`) → use when running **`php artisan migrate --force`** (PgBouncer transaction pooling can interfere with DDL/advisory locks during migrations).

```env
APP_ENV=production
APP_DEBUG=false
APP_TIMEZONE=UTC

DB_CONNECTION=pgsql
# Use Neon's POOLED URL for runtime requests:
DB_URL="postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/<dbname>?sslmode=require"
DB_SSLMODE=require
```

*(Verified on dev PC: PHP `8.4.27` already has both `pdo_sqlite` and `pdo_pgsql` enabled, so you can even test Neon connectivity directly from this machine before deploying!)*

---

## 4. Production Launch Checklist (When Ready for Stage 4+)

- [ ] **HTTPS everywhere**: Required for Android PWA installation (`vite-plugin-pwa` Service Worker) and secure Sanctum Bearer tokens.
- [ ] **Strict CORS (`config/cors.php`)**: Whitelist only your production frontend origin (e.g., `https://pocketpace.vercel.app`) — never `*` with credentials.
- [ ] **Run migrations against Neon Direct URL**: `DB_URL="<direct-url>" php artisan migrate --force`.
- [ ] **Receipt storage**: Configure Laravel `FILESYSTEM_DISK=s3` pointed at Cloudflare R2 (or S3) so receipt uploads persist across stateless deploys.
- [ ] **Rate limiting**: Apply Laravel throttle middleware on `/api/v1/auth/*` and `/api/v1/sync/*`.
- [ ] **Automated Neon backups / branch snapshot**: Take a Neon branch snapshot before any major schema migration.
- [ ] **Test full offline → online sync roundtrip**: Log transactions offline in airplane mode on Android Chrome PWA, reconnect, verify zero duplicates and exact centavo parity in Neon.
