# Changelog — Allocat GitHub Push & Release Labels

All notable pushes to `main` on [`ZAndrie/Allocat`](https://github.com/ZAndrie/Allocat) are tracked below with matching annotated Git tags.

---

## Backend Integration & Continuation Tracker (Active Plan)

> **Rule going forward**: Every frontend feature or change that persists user data, authentication state, receipts, or shared group pots must have a matching Laravel 13 `/api/v1/*` contract, PostgreSQL-safe migration, automated PHPUnit test, and frontend sync/API wiring—tracked and checked off below on every push.

### Current Frontend ↔ Backend Connection Status (Updated 2026-12-28)
| Frontend Area | Primary Files | Backend Status | Current Behavior & Notes |
| :--- | :--- | :--- | :--- |
| **Sign Up** | `pages/auth/RegisterPage.tsx`, `db/auth.ts`, `api/authApi.ts` | **Connected** | Calls `POST /api/v1/auth/register` (Sanctum Bearer token + UUID user), then pulls initial snapshot via `/api/v1/sync/pull`; falls back to local Dexie if offline. |
| **Sign In & Demo** | `pages/auth/LoginPage.tsx`, `db/auth.ts`, `api/authApi.ts` | **Connected** | Calls `POST /api/v1/auth/login` and `POST /api/v1/auth/demo`, then runs full sync pull to hydrate cross-device records; falls back locally if offline. |
| **Sign Out** | `app/layouts/WorkspaceLayout.tsx`, `pages/workspace/SettingsPage.tsx`, `db/auth.ts` | **Connected** | Calls `POST /api/v1/auth/logout` to revoke active Sanctum Bearer token, then clears Dexie session. |
| **Session Verification** | `db/hooks.ts`, `db/auth.ts`, `api/authApi.ts` | **Connected** | Calls `GET /api/v1/auth/me` on app boot (`verifyRemoteSession()`), refreshes profile metadata, handles expired `401` tokens gracefully, and triggers delta sync on boot & reconnect. |
| **Onboarding Setup** | `pages/onboarding/OnboardingPage.tsx`, `db/repository.ts`, `db/sync.ts` | **Connected** | Saves locally to Dexie and queues all starter `accounts`, `buckets`, `categories`, `quick_log_presets`, `split_rules`, and `user_profile` rows into `syncOutbox` → pushed atomically via `POST /api/v1/sync/push`. |
| **Dashboard & Logging** | `pages/workspace/DashboardPage.tsx`, `components/sheets/ExpenseSheet.tsx`, `IncomeSheet.tsx` | **Connected** | Writes instantaneously to Dexie, queues mutated `transactions`, `accounts`, `buckets`, `streaks`, and `user_profile` rows, and auto-syncs after a 1.2s debounce via `POST /api/v1/sync/push`. |
| **Wallets, Goals & Shared Pots** | `pages/workspace/WalletsPage.tsx`, `components/sheets/SharedPotDetailSheet.tsx`, `pages/public/SharedPotPublicPage.tsx` | **Connected** | Syncs `accounts`, `buckets`, and `shared_pot_contributors` across devices, generates share links via `POST /api/v1/shared-pots/{bucketId}/share-link`, and serves public read-only views at `/shared/:shareToken` via `GET /api/v1/public/shared-pots/{shareToken}`. |
| **Plan, Bills & Debts** | `pages/workspace/PlanPage.tsx`, `db/repository.ts`, `db/sync.ts` | **Connected** | Syncs `split_rules`, `fixed_obligations`, and `debts` bidirectionally with UTC Last-Write-Wins conflict resolution and soft-delete propagation. |
| **Ledger & Analytics** | `pages/workspace/LedgerPage.tsx`, `AnalyticsPage.tsx` | **Connected** | Reads local Dexie (computed via `src/core/`), automatically reflecting cross-device transactions pulled from `GET /api/v1/sync/pull?since=`. |
| **Receipts & Attachments** | `db/receipts.ts`, `api/receiptsApi.ts`, `components/sheets/SharedPotDetailSheet.tsx` | **Connected** | Compresses receipt images locally in `db.receiptBlobs` and uploads online via `POST /api/v1/receipts` (local `public` disk in dev → Cloudflare R2 / S3 in prod) storing `receipt_remote_url`. |
| **Settings & Account Security** | `pages/workspace/SettingsPage.tsx`, `db/auth.ts`, `api/authApi.ts` | **Connected** | Supports live manual **Sync now** (`pending` counter), profile sync (`PATCH /api/v1/auth/profile`), password updates (`PUT /api/v1/auth/password`), and account deletion (`DELETE /api/v1/auth/account`). |
| **Production API Wiring** | `backend/Dockerfile`, `backend/docker/start.sh`, `backend/.env.example`, `frontend/.env.example` | **Deploy-Ready** | Docker image, Neon PostgreSQL direct-vs-pooled migration entrypoint, and env templates are built and E2E-tested; awaiting user's cloud Neon + Render/Railway + Vercel `VITE_API_URL` setup. |

### Required Backend Continuation Backlog (Ordered Steps)
- [x] **Step B1 — Session Bootstrap & Profile Sync**: Implemented `GET /api/v1/auth/me` boot verification, `PATCH /api/v1/auth/profile`, `PUT /api/v1/auth/password`, and `DELETE /api/v1/auth/account` across Laravel & frontend Settings.
- [x] **Step B2 — Core Financial Migrations & Eloquent Models**: Created PostgreSQL-safe UUID migrations (`bigInteger` centavos, string enums, soft deletes, `(user_id, updated_at)` composite indexes) and 11 Eloquent models (`Account`, `Bucket`, `Category`, `Debt`, `Transaction`, `SplitRule`, `QuickLogPreset`, `FixedObligation`, `Streak`, `DailySnapshot`, `SharedPotContributor`).
- [x] **Step B3 — Complete `syncOutbox` Queueing + Delta Sync API**: Fixed missing `queueSync()` calls in `frontend/src/db/repository.ts` (including `completeOnboarding` starter records and all balance/profile mutations), built atomic `POST /api/v1/sync/push` & `GET /api/v1/sync/pull?since=`, and added automatic debounced background sync (`frontend/src/db/sync.ts`) on login, boot, reconnect, and local edits.
- [x] **Step B4 — Cloud Receipt Uploads & Shareable Group Pot Links**: Built `POST /api/v1/receipts` (≤1 MB JPEG/PNG/WebP on configurable `RECEIPT_DISK`), `POST /api/v1/shared-pots/{bucketId}/share-link`, unauthenticated `GET /api/v1/public/shared-pots/{shareToken}`, and the editorial `/shared/:shareToken` read-only page (`SharedPotPublicPage.tsx`).
- [x] **Step B5 — Production Deployment Readiness & Full-Stack E2E QA**: Added PHP 8.4 Alpine `backend/Dockerfile`, `backend/.dockerignore`, Neon PgBouncer-safe `backend/docker/start.sh` (`DIRECT_DB_URL` migrations + runtime pooled `DB_URL`), updated `backend/.env.example`, and passed full automated tests + live full-stack browser E2E verification. *(Final cloud activation: connect Neon, deploy `backend/` container, and set `VITE_API_URL` in Vercel.)*

---

## `v1.9.0-production-readiness` — Password Recovery, Email Verification, Cloud Receipt Storage & Crash/Uptime Monitoring (2026-12-31)
- **Summary**: Completed the final three production-launch pillars across Laravel 13, Neon PostgreSQL, and React: self-service password reset & signed email verification, durable cloud receipt storage (`ReceiptStorageService` supporting Azure Blob & S3/R2), and full-stack crash monitoring + deep uptime probes.
- **Highlights**:
  - **Forgot Password & Email Verification (`PasswordResetAndVerificationController.php`, `PasswordResetMail.php`, `VerifyEmailMail.php`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `VerifyEmailPage.tsx`, `LoginPage.tsx`, `SettingsPage.tsx`)**: Anti-enumeration password reset emails (60-minute hashed tokens, automatic revocation of all active Sanctum sessions on reset), 24-hour HMAC-signed email verification links, and verification status/resend control inside Settings.
  - **Cloud Receipt Storage (`ReceiptStorageService.php`, `ReceiptController.php`, `config/filesystems.php`)**: Added structured MIME/cache headers, custom CDN/public URL support for Azure Blob Storage & Cloudflare R2/S3, clean `503` guard when cloud credentials are missing, and live storage persistence telemetry.
  - **Crash Monitoring & Deep Uptime Probes (`2026_12_31_000004_create_system_errors_table.php`, `SystemError.php`, `ObservabilityService.php`, `TelemetryController.php`, `HealthController.php`, `bootstrap/app.php`, `AppErrorBoundary.tsx`, `AdminController.php`, `AdminPage.tsx`)**: Automatic deduplicated 5xx server exception capture + sanitized frontend crash telemetry, optional rate-limited Discord/Slack/Teams `ALERT_WEBHOOK_URL` notifications, `GET /api/v1/health?deep=1` uptime probe (`200`/`503`), and live unresolved error review & resolution inside `/ops` (`35/35` PHPUnit tests, `382` assertions).

---

## `v1.8.1-legal-terms-policy` — Terms of Service, Privacy Policy & Required Registration Consent (2026-12-31)
- **Summary**: Added plain-English Terms of Service (`/terms`) and Privacy Policy (`/privacy`) pages plus an in-page reading modal, required explicit user consent during registration (enforced in both frontend and Laravel API with persisted acceptance timestamp & version), and routed newly registered email accounts straight to `/login` to sign in.
- **Highlights**:
  - **Backend Persistence & Validation (`2026_12_31_000003_add_terms_acceptance_to_users_table.php`, `RegisterRequest.php`, `AuthController.php`, `GoogleAuthController.php`, `User.php`, `UserResource.php`, `AuthTest.php`)**: Added `terms_accepted_at` and `terms_version` columns to `users`, enforced `accepted_terms` validation on `POST /api/v1/auth/register`, and added `auto_login: false` support so newly registered users proceed cleanly to `/login` without minting an unused token (`31/31` PHPUnit tests, `325` assertions).
  - **Public Legal Pages & Registration Consent (`content/legal.ts`, `pages/public/LegalPage.tsx`, `components/legal/LegalDocumentModal.tsx`, `RegisterPage.tsx`, `LoginPage.tsx`, `LandingPage.tsx`, `App.tsx`)**: Created `/terms` and `/privacy` routes, added an in-page modal viewer on `/register` with one-click agreement, disabled registration until accepted, pre-filled `/login` with a confirmation banner after registration, and linked Terms & Privacy in the landing page and login page footers.

---

## `v1.8.0-admin-console` — Hidden Admin Console (`/ops`), User Controls, Global Logs & System Banner (2026-12-31)
- **Summary**: Added a completely hidden, server-enforced Admin Console at `/ops` (zero links anywhere in the public or workspace UI, stealth `404` for non-admins on `/api/v1/admin/*`, and lazy-loaded admin bundle).
- **Highlights**:
  - **Database & Stealth Access (`2026_12_31_000001_add_admin_and_suspension_to_users_table.php`, `2026_12_31_000002_create_admin_actions_and_system_settings_tables.php`, `EnsureAdmin.php`, `User.php`, `UserResource.php`, `config/app.php`)**: Added `is_admin`, `suspended_at`, `suspended_reason`, `admin_actions`, and `system_settings` tables; server-controlled `ADMIN_EMAILS` env allowlist; immediate Sanctum/login suspension blocking; and omitted `is_admin` from non-admin JSON responses.
  - **Admin Operations API (`AdminController.php`, `routes/api.php`, `AdminConsoleTest.php`)**: Added `/api/v1/admin/overview`, `/users`, `suspend`, `reactivate`, `revoke-sessions`, `unlock-login`, `DELETE /users/{id}`, `/security-logs`, `/actions`, `PUT /system/banner`, and `POST /system/prune`.
  - **Hidden `/ops` Console & System Notice Banner (`AdminPage.tsx`, `adminApi.ts`, `App.tsx`, `WorkspaceLayout.tsx`)**: Added 5-tab Admin Console (Overview, Users, Security Logs, Admin Actions, System Controls) plus dismissible workspace announcement banner, Geist self-hosted typography, custom themed scrollbars, and instant cross-tab auto-logout.

---

## `v1.7.0-security-hardening` — Full-Stack Security Hardening (App, Database, Network, Cache & Cookies) (2026-12-30)
- **Summary**: Implemented comprehensive full-stack security hardening covering browser CSP/HSTS headers, password strength & brute-force login lockout, PBKDF2 offline hashing, shared-PC logout cache wipe, active device management & security audit trail, Neon TLS/model/sync database hardening, network/CORS/Caddy limits, private API `no-store` caching, cookie hardening, receipt EXIF sanitization, shared-pot revocation, and zero production dependency vulnerabilities.
- **Highlights**:
  - **Website & Browser Shield (`frontend/vercel.json`, `frontend/vite.config.ts`)**: Added strict `Content-Security-Policy` (allowing Allocat, Azure API, and Google Identity), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Referrer-Policy`, `Permissions-Policy`, and explicit Workbox `NetworkOnly` rules for all `/api/*` and Azure API traffic.
  - **Network, Caching & Cookies (`backend/docker/Caddyfile`, `config/cors.php`, `config/session.php`, `config/sanctum.php`, `AddSecurityHeaders.php`)**: Added 2 MB Caddy `request_body` cap, production-strict CORS origins, encrypted `http_only` + `expire_on_close` + HTTPS-only production cookies, `Cache-Control: no-store, private` on all non-public API endpoints, 24-hour Sanctum hard token expiration, and `allocat_` token prefix for secret scanning.
  - **Database & Sync Hardening (`config/database.php`, `User.php`, `SyncController.php`)**: Defaulted PostgreSQL `sslmode=require` + `PDO::ATTR_TIMEOUT=10`, removed internal/OAuth fields from `User` `$fillable`, added SSRF/private-IP URL filtering and strict centavo/string bounds clamping in `SyncController`.
  - **Passwords, Lockout & Local Privacy (`RegisterRequest.php`, `ChangePasswordRequest.php`, `AuthController.php`, `PasswordStrengthMeter.tsx`, `db/auth.ts`)**: Required 8+ chars with letters & numbers + live strength bar, added 5-attempt progressive login lockout (`429` + `Retry-After`), upgraded local offline hashing to PBKDF2-SHA256 (100k iterations), and wiped local IndexedDB financial tables & receipt blobs on cloud logout/401.
  - **Active Devices & Security Audit Log (`2026_12_30_000003_create_security_events_table.php`, `SecurityEvent.php`, `SecurityController.php`, `SecurityCenterPanel.tsx`)**: Added `/api/v1/security/sessions`, single/all-other session revocation, `/api/v1/security/activity`, and the Settings Security Center panel.
  - **Uploads, Share Links & Dependency Audit (`ReceiptController.php`, `SharedPotPublicController.php`, `SharedPotDetailSheet.tsx`, `composer.lock`, `package-lock.json`)**: Added `getimagesize` + GD re-encoding EXIF strip, `DELETE /api/v1/shared-pots/{bucketId}/share-link` + archived-pot hiding, patched `egulias/email-validator`, `league/commonmark`, and `zod` to **0** production advisories, and expanded `SecurityHardeningTest.php` (`27/27` PHPUnit tests, `266` assertions).

---

## `v1.6.1-zero-mock-data` — Complete Demo & Mock Data Removal + UI Polish (2026-12-30)
- **Summary**: Removed all remaining demo-account endpoints, seeders, and pre-populated sample quick-log amounts across frontend and backend so real users start from a completely clean slate.
- **Highlights**:
  - **Backend Demo Removal (`routes/api.php`, `AuthController.php`, `DatabaseSeeder.php`, `config/app.php`, `.env.example`, `docker/start.sh`, `2026_12_30_000002_remove_demo_account_data.php`)**: Removed `POST /api/v1/auth/demo`, emptied `DatabaseSeeder`, removed `DEMO_AUTH_ENABLED` / `RUN_SEED`, and added a one-way cleanup migration to purge any legacy `demo@allocat.ph` (`is_demo = true`) user rows.
  - **Clean User Onboarding (`db/repository.ts`, `db/auth.ts`)**: Stopped pre-seeding sample `QuickLogPreset` amounts on onboarding and removed legacy built-in demo account guards.
  - **Archive & Header Refinement (`ArchiveTrashPage.tsx`, `LedgerPage.tsx`, `WorkspaceLayout.tsx`)**: Split Archive & Trash into dedicated `/archive` route separate from Transactions, renamed *Delete Forever* to *Delete permanently*, and removed the redundant top header search bar.

---

## `v1.6.0-archive-and-trash` — Archive Storage & Soft-Delete / Trash / Hard-Delete Lifecycle (2026-12-30)
- **Summary**: Added full-stack Archive storage for old or completed records plus a dedicated Trash tab supporting soft-delete, restore, individual hard-delete, and Empty Trash across both local Dexie IndexedDB and Neon PostgreSQL.
- **Highlights**:
  - **Database & Sync Hard-Delete API (`2026_12_30_000001_add_archived_at_to_financial_tables.php`, `SyncController.php`, `routes/api.php`, `ArchiveAndTrashTest.php`)**: Added `archived_at` columns across 6 financial tables (`accounts`, `buckets`, `categories`, `transactions`, `fixed_obligations`, `debts`), wired `archived_at` delta sync + `?include_trashed=1`, and built `POST /api/v1/sync/hard-delete` (strictly enforcing server-side that only already-trashed rows owned by the authenticated user can be permanently deleted).
  - **Frontend Archive & Trash Engine (`core/types.ts`, `db/hooks.ts`, `db/repository.ts`, `api/syncApi.ts`)**: Added `archiveEntity`, `unarchiveEntity`, `archiveOldTransactions(90)`, `softDeleteEntity`, `restoreFromTrash` (with balance reconciliation), `hardDeleteFromTrash`, and `emptyTrash`.
  - **Archive & Trash UI (`LedgerPage.tsx`, `WalletsPage.tsx`, `WorkspaceLayout.tsx`)**: Added **Transactions / Archive / Trash** tabs on `/ledger` (with entity filters, 1-click *Archive older than 90 days*, *Restore*, *Delete Forever*, and *Empty Trash* confirmations), inline Archive buttons on Wallets and Transactions, and a quick **Archive & Trash** sidebar link with live Trash badge.

---

## `v1.5.4-wallet-and-category-tabs` — Direct Wallet & Category Management Tabs (2026-12-30)
- **Summary**: Added direct edit, set-primary, balance adjustment, and delete controls right on every wallet card, plus a dedicated **Categories** tab inside `WalletsPage` so users can manage both wallets and spending categories in one place without going to Settings.
- **Highlights**:
  - **Wallet & Category Sync-Safe CRUD (`db/repository.ts`)**: Added `updateAccount()`, `deleteAccount()` (with last-wallet guard, automatic Primary promotion, and balanced bucket adjustment), and `updateCategory()`, queueing all mutations cleanly to `syncOutbox`.
  - **Dedicated Wallets & Categories Tabs (`WalletsPage.tsx`)**: Added always-visible **Wallets & Goals** and **Categories** tabs (alongside **Shared Pots** when enabled), inline Edit/Delete actions on every wallet and category card, group filter pills, icon picker modal, and `ConfirmDialog` confirmations.

---

## `v1.5.3-sync-integrity-and-neon-pooling` — Full-Stack Sync Reset, Duplicate Guard & Neon PgBouncer Safety (2026-12-30)
- **Summary**: Fixed duplicate wallet/bucket creation after resets or fresh-device logins, merged missing/deleted spending categories into a single `Uncategorized` row, preserved Google account metadata on sync pull, added request timeouts, and enabled `PDO::ATTR_EMULATE_PREPARES` for Neon PgBouncer pooling.
- **Highlights**:
  - **True Cloud + Local Reset (`SyncController::reset`, `POST /api/v1/sync/reset`, `syncApi.ts`, `repository.ts`)**: Clicking **Settings → Reset My Budget Data** now soft-deletes all financial rows on Neon PostgreSQL as well as local IndexedDB and resets `onboarding_completed = false` so old wallets/transactions never reappear on subsequent syncs.
  - **Prevent Duplicate Starter Wallets on Fresh Sign-In (`db/auth.ts`, `db/sync.ts`)**: Awaited initial `syncNow({ forceFullPull: true })` when signing in on a browser with no local `userProfile` yet, preserved `google_linked`/`google_email`/`avatar_url`/`has_password` during sync pulls, cleared `syncOutbox` on logout for shared-browser isolation, and cleaned up idle/tab markers on `401`.
  - **Clean `"Uncategorized"` Spending Breakdown & UX Polish (`core/analytics.ts`, `api/client.ts`, `api/googleApi.ts`, `GoogleSyncPanel.tsx`, `index.html`)**: Collapsed all transactions pointing to deleted/missing categories into one `Uncategorized` row (verified by Vitest), added 25s `AbortController` timeouts to API requests, removed hosting provider names (`Vercel`/`Azure`) from end-user error banners, and updated text selection highlight to Emerald.
  - **Neon PgBouncer Safety & Schema Alignment (`config/database.php`, `SyncController.php`)**: Enabled `PDO::ATTR_EMULATE_PREPARES` by default for `pgsql` pooled connections (`DB_EMULATE_PREPARES=true`) and aligned `receipt_remote_url` max length to `500` chars.

---

## `v1.5.2-backend-production-hardening` — Production Backend Audit & Security Hardening (2026-12-29)
- **Summary**: Completed a full backend security, logic, and API audit and applied 8 production-readiness hardening improvements with automated PHPUnit regression tests (`SecurityHardeningTest.php`).
- **Highlights**:
  - **Production Demo Gate & Session Hygiene (`config/app.php`, `AuthController.php`, `GoogleAuthController.php`, `User.php`, `routes/api.php`)**: Disabled `POST /api/v1/auth/demo` by default (`DEMO_AUTH_ENABLED=false`), revoked all other device Sanctum tokens upon password change (OWASP best practice), added opportunistic pruning of expired idle tokens on login, and added rate limits to `/auth/profile`, `/auth/password`, `/auth/account`, `/google/connect`, `/google/disconnect`, and `/shared-pots/{id}/share-link`.
  - **Sync & Query Hardening (`SyncController.php`, `TransactionController.php`, `SharedPotPublicController.php`, `ReceiptController.php`)**: Removed client-writable `share_token` from bucket sync, enforced `http(s)://` URL sanitization on `receipt_remote_url`, enforced cross-user bucket ownership on `shared_pot_contributors`, sanitized `user_profile` sync enums/ranges, validated UUID query/route parameters to prevent PostgreSQL `500` errors, escaped `LIKE` wildcards, and switched receipt file extensions to MIME-derived `$file->extension()`.
  - **Security Headers, CORS Caching & Zero Closure Routes (`AddSecurityHeaders.php`, `bootstrap/app.php`, `Caddyfile`, `cors.php`, `HealthController.php`, `RootController.php`, `routes/web.php`)**: Added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies`, and HTTPS `HSTS`, stripped Caddy `Server`/`X-Powered-By` headers, cached CORS preflights for 24h (`max_age: 86400`), hid exact Laravel version in production health checks, and eliminated the last closure route.

---

## `v1.5.1-google-auth-fastpath` — Faster Google Sign-In Without Weakening Security (2026-12-29)
- **Summary**: Reduced Google Sign-In latency by preloading the official Google Identity Services script on auth pages and reading strictly validated OIDC `id_token` claims directly from Google's TLS token-exchange response (per OpenID Connect Core 1.0 §3.1.3.7).
- **Highlights**:
  - **OIDC-Compliant Fast Path (`GoogleWorkspaceService.php`, `GoogleAuthController.php`, `GoogleSyncController.php`)**: Eliminates the redundant second HTTPS round-trip to Google's `userinfo` endpoint after server-to-server code exchange by strictly validating `iss`, `aud`, `exp`, `sub`, and `email_verified === true` on the TLS-fetched `id_token` (with automatic fallback to `userinfo`); client-supplied `credential` tokens continue to require remote `tokeninfo` signature verification.
  - **Silent Script Preload (`googleApi.ts`, `LoginPage.tsx`, `RegisterPage.tsx`)**: Preloads `accounts.google.com/gsi/client` silently when `/login` or `/register` mounts (no auto-prompts or side effects) so the Google account chooser opens instantaneously on click.
  - **Security Test Coverage (`GoogleAuthAndSyncTest.php`)**: Added PHPUnit verification proving direct TLS code exchange skips `userinfo` while client-supplied credentials always undergo remote `tokeninfo` verification.

---

## `v1.5.0-google-auth-and-sync` — Google Account Auth & Google Workspace Sync (2026-12-29)
- **Summary**: Added full-stack Google Account Sign-In/Sign-Up (with automatic cross-device sync and email account linking) plus Google Workspace Sync for Google Drive JSON backups, Google Sheets 3-tab ledgers, and Google Calendar bill reminders.
- **Highlights**:
  - **Database & Security (`2026_12_29_000001_add_google_auth_and_sync_columns.php`, `User.php`, `FixedObligation.php`)**: Added `google_id`, `google_email`, `avatar_url`, `auth_provider`, `has_password`, encrypted `google_access_token` / `google_refresh_token`, `google_scopes`, `google_drive_file_id`, `google_sheet_id`, `google_last_synced_at`, and `google_calendar_event_id` (for idempotent bill reminders).
  - **Google Auth & Workspace API (`GoogleWorkspaceService.php`, `GoogleAuthController.php`, `GoogleSyncController.php`, `routes/api.php`)**: Implemented `POST /api/v1/auth/google`, `GET /api/v1/google/status`, `POST /api/v1/google/connect`, `POST /api/v1/google/disconnect`, and `POST /api/v1/google/sync/{drive,sheets,calendar,all}` with automatic OAuth token refresh and full PHPUnit coverage (`GoogleAuthAndSyncTest.php`).
  - **Frontend Google Sign-In & Settings Sync (`googleApi.ts`, `GoogleAuthButton.tsx`, `GoogleSyncPanel.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`, `SettingsPage.tsx`)**: Added editorial **"Continue with Google"** buttons on Sign In and Create Account, Google-first password setup support, and one-click Drive / Sheets / Calendar sync cards under **Settings → Sync & Backup**.

---

## `v1.4.4-cold-start-warmup` — Faster Sign-In & Cold-Start Optimization (2026-12-29)
- **Summary**: Minimized perceived login delay on Azure Container Apps (scale-to-zero) and Neon Serverless PostgreSQL by pre-warming the API + database in the background while users view the homepage or type credentials, and trimming redundant PHP CLI boots from container startup.
- **Highlights**:
  - **Health Warm-Up Endpoint (`HealthController.php`, `routes/api.php`, `AuthTest.php`)**: Converted `/api/v1/health` into an invokable controller (100% compatible with `php artisan route:cache` / `optimize`) and added `?warm=1` (`SELECT 1`) to wake Neon PostgreSQL alongside the Azure container.
  - **Faster Container Cold Boot (`Dockerfile`, `docker/start.sh`)**: Pre-created the `public/storage` symlink at Docker build time and consolidated `config:cache` + `route:cache` into a single `php artisan optimize` call, eliminating two redundant PHP CLI startups on every wake-up.
  - **Silent Frontend Pre-Warm & Status Feedback (`api/client.ts`, `LandingPage.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`)**: Added a throttled fire-and-forget `warmUpApi()` ping on mount so the server wakes before the user clicks **Sign in**, plus a gentle `"Waking up server..."` button label if a cold request exceeds 3 seconds.

---

## `v1.4.3-exit-auto-logout` — Automatic Logout on Website Exit / PC Shutdown (2026-12-29)
- **Summary**: Bound authenticated sessions to the active browser session so closing the website, closing the browser, or shutting down the PC automatically ends the session before any workspace screen can render on return.
- **Highlights**:
  - **Session-Bound Tab Markers (`db/auth.ts`, `db/hooks.ts`)**: Added `enforceBrowserSessionOnBoot()` using per-tab `sessionStorage` markers (`allocat_tab_session_user` and `allocat_tab_alive_at`) checked before `useAllocatState()` finishes loading.
  - **Handles PC Shutdown & Chrome Tab Restore**: Even if the browser has *"Continue where you left off"* enabled and restores `sessionStorage` after a PC shutdown, a stale `allocat_tab_alive_at` gap (> 20s) or 10-minute idle expiry immediately revokes the Sanctum token and clears the local Dexie session before `/dashboard` can render.
  - **Seamless Refresh & Multi-Tab Support**: Normal in-tab refreshes (`F5`, `Ctrl+R`, and stale-chunk auto-reloads) stay signed in, and a `BroadcastChannel` (`allocat_session_channel`) lets sibling tabs share an active session while logging out all tabs together on sign-out.

---

## `v1.4.2-stale-chunk-recovery` — Permanent Stale-Chunk & PWA Cache Recovery (2026-12-29)
- **Summary**: Eliminated blank white screens after fresh Vercel deployments caused by stale cached `index.html` / PWA chunks requesting deleted hashed JS/CSS assets.
- **Highlights**:
  - **Vercel Cache Headers (`frontend/vercel.json`)**: Enforced `Cache-Control: public, max-age=0, must-revalidate` for `/index.html` and non-asset routes while keeping immutable long-term caching on hashed `/assets/*` bundles.
  - **Workbox PWA Hardening (`frontend/vite.config.ts`)**: Enabled `cleanupOutdatedCaches: true`, `clientsClaim: true`, `skipWaiting: true`, and `navigateFallbackDenylist: [/^\/api\//, /^\/assets\//]` so outdated precaches are evicted cleanly and missing assets never fall back to HTML.
  - **Automatic Chunk Recovery & Error Boundary (`chunkRecovery.ts`, `AppErrorBoundary.tsx`, `main.tsx`, `App.tsx`)**: Added Vite's `vite:preloadError` listener, `lazyWithRetry()` around every code-split route with a 15-second loop guard, and a top-level `AppErrorBoundary` so stale chunks seamlessly reload once to pull the newest build.

---

## `v1.4.1-session-lock-idle-timeout` — Workspace Homepage Lock & 10-Minute Idle Auto-Logout (2026-12-29)
- **Summary**: Prevented authenticated users from returning to the public homepage without explicitly logging out, and enforced a 10-minute sliding idle session timeout across both the React frontend and the Laravel 13 Sanctum backend.
- **Highlights**:
  - **No Homepage Access While Signed In (`App.tsx`, `WorkspaceLayout.tsx`, `OnboardingPage.tsx`)**: Wrapped `/` in `guestOnly` so visiting `/` while authenticated redirects straight to `/dashboard`, removed the `Homepage` link from the workspace sidebar, pointed the workspace brand logo to `/dashboard`, and replaced `"Back to homepage"` during onboarding with an explicit `Log out` button.
  - **10-Minute Frontend Idle Guard (`IdleSessionGuard.tsx`, `db/auth.ts`)**: Tracks user interaction across tabs via `localStorage` (`allocat_last_activity_at`), displays a calm 60-second countdown warning modal at 9 minutes (`Stay signed in` / `Log out now`), refreshes the backend token with a lightweight active-user heartbeat every 4 minutes, and automatically signs out and redirects to `/login` at 10 minutes idle (including after tab sleep or closing and returning).
  - **10-Minute Laravel Sanctum Server-Side Idle Expiry (`AppServiceProvider.php`, `config/sanctum.php`, `AuthTest.php`)**: Registered `Sanctum::authenticateAccessTokensUsing` (configurable via `SANCTUM_IDLE_TIMEOUT_MINUTES=10`) to revoke and reject any personal access token inactive for more than 10 minutes before `last_used_at` updates, verified with automated PHPUnit tests.

---

## `v1.4.0-unified-bento-workspace` — Unified Editorial Bento Design Across Entire Workspace (2026-12-29)
- **Summary**: Applied the calm, theme-aware editorial bento design system uniformly across every signed-in workspace page and modal (keeping Homepage, Sign In, and Sign Up unchanged).
- **Highlights**:
  - **Wallets & Pots (`WalletsPage.tsx`)**: Unified header, rounded pill tabs, architectural wallet cards matching the Overview Dashboard, clean theme-colored goal progress bars, calm Shared Pots view, and theme-matched modals
  - **Plan & Debts (`PlanPage.tsx`)**: Added top 3-card bento summary (`Upcoming Bills`, `Money I Owe`, `Owed to Me`), plain-English labels, clean pill section switcher, and theme-aware rules/bills/debts modals
  - **Transactions (`LedgerPage.tsx`)**: Unified editorial header, pill filter tabs, theme-aware table & pagination bar, and clean Edit Transaction modal
  - **Analytics (`AnalyticsPage.tsx` & `BurnRateChart.tsx`)**: Unified timeframe pill switcher, 4-card KPI row, theme-aware burn-rate curve, horizontal percentage category bars, calm Spending Radar, and themed Period Financial Summary
  - **Settings (`SettingsPage.tsx`)**: Reorganized into a clean 4-tab bento layout (**Budget & Theme** | **Features & Shortcuts** | **Account** | **Sync & Backup**) so every section fits cleanly without endless scrolling
  - **Modals (`ExpenseSheet.tsx`, `IncomeSheet.tsx`, `SharedPotDetailSheet.tsx`)**: Unified backdrops, rounded-2xl theme-aware surfaces, rounded-full buttons, and plain-English titles across all 14 light & dark themes

## `v1.3.6-bento-overview-dashboard` — 5-Card Bento Overview Dashboard & Top-Bar Search (2026-12-29)
- **Summary**: Rebuilt the Dashboard into a crisp 2-row, 5-card editorial bento layout—featuring a segmented balance donut ring, category spending bars, architectural wallet cards with privacy hide/show toggle, a 7-day mirrored Income vs. Spent capsule chart, and a Goals checklist—styled natively across all 14 Allocat themes.
- **Highlights**:
  - **Row 1 (3 Equal Cards)**: Segmented **Available Balance** donut ring (Spendable / Savings / Shared Pots), **Total Spent** horizontal category progress bars (30-day breakdown), and themed **Wallets** cards with one-click balance hide/show eye toggle
  - **Row 2 (8/4 Split)**: **Compare Income & Spent** mirrored 7-day vertical capsule chart (with instant toggle to **Recent Transactions**) alongside a clean **Goals** checklist card and a compact single-line **Quick log** shortcut strip
  - **Top Bar Quick Search & Clean Sidebar**: Added live transaction search (`Search transactions...` → `/ledger?q=...`) in the sticky top bar alongside Settings, account pill, and **Log out**, plus floating active nav pills and monthly entry count in `WorkspaceLayout.tsx`

## `v1.3.5-calm-dashboard-topbar-logout` — Calm Balanced Dashboard & Top-Bar Log Out (2026-12-29)
- **Summary**: Redesigned the signed-in Workspace shell and Dashboard for everyday simplicity, zero wasted screen space, and immediate access to Log Out at the top-right of every page.
- **Highlights**:
  - **Always-Visible Top Utility Bar (`WorkspaceLayout.tsx`)**: Added a sticky top bar across desktop and mobile with the current section title, clickable account pill, and clearly labeled **Log out** button right at the top-right; slimmed the sidebar (`w-56`) and removed the redundant bottom dark summary card and buried logout icon
  - **Calm, Zero-Dead-Space Dashboard (`DashboardPage.tsx`)**: Replaced the noisy 4-card rainbow streak ribbon and oversized gauge card with a unified, theme-aware hero balance card (`+ Add Money`, `Record Expense`, clean progress bar, integrated 4-stat summary strip) above a balanced 2-column grid (**Recent Activity** with starter action buttons on the left; **Your Wallets**, **Quick Shortcuts**, and quiet **Habits** strip on the right)

## `v1.3.4-flexible-dynamic-budget` — Dynamic Flexible Budgeting (Optional Payday) & Compact Calendar (2026-12-29)
- **Summary**: Made payday schedule and next income date completely optional so users without a fixed paycheck or allowance can budget dynamically without forced dates, and resized the custom calendar popover for all screen sizes.
- **Highlights**:
  - **Flexible No-Payday Mode**: Defaulted Onboarding Step 3 (`OnboardingPage.tsx`) to **Flexible** (`next_allowance_date: null`) with optional, clearable payday selection; updated `computeSafeToSpend` (`safeToSpend.ts`), `SafeToSpendGauge.tsx`, `PlanPage.tsx`, `SettingsPage.tsx`, `repository.ts`, and `sync.ts` so flexible accounts track their full **Available to spend** pool (with automatic 30-day bill reservation) instead of forcing a countdown
  - **Compact Viewport-Aware Calendar**: Shrunk `CustomDatePicker.tsx` to `240px` width with tight day cells, automatic upward/rightward edge clamping, and a `Clear` option for optional dates
  - **Unit Tests**: Added `computeSafeToSpend` Vitest coverage for flexible no-payday mode (`18/18` passing)

## `v1.3.3-clean-slate-no-mock-data` — Clean-Slate Onboarding, Mock Data Removal & Console Fix (2026-12-29)
- **Summary**: Removed all prefilled starting balances and built-in demo/sample data flows across Allocat, and eliminated the Chrome `beforeinstallprompt` DevTools console message.
- **Highlights**:
  - **Clean-Slate Starting Balances & Zero-Overwhelm Setup**: Cleared prefilled amounts (`1500`, `3500`, `1000`, `300`) and stripped the technical "More options" block from Onboarding Step 3 (`OnboardingPage.tsx`) down to 3 plain inputs (pay frequency, currency + next payday, and one optional starting balance with optional Cash/E-Wallet/Bank split), made `OptionalTag` & `RequiredMark` theme-aware in `FieldLabel.tsx`, and removed hardcoded `₱3,000` target & brand-specific default wallet names in `repository.ts`
  - **Zero Mock / Sample Data**: Deleted `frontend/src/db/demoSeed.ts` and removed all Demo Account / Load Sample Data buttons and seeding hooks from `LandingPage.tsx`, `LoginPage.tsx`, `OnboardingPage.tsx`, `SettingsPage.tsx`, `db/auth.ts`, `db/hooks.ts`, and `api/authApi.ts`
  - **Clean Browser Console**: Removed `beforeinstallprompt` `event.preventDefault()` interception in `InstallAppModal.tsx`, fixing Chrome's `"Banner not shown: beforeinstallpromptevent.preventDefault() called"` console warning
  - **GitHub Actions CI Fix**: Removed the broken unused `deploy-azure-backend.yml` workflow (which used disallowed `secrets.*` inside step `if:` conditions) and integrated Laravel PHPUnit tests directly into `.github/workflows/publish-backend-image.yml` before pushing the GHCR Docker image

## `v1.3.2-custom-controls-simple-budget` — Custom Theme-Aware UI Controls & Simplified Budget Setup (2026-12-29)
- **Summary**: Replaced every default browser/JavaScript UI control across Allocat with custom theme-aware editorial components and streamlined Onboarding Step 3 so setting up a budget feels effortless for everyday users.
- **Highlights**:
  - **Custom Theme-Aware Primitives**: Built `CustomSelect` (keyboard-accessible dropdown), `CustomDatePicker` (editorial calendar with readable dates & quick shortcuts), `CustomCheckbox`/`CustomSwitch`, and `ConfirmDialog` in `frontend/src/components/ui/`
  - **Zero Native Browser Controls Remaining**: Replaced all 26 native `<select>` dropdowns, 6 native `<input type="date">` pickers, 7 native `<input type="checkbox">` toggles, and 3 `window.confirm()` browser popups across `OnboardingPage`, `ExpenseSheet`, `IncomeSheet`, `SharedPotDetailSheet`, `LedgerPage`, `WalletsPage`, `PlanPage`, and `SettingsPage`
  - **Effortless Budget Setup**: Simplified Onboarding Step 3 to 3 plain-English steps (Currency & next payday, pay frequency, starting money) with optional power-user controls (savings goal, leftover rule, single-balance toggle, display name) cleanly tucked under **More options**
  - **Input & Dark-Mode Polish**: Removed default number spinner arrows and added theme-matched focus rings, custom scrollbars, and `color-scheme: dark` adaptation in `frontend/src/styles/index.css`

## `v1.3.1-expanded-color-themes` — 14 Per-Account Editorial Color Themes (2026-12-29)
- **Summary**: Expanded the per-account color theme library from 4 themes to **14 curated editorial color schemes** (10 light + 4 dark) with live preview, Light/Dark filtering, and full-stack Laravel 13 validation.
- **Highlights**:
  - **10 New Editorial Color Schemes**: Added **Espresso & Linen**, **Burgundy & Cream**, **Slate & Cobalt**, **Plum & Sand**, **Olive & Parchment**, **Terracotta & Oat**, **Graphite & Teal** (light), plus **Obsidian & Gold**, **Ocean Night**, and **Evergreen Dark** (dark) in `frontend/src/core/types.ts` and `frontend/src/styles/index.css`
  - **Unified Light/Dark Theme Modes**: Standardized workspace styling with `data-theme-mode="light" | "dark"` via `isColorThemeDark()` in `WorkspaceLayout.tsx` and `OnboardingPage.tsx`
  - **One-Glance Swatch Board UX**: Redesigned Onboarding Step 2 (`OnboardingPage.tsx`) and Settings (`SettingsPage.tsx`) to display all 14 palettes simultaneously with bold 3-tone color bands (**Light palettes** in a 5×2 grid + **Dark palettes** in a 4×1 row, zero scrollbars) and an active live palette badge
  - **Backend Validation**: Updated `backend/app/Http/Requests/Api/V1/Auth/UpdateProfileRequest.php` to validate and sync all 14 color theme IDs cleanly to Neon PostgreSQL

## `v1.3.0-account-preferences-themes` — Per-Account Feature Customizer & Live Color Themes (2026-12-28)
- **Summary**: Redesigned the post-login Onboarding flow into a calm, editorial 3-step Preference & Theme Customizer so every account chooses its own active system features and interface color theme—synced full-stack to Laravel 13 + Neon PostgreSQL.
- **Highlights**:
  - **All 8 Toggleable System Features**: Added `showAnalytics` and `showPlan` alongside `showQuickLog`, `showStreaks`, `showPocketSweep`, `showSharedPots`, `showDebtLedger`, and `showSpendingRadar`; `WorkspaceLayout` and `PlanPage` dynamically show/hide navigation tabs and modules per account
  - **4 Per-Account Color Themes**: Added **Charcoal & Emerald**, **Deep Navy & Sage**, **Forest & Ivory**, and **Midnight Slate** (dark mode) via scoped `.allocat-workspace[data-theme="..."]` CSS custom properties with live preview in Onboarding and 1-click switching in Settings
  - **Backend & Neon Sync**: Added non-destructive migration `2026_12_28_100000_add_color_theme_to_users_table.php` and wired `color_theme` through `User`, `UserResource`, `UpdateProfileRequest`, `SyncController`, and PHPUnit tests

## `v1.2.1-required-optional-fields` — Consistent Required & Optional Input Emphasis (2026-12-28)
- **Summary**: Added a uniform visual system distinguishing required (`*`) and optional (`Optional` tag + softer input surface) fields across every form in Allocat.
- **Highlights**:
  - Created reusable `RequiredMark`, `OptionalTag`, and `FieldLegend` primitives (`frontend/src/components/ui/FieldLabel.tsx`)
  - Applied across Sign Up, Sign In, Onboarding, Log Expense, Log Income, Shared Group Pot forms, Wallets & Buckets modals, Plan / Obligations / Debts modals, Ledger edit modal, and all Settings forms

## `v1.2.0-azure-neon-ready` — Neon PostgreSQL + Microsoft Azure Production Readiness (2026-12-28)
- **Summary**: Hardened the Laravel 13 backend container, database migrations, storage drivers, and CI/CD tooling specifically for **Neon Serverless PostgreSQL** + **Microsoft Azure** (Azure Container Apps & Azure App Service for Containers).
- **Highlights**:
  - **Production FrankenPHP Server**: Upgraded `backend/Dockerfile` from PHP's dev server to **FrankenPHP (`dunglas/frankenphp:1-php8.4-alpine`)** with `backend/docker/Caddyfile` (`zstd`/`br`/`gzip`, `auto_https off`), production PHP/OPcache/upload limits, and automatic `PORT` / Azure `WEBSITES_PORT` detection in `backend/docker/start.sh`
  - **Azure Warmup & Storage**: Replaced root `GET /` Blade view with a fast headless JSON `200 OK` status response for Azure warmup probes, installed `azure-oss/storage-blob-laravel` (`^2.2`), and wired the `azure` receipt disk (`RECEIPT_DISK=azure`) alongside `s3` (R2/S3) and `public`
  - **Neon Migration Cleanup**: Removed redundant `(user_id, occurred_at)` index from `2026_12_28_090000_add_performance_indexes.php` so Postgres writes stay lean
  - **Deployment Guide & Automation**: Added `docs/05-azure-neon-deployment.md` (copy-paste Azure CLI + Portal + Neon + Vercel guide) and `.github/workflows/deploy-azure-backend.yml` (runs PHPUnit + builds via `az acr build` + updates Azure Container Apps)

## `v1.1.1-deploy-ready` — Pre-Deployment Hardening (Docker Same-Origin API & S3/R2 Driver) (2026-12-28)
- **Summary**: Fixed two pre-deployment blockers caught during launch audit so both Docker Compose and cloud (Neon + Render/Railway + Cloudflare R2 + Vercel) deployments work cleanly on the first deploy.
- **Highlights**:
  - Added `same-origin` mode (`VITE_API_URL=same-origin`) in `frontend/src/api/client.ts` and shared `buildApiUrl()` in `receiptsApi.ts`, defaulted in `frontend/Dockerfile` and `docker-compose.yml` so production Nginx proxy builds connect automatically while Vercel stays offline-safe until `VITE_API_URL` is configured
  - Installed `league/flysystem-aws-s3-v3` (`^3.35`) in `backend/composer.json` so switching `RECEIPT_DISK=s3` for Cloudflare R2 / AWS S3 works immediately in production without missing driver errors

## `v1.1.0-scale-pagination-fixes` — Phase 4 Gap Fixes, Pagination, Load Optimization & Load Balancing (2026-12-28)
- **Summary**: Closed the remaining Phase 4 UX/sync gaps and added full-stack pagination, frontend/backend load optimization, and stateless multi-replica Nginx load balancing.
- **Highlights**:
  - **Phase 4 Gap Fixes**: Automatic upload of offline receipt images on reconnect in `frontend/src/db/sync.ts`, cross-device receipt fallback (`resolveReceiptUrl`) in `SharedPotDetailSheet`, `LedgerPage`, and PDF proof exports, accurate **Synced / Pending / Local only** + last-synced timestamp badge in `SettingsPage`, plus **Personal Account Details** edit and **Delete Account Permanently** UI cards wired to Laravel
  - **Pagination**: Added client-side Ledger pagination (`20 / 50 / 100` rows per page, numbered controls, auto-reset on search/filter), authenticated backend `GET /api/v1/transactions` with filtering & pagination metadata (`TransactionController`), and chunked pagination (`page`, `limit`, `has_more`) on `GET /api/v1/sync/pull`
  - **Load Optimization**: Route-level `React.lazy()` + `<Suspense>` code splitting in `frontend/src/app/App.tsx`, `loading="lazy" decoding="async"` on receipt previews, PostgreSQL-safe composite DB indexes (`2026_12_28_090000_add_performance_indexes.php`), tuned PHP 8.4 OPcache (`backend/docker/php-opcache.ini`), 4 concurrent PHP server workers per container, and `Cache-Control: public, max-age=30, stale-while-revalidate=60` on public shared pot links
  - **Load Balancing**: Enabled trusted proxy headers (`$middleware->trustProxies(at: '*')`) in `backend/bootstrap/app.php`, configured `upstream allocat_backend` with `least_conn`, keepalive pooling, and automatic failover in `frontend/docker/nginx.conf` & `nginx.lb.conf`, and added `docker-compose.scale.yml` for 2 stateless Laravel replicas behind Nginx

## `v1.0.1-docker-fullstack` — Full-Stack Docker & Docker Compose Setup (2026-12-28)
- **Summary**: Added complete containerization for the entire **Allocat** system—multi-stage React/Nginx frontend image, hardened Laravel 13 backend container, PostgreSQL 16 service, one-command `docker-compose.yml`, hot-reload `docker-compose.dev.yml`, and root `.env.docker.example`.
- **Highlights**:
  - **Frontend Container**: Added `frontend/Dockerfile` (`node:22-alpine` → `nginx:1.27-alpine`), `frontend/docker/nginx.conf` (SPA fallback, PWA no-cache headers for `sw.js`/`manifest.webmanifest`, gzip, `/healthz`, and reverse proxy for `/api/` & `/storage/`), and `frontend/.dockerignore`
  - **Backend Container Hardening**: Added CRLF stripping and `/api/v1/health` `HEALTHCHECK` to `backend/Dockerfile`, plus PostgreSQL readiness retries, automatic ephemeral dev `APP_KEY` fallback, and `APP_ENV=local` cache clearing in `backend/docker/start.sh`
  - **Full-Stack Compose**: Added root `docker-compose.yml` (`db` PostgreSQL 16 + `backend` Laravel 13 + `frontend` Nginx with persistent `allocat_pgdata` & `allocat_receipts` volumes), `docker-compose.dev.yml` (live Vite + Laravel hot reload), `.env.docker.example`, and `.gitattributes` enforcing `LF` line endings on container scripts

## `v1.0.0-fullstack-sync` — Full-Stack Laravel 13 Sync, Cloud Receipts, Public Shared Pots & Neon Deploy Readiness (2026-12-28)
- **Summary**: Completed Steps **B1 through B5**, connecting every frontend workspace feature to the Laravel 13 + Sanctum REST API with offline-first delta sync, cloud receipt uploads, public read-only group pot links, and Neon PostgreSQL Docker deployment tooling.
- **Highlights**:
  - **Auth & Account Lifecycle (B1)**: Boot-time `GET /api/v1/auth/me` session check, `PATCH /api/v1/auth/profile`, `PUT /api/v1/auth/password` (wired into Settings), and `DELETE /api/v1/auth/account`
  - **Financial Database Schema (B2)**: All 11 UUID, integer-centavo, soft-deleted, Neon PostgreSQL-safe financial tables + matching Eloquent models and expanded `users` profile sync columns
  - **Offline-First Delta Sync (B3)**: Complete `syncOutbox` coverage across `frontend/src/db/repository.ts`, atomic `SyncController` (`POST /api/v1/sync/push` with strict `user_id` isolation & UTC Last-Write-Wins + `GET /api/v1/sync/pull?since=`), and automatic debounced sync engine (`frontend/src/db/sync.ts`) with manual **Sync now** status in Settings
  - **Receipts & Public Shared Pots (B4)**: `POST /api/v1/receipts` (configurable `public` / R2 / S3 disk), `POST /api/v1/shared-pots/{bucketId}/share-link`, unauthenticated `GET /api/v1/public/shared-pots/{shareToken}`, one-tap **Share Link** in `SharedPotDetailSheet`, and the `/shared/:shareToken` read-only editorial view (`SharedPotPublicPage.tsx`)
  - **Deploy Tooling & Full Verification (B5)**: `backend/Dockerfile`, `backend/docker/start.sh` (direct Neon migrations + pooled runtime), `backend/.dockerignore`, updated `backend/.env.example`, `11/11` PHPUnit feature tests (`97` assertions), `17/17` Vitest core tests, clean Vite build, and live full-stack browser E2E QA (`0` console errors)

## `docs(audit)` — Frontend-to-Backend Connection Analysis & Continuation Plan (2026-12-28)
- **Summary**: Completed a full codebase audit mapping every frontend page, sheet, and Dexie repository mutation against the Laravel 13 API, identifying exact outbox gaps (`completeOnboarding`, balance snapshots, session verification, receipts, and profile updates) and logging the ordered **Backend Integration & Continuation Tracker** above.

## `v0.10.0-laravel-auth-api` — Laravel 13 Headless Auth API & Frontend Integration (2026-12-28)
- **Summary**: Scaffolded the **Laravel 13 (`v13.49.0`) + Sanctum (`v4.5.0`)** headless REST API in `backend/` and wired the frontend's registration, email login, demo login, and logout flows to authenticate against `/api/v1/auth/*` while preserving offline-first local fallback.
- **Highlights**:
  - UUID-native, Neon PostgreSQL-compatible migrations (`users` with `first_name`, optional `middle_initial`, `last_name`, `display_name`, `email`, `contact_number`, and integer-centavo profile fields; `personal_access_tokens` using `uuidMorphs('tokenable')`)
  - Versioned `/api/v1` endpoints: `GET /health`, `POST /auth/register`, `POST /auth/login`, `POST /auth/demo`, `GET /auth/me`, and `POST /auth/logout` with FormRequest validation, `UserResource`, rate limiting (`throttle:auth`), and configurable CORS (`config/cors.php`)
  - Added `frontend/src/api/` (`client.ts`, `authApi.ts`) + Vite dev `/api` proxy (`vite.config.ts`) and persisted Sanctum Bearer tokens cleanly in Dexie `authSession`
  - Added PHPUnit feature test suite (`backend/tests/Feature/Api/V1/AuthTest.php`) covering registration, validation, email login, Bearer token `/me`, token revocation on logout, and idempotent demo auth

## `v0.9.2-codebase-reorg` — Feature-Oriented Frontend Codebase Organization (2026-12-28)
- **Summary**: Reorganized `frontend/src/` into clear, navigable domain folders with barrel exports, extracted `WorkspaceLayout` out of `App.tsx`, and aligned page filenames with their actual routes.
- **Highlights**:
  - Grouped `pages/` into `public/`, `auth/`, `onboarding/`, and `workspace/` with a unified barrel (`pages/index.ts`) and renamed `HomePage` → `DashboardPage` and `InsightsPage` → `AnalyticsPage`
  - Grouped `components/` into `brand/`, `charts/`, `sheets/`, and `ui/` with a unified barrel (`components/index.ts`), removed redundant `BrandMark` wrapper, and moved `ToastContext` into `context/`
  - Extracted `WorkspaceLayout` into `app/layouts/WorkspaceLayout.tsx`, moved `App.tsx` into `app/`, global styles into `styles/index.css`, and unit tests into `core/__tests__/core.test.ts`
  - Documented the complete folder layout in `README.md`

## `v0.9.1-charcoal-emerald-palette` — Charcoal Black, Emerald Green, Pure White, Cool Gray & Warm Amber Palette (2026-12-28)
- **Summary**: Applied the sharp modern monochrome-and-emerald financial color scheme across the brand logo, homepage, Login, and Sign Up pages while preserving the restrained ledger-rule animations.
- **Highlights**:
  - **Primary (Charcoal Black `#18181B`)**: Typography, primary buttons, dark editorial bands, and the custom Allocat monogram seal
  - **Accent (Emerald Green `#10B981` / `#059669` / `#34D399`)**: Logo allocation bar, hero ink underline & corner brackets, active nav underline, italic keyword accents, and hover highlight bars
  - **Background (Pure White `#FFFFFF` & Cool Gray `#F4F4F5`)**: Pure White main canvas paired with Cool Gray hover surfaces and crisp hairline borders (`#E4E4E7`)
  - **Secondary Accent (Warm Amber `#F59E0B`)**: Gentle inline alert notices on auth forms and semantic token ready for approaching-budget-limit nudges

## `v0.9.0-navy-sage-palette` — Deep Navy, Sage Mint, Soft Off-White & Charcoal Slate Palette (2026-12-28)
- **Summary**: Applied the user's financial trust color scheme across the brand identity, homepage, Login, and Sign Up pages while preserving all restrained ledger-rule animations and typography.
- **Highlights**:
  - **Primary (Deep Navy `#1E3A5F`)**: Headers, dark editorial bands, primary buttons, headings, and the custom Allocat monogram seal
  - **Accent (Sage Mint `#2E8B57` / `#68C792` on dark navy)**: Logo allocation bar, hero ink underline & corner ledger brackets, active navigation rules, italic keyword highlights, and feature hover accents
  - **Background (Soft Off-White `#F8FAFC`)**: Main light canvas with subtle navy accounting-ledger grid and crisp white inputs/elevated cards
  - **Neutral & Alert (Charcoal Slate `#334155` & Muted Coral `#E05A47`)**: Body copy in Charcoal Slate, with Muted Coral reserved strictly for validation alerts and overspending warnings

## `v0.8.0-banknote-ledger-theme` — Banknote Forest Green, Warm Ivory & Ledger Motion (2026-12-28)
- **Summary**: Transitioned the brand identity from clinical teal/white (`#115E59` + `#5EEAD4` + `+` crosses) to a warm financial-ledger palette (**Banknote Forest Green `#14532D`**, **Warm Ivory Paper `#FAF9F5`**, and subtle **Brass/Champagne Gold `#C8A253` / `#DFC27D`**) paired with restrained scroll-triggered staggered reveals and drawing hairline ledger rules.
- **Highlights**:
  - Updated `AllocatLogo`, `public/icon.svg`, `index.html`, and PWA manifest to the engraved Banknote Forest Green & Gold monogram seal
  - Replaced medical-looking `+` hero registration marks with drawing architectural corner ledger brackets (`┌ ┐ └ ┘`) and a gold ink underline beneath *clear*
  - Added smooth scroll-triggered `LedgerRule` left-to-right hairline draws and staggered `EditorialReveal` entrances across **How it works**, **Everyday Features**, **Common questions**, **Footer**, **Login**, and **Sign Up** (respecting `prefers-reduced-motion`)
  - Preserved streamlined Login and structured Sign Up (`Last name`, `First name`, optional `Middle initial`, `Email`, `Contact number`, `Password`, `Confirm password`)

## `v0.7.0-auth-redesign` — Editorial Login & Sign Up Redesign (2026-12-28)
- **Summary**: Redesigned the **Login** (`/login`) and **Sign Up** (`/register`) pages to match Allocat's White ↔ Allocat Green (`#115E59`) editorial aesthetic and Times New Roman typography, removing the legacy dark-slate card layout, decorative badges, and technical jargon.
- **Highlights**:
  - Full-viewport two-column split layout with a deep Allocat Green brand & demo column on the left (featuring a subtle **Allocat** background watermark) and a crisp ledger-grid White form canvas on the right
  - Plain, user-friendly copy with hairline-divided demo credentials (`Open demo account`, `Fill form`, `Copy`) and quiet `01` / `02` / `03` orientation cadence on Sign Up
  - Responsive mobile-first ordering placing the form immediately above the fold alongside one-tap Demo access, plus preserved `?next=` redirect links across both pages
  - Also includes the homepage hero **Install app** placeholder button and matching **Coming soon.** modal (`df1a7bd`)

## `v0.6.0-brand-logo` — Custom Architectural Allocat Brand Logo (2026-12-28)
- **Summary**: Created a custom vector logo for **Allocat** tailored to the system's Times New Roman and White / Allocat Green identity, replacing placeholder currency-symbol badges across the entire application.
- **Highlights**:
  - Handcrafted SVG monogram (`AllocatLogo`) featuring a classical high-contrast serif **A** crossed by a mint-teal allocation bar inside a hairline-framed `#115E59` Allocat Green seal (with filled, inverted, and bare-mark variants)
  - Updated browser favicon & PWA app icon (`public/icon.svg`) and theme colors (`#115E59`)
  - Applied uniformly across the landing navbar, login, registration, onboarding, loading screen, and workspace sidebar/mobile header

## `v0.5.7-editorial-how-it-works` — Pure Typographic How It Works Layout (2026-12-28)
- **Summary**: Replaced the square step boxes and removed all sample-data mockup cards in **How it works**, using pure editorial typography—an asymmetric two-column header and sweeping horizontal rows anchored by oversized Times New Roman numerals.
- **Highlights**:
  - Widened landing layout container (`max-w-7xl`) for fuller, better-proportioned wide desktop framing
  - Asymmetric broadsheet header and full-width horizontal step rows (`01` / `02` / `03`) with oversized sculptural numerals in **How it works**
  - Rebalanced **Everyday Features** into a full-width header + balanced `3 × 2` unboxed editorial layout with luminous teal hover highlights
  - Added immediate smooth hover-open dropdowns and soft active row illumination to **Common questions** (preserving tap/click and keyboard accessibility)
  - Replaced the standalone closing CTA section with a compact, box-free White editorial footer layered over a subtle full-bleed **Allocat** background watermark

## `v0.5.6-white-green-bands` — Alternating White & Brand Green Section Scheme (2026-12-28)
- **Summary**: Divided the landing page into crisp alternating **White** and **Allocat Green (`teal-800`)** sections with high-contrast Times New Roman typography and hairline dividers.
- **Highlights**:
  - White sections: Header, full-viewport Hero (with fine teal ledger grid), **Everyday Features**, and **Closing CTA**
  - Allocat Green sections: **How it works** (`01` / `02` / `03`), **Common questions**, and Footer with crisp white typography and translucent white hairlines
  - Removed the redundant 3-pillar summary strip so every section carries distinct value

## `v0.5.5-editorial-motion` — Architectural Hero Elements & Restrained Motion (2026-12-28)
- **Summary**: Added concept-driven architectural elements and restrained editorial motion to the landing page while keeping the hero calm, purely centered, and free of clutter.
- **Highlights**:
  - Handcrafted SVG ink underline drawing smoothly beneath *clear* in the hero headline
  - Subtle corner drafting registration marks (`+`), choreographed entrance reveals, and gentle scroll-triggered section transitions (all honoring `prefers-reduced-motion`)

## `v0.5.4-serif-editorial-grid` — Times New Roman Typography & Architectural Hero Grid (2026-12-28)
- **Summary**: Switched the entire system to **Times New Roman** with size-driven editorial emphasis and added a subtle archival ledger grid plus a framed 3-column architectural grid to the hero section.
- **Highlights**:
  - Global **Times New Roman** typography across all public and workspace views (using scale contrast rather than heavy bolding for hierarchy)
  - New brand tagline (**“Give your money a clear place.”**) with matching calm, timeless hero copy and page title
  - Subtle hairline ledger paper grid and framed 3-column editorial strip in the centered hero
  - Matching hairline 3-column grid for **How it works** and refined serif readability across all sections

## `v0.5.3-editorial-landing` — Calm, User-Friendly Landing Page Redesign (2026-12-28)
- **Summary**: Rebuilt the public landing page with a restrained editorial design—removing bloated simulator/preview widgets, rainbow card walls, visual clichés, and technical developer jargon in favor of warm, plain-English copy.
- **Highlights**:
  - Minimal universal navbar (**How it works**, **Features**, **Questions**, plus clean auth CTAs)
  - Clean, centered editorial hero with zero side cards or distracting widgets
  - Unboxed 3-step explanation, asymmetric plain-English feature list, everyday FAQ, and quiet closing invitation & footer

## `v0.5.2-public-homepage` — Refined Informational Public Homepage & Auth Gate (2026-12-28)
- **Summary**: Redesigned the public Homepage into a polished, purely informational auth-gated landing experience with interactive read-only previews so visitors learn about Allocat first and authenticate via `/login` or `/register` before entering internal workspace routes.
- **Highlights**:
  - Scroll-spy sticky navbar (**Overview**, **Preview**, **Features**, **How It Works**, **Who It’s For**, **FAQ**), currency-neutral SVG brand emblem, and responsive mobile navigation drawer
  - Upgraded Safe-to-Spend & Isolation Simulator with live 7-currency switcher (`PHP`, `USD`, `EUR`, `GBP`, `SGD`, `AUD`, `JPY`), 4 lifestyle presets, mini radial gauge, and visual isolation breakdown bar
  - Interactive 4-tab Read-Only Workspace Preview (**Daily Cashflow**, **Burn-Rate & Radar**, **Auto-Splits & Debts**, **Isolated Shared Pots**) synced with the selected preview currency
  - 6-card core system showcase, connected 3-step walkthrough, audience preset cards, Privacy & Local-First Architecture pillars, interactive FAQ accordion, and structured multi-column footer
  - Clear auth-gated CTAs (**Create Free Account** / **Log In / Demo Account**) and a universal, decluttered navbar (no session banners or Sign Out clutter on the public landing page)

## `v0.5.1-repo-rename` — GitHub Repo Rename & Universal README Sync (2026-12-28)
- **Summary**: Switched GitHub remote to `ZAndrie/Allocat` and aligned root `README.md` and `CHANGELOG.md` with the universal Allocat brand.

## `v0.5.0-customizable` — Universal Audience & Tracker Customizer (2026-12-28)
- **Commit**: `c3cd5d8`
- **Summary**: Expanded Allocat from a student-only tool to a dynamic personal finance system for **everyone**.
- **Highlights**:
  - 5 starter lifestyle presets (*Everyday Personal*, *Salaried / Professional*, *Freelancer / Irregular*, *Student / Allowance*, *Minimal / Custom*)
  - Multi-currency support (`PHP ₱`, `USD $`, `EUR €`, `GBP £`, `SGD S$`, `AUD A$`, `JPY ¥`)
  - Customizable Savings Rate Goal % and Essential Daily Floor
  - Live on/off toggles for 6 tracker modules (*Quick-Log*, *Streaks*, *Pocket Sweep*, *Shared Pots*, *Debt Ledger*, *Spending Radar*) + full add/delete category customizer

## `v0.4.0-auth-demo` — Login, Registration & Built-In Demo Account (2026-12-28)
- **Commit**: `bfbddae`
- **Summary**: Added local authentication, per-user data isolation, and a ready-to-test Demo account.
- **Highlights**:
  - Dedicated `/login` and `/register` pages with salted SHA-256 hashing (`AllocatDB v3`)
  - Built-in Demo Testing Account (`demo@allocat.ph` / `demo1234`) with 1-click Demo sign-in
  - Strict `user_id` isolation across all Dexie tables so each account owns private wallets, goals, debts, and group pots
  - Protected workspace routes with `?next=` redirects and Sign Out controls

## `v0.3.0-allocat-web` — Allocat Rebrand, Homepage & Analytics System (2026-12-27)
- **Commits**: `26d6c66`, `bfca712`
- **Summary**: Rebranded from PocketPace to **Allocat** and structured the app as a full web system.
- **Highlights**:
  - Dedicated Homepage (`/`) with top navbar and interactive Safe-to-Spend & Isolation Simulator
  - Dedicated Dashboard (`/dashboard`) and Analytics (`/analytics`) routes with `7d / 30d / 4 Months` period filtering
  - Renamed IndexedDB (`AllocatDB`), package (`allocat-frontend`), PWA manifest, and exports

## `v0.2.0-web-layout` — Desktop-First Responsive Web Redesign (2026-12-27)
- **Commits**: `c7f5c0b`, `5aaa585`
- **Summary**: Replaced the narrow phone-sized column with a full-width desktop web dashboard.
- **Highlights**:
  - Persistent desktop left sidebar with live Safe-to-Spend summary widget
  - Multi-column dashboard grids, desktop Ledger data table, and centered web modal dialogs

## `v0.1.0-mvp` — Offline-First Phase 1–3 Foundation & Docs (2026-12-27)
- **Commits**: `c3d3733`, `f243dc9`, `11f4681`, `7adb3d8`, `69c8cd5`, `6fa7f7f`
- **Summary**: Initial architecture docs, portable core financial engine (`src/core/` + Vitest), offline Dexie IndexedDB layer, Vercel PWA setup, and all Phase 1–3 features.
