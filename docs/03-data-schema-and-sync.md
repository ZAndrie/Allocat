# 03 — Data Schema, Ledger Invariants & Sync Contract

The schema below is shared conceptually across **Dexie.js (IndexedDB)** in `frontend/` and **Laravel Migrations (SQLite dev → Neon PostgreSQL prod)** in `backend/`.

---

## 1. Accounting Invariant: Accounts vs. Buckets

To prevent double-counting when a student holds both personal allowance and thesis collections inside the same GCash wallet:

- **`accounts`** = **Physical custody** (where money sits: *Cash-on-Hand*, *GCash*, *Maya*).
  - Total liquid cash $C_{liquid} = \sum \text{active accounts.current\_balance}$.
  - Users can keep a single default `"Main Wallet"` account if they prefer not to track separate wallets, or add Cash/GCash/Maya for real-world balance reconciliation.
- **`buckets`** = **Logical earmarking** (what money is for: *Personal Spending*, *Emergency Fund*, *Laptop Upgrade*, *Peer Debt Payoff*, *Thesis Shared Pot*).
  - **Core Ledger Invariant**:
    $$\sum \text{accounts.current\_balance} \equiv \sum \text{buckets.current\_balance}$$
  - Every `INCOME` increases **both** one `account` and one (or via auto-split, multiple) `buckets`.
  - Every `EXPENSE` decreases **both** one `account` and one `bucket`.
  - An **Account Transfer** (e.g., Cash-In from Cash → GCash) changes `accounts` only; `buckets` stay unchanged.
  - A **Bucket Transfer / Sweep** (e.g., Personal Spending → Emergency Fund) changes `buckets` only; `accounts` stay unchanged.

---

## 2. Universal Column Conventions (Sync & Neon-Safe)

Every synchronized entity includes:
- `id`: `string` (client-generated UUID, `uuid` primary key in Laravel)
- `created_at`: `string` (UTC ISO-8601 timestamp)
- `updated_at`: `string` (UTC ISO-8601 timestamp — cursor for delta sync)
- `deleted_at`: `string | null` (soft delete timestamp — ensures deletions sync cleanly across devices)
- **All money columns**: `integer` / `BIGINT` centavos (never `float`/`decimal`)
- **All enum-like fields**: `VARCHAR(40)` in SQL + strict TypeScript union / Zod / PHP Enum validation (avoids brittle PostgreSQL native `ENUM` migrations)

---

## 3. Entity Definitions

### `user_profile` (Laravel: `users`)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | Local single profile UUID; maps to authenticated `user_id` on sync |
| `display_name` | `string(100)` | Student's display name |
| `currency_code` | `string(8)` | Default `'PHP'` |
| `allowance_cycle` | `string(20)` | `'DAILY' \| 'WEEKLY' \| 'BIWEEKLY' \| 'MONTHLY' \| 'IRREGULAR'` |
| `next_allowance_date` | `string(10)` | Local calendar date `YYYY-MM-DD` |
| `rollover_mode` | `string(20)` | `'SPREAD_REMAINING' \| 'CARRY_TOMORROW'` |
| `essential_daily_floor_cents` | `bigint` | Default `10000` (₱100.00) for split-rule guardrail warning |
| `sweep_prompt_hour` | `int` | Default `21` (9:00 PM local time) |
| `default_sweep_bucket_id` | `UUID (nullable)` | Target bucket for 1-tap Pocket Sweep |
| `simple_wallet_mode` | `boolean` | Default `true` (hides wallet selector if student only uses one wallet) |
| `created_at` / `updated_at` | `timestamp` | UTC ISO |

### `accounts` (Physical Money Sources)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `name` | `string(60)` | e.g., `'Cash on Hand'`, `'GCash'`, `'Maya'` |
| `account_type` | `string(24)` | `'CASH' \| 'EWALLET' \| 'BANK'` |
| `current_balance_cents` | `bigint` | Current liquid balance in centavos |
| `is_default` | `boolean` | Default account for 1-tap Quick-Log |
| `sort_order` | `int` | Display ordering |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `buckets` (Earmarked Envelopes, Goals & Shared Pots)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `name` | `string(80)` | e.g., `'Daily Spend'`, `'Emergency Fund'`, `'Thesis Group Pot'` |
| `bucket_type` | `string(24)` | `'PERSONAL_SPENDING' \| 'SAVINGS_GOAL' \| 'DEBT_PAYOFF' \| 'SHARED_POT'` |
| `current_balance_cents` | `bigint` | Earmarked balance in centavos |
| `target_amount_cents` | `bigint (nullable)` | Required for `SAVINGS_GOAL` / `DEBT_PAYOFF` / optional for `SHARED_POT` |
| `target_date` | `string(10) (nullable)` | `YYYY-MM-DD` goal deadline |
| `is_locked` | `boolean` | `true` excludes from personal Safe-to-Spend |
| `icon` | `string(40)` | Lucide icon name |
| `color` | `string(20)` | Accent token/hex |
| `share_token` | `string(64) (nullable)` | Phase 4 read-only shareable web link token for `SHARED_POT` |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `categories`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `domain` | `string(32)` | `'CAMPUS_ESSENTIALS' \| 'ACADEMIC_COSTS' \| 'PERSONAL_DISCRETIONARY'` |
| `name` | `string(60)` | e.g., `'Campus Meals & Snacks'` |
| `financial_nature` | `string(24)` | `'ESSENTIAL' \| 'DISCRETIONARY' \| 'ACADEMIC' \| 'OBLIGATION' \| 'CONTINGENCY'` |
| `icon` | `string(40)` | Lucide icon identifier |
| `color` | `string(20)` | Accent token |
| `is_system` | `boolean` | Seeded default vs. user-created |
| `sort_order` | `int` | |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `transactions` (Atomic Ledger)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `transfer_group_id` | `UUID (nullable)` | Links split-inflow children, multi-entry batch items, or paired transfers |
| `transaction_type` | `string(24)` | `'INCOME' \| 'EXPENSE' \| 'BUCKET_TRANSFER' \| 'ACCOUNT_TRANSFER' \| 'SWEEP'` |
| `inflow_type` | `string(24) (nullable)` | `'ALLOWANCE' \| 'EXTRA_INCOME' \| 'DEBT_RECEIVED' \| 'SHARED_COLLECTION'` |
| `amount_cents` | `bigint` | Always positive (`> 0`); direction implied by `transaction_type` |
| `account_id` | `UUID (FK, nullable)` | Source/target account (cash/GCash/Maya) |
| `destination_account_id` | `UUID (FK, nullable)` | Used for `ACCOUNT_TRANSFER` (e.g., Cash → GCash) |
| `bucket_id` | `UUID (FK, nullable)` | Primary affected bucket |
| `destination_bucket_id` | `UUID (FK, nullable)` | Used for `BUCKET_TRANSFER` / `SWEEP` |
| `category_id` | `UUID (FK, nullable)` | Required for `EXPENSE` |
| `debt_id` | `UUID (FK, nullable)` | Links debt repayments/borrowings to `debts` |
| `is_shared_pot` | `boolean` | Indexed denormalized guard (`true` if linked to a `SHARED_POT`) |
| `note` | `string(255) (nullable)` | Optional short description |
| `receipt_local_id` | `string(64) (nullable)` | Local IndexedDB blob reference (offline) |
| `receipt_remote_url` | `string(500) (nullable)` | Remote R2/S3 URL after cloud sync |
| `occurred_at` | `timestamp` | Local/UTC timestamp when transaction actually happened |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `split_rules`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `rule_name` | `string(80)` | e.g., `'Peer Loan Repayment'` |
| `trigger_type` | `string(24)` | `'ON_ALLOWANCE_LOGGED' \| 'SCHEDULED_DAILY'` |
| `split_type` | `string(20)` | `'FIXED_AMOUNT' \| 'PERCENTAGE'` |
| `allocation_value` | `bigint` | Centavos if `FIXED_AMOUNT`; basis points (`1500` = 15.00%) if `PERCENTAGE` |
| `destination_bucket_id` | `UUID (FK)` | Target `SAVINGS_GOAL` or `DEBT_PAYOFF` bucket |
| `linked_debt_id` | `UUID (FK, nullable)` | Auto-credits repayment progress on linked debt |
| `priority_order` | `int` | Ascending evaluation order for shortfall handling |
| `is_active` | `boolean` | Default `true` |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `quick_log_presets`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `label` | `string(40)` | e.g., `'Commute / Fare'` |
| `amount_cents` | `bigint` | e.g., `3000` (₱30.00) |
| `category_id` | `UUID (FK)` | |
| `default_account_id` | `UUID (FK, nullable)` | Falls back to default account |
| `default_bucket_id` | `UUID (FK)` | Usually Personal Spending |
| `icon` | `string(40)` | Lucide icon name |
| `sort_order` | `int` | |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `fixed_obligations` ($O_{fixed}$)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `title` | `string(80)` | e.g., `'Boarding House Rent'` |
| `amount_cents` | `bigint` | |
| `due_date` | `string(10)` | `YYYY-MM-DD` |
| `recurrence` | `string(20)` | `'ONCE' \| 'WEEKLY' \| 'MONTHLY'` |
| `category_id` | `UUID (FK, nullable)` | |
| `is_paid` | `boolean` | Default `false` |
| `paid_transaction_id` | `UUID (FK, nullable)` | Links payment when settled |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `debts` (Bi-Directional Debt & Borrowing Ledger — Phase 2)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `user_id` | `UUID (FK)` | |
| `direction` | `string(16)` | `'OWED_BY_ME' \| 'OWED_TO_ME'` |
| `counterparty_name` | `string(80)` | Friend, family member, or landlord |
| `principal_cents` | `bigint` | Initial borrowed/lent principal |
| `remaining_cents` | `bigint` | Running balance remaining |
| `target_due_date` | `string(10) (nullable)` | `YYYY-MM-DD` |
| `linked_bucket_id` | `UUID (FK, nullable)` | Optional `DEBT_PAYOFF` bucket |
| `note` | `string(255) (nullable)` | |
| `status` | `string(16)` | `'ACTIVE' \| 'SETTLED'` |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `streaks` & `daily_snapshots` (Phase 2)
- **`streaks`**: `id`, `user_id`, `streak_type` (`'UNDER_BUDGET_DAYS' | 'NO_SPEND_DAYS'`), `current_streak`, `highest_streak`, `total_swept_cents`, `last_evaluation_date` (`YYYY-MM-DD`).
- **`daily_snapshots`**: `id`, `user_id`, `snapshot_date` (`YYYY-MM-DD`, unique per user), `ceiling_cents`, `spent_cents`, `swept_cents`, `rollover_out_cents`, `was_under_budget` (`boolean`). Used to keep historical Burn-Rate graphs and Streaks accurate even if rules change later.

### `shared_pot_contributors` (Phase 3)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `UUID (PK)` | |
| `bucket_id` | `UUID (FK)` | Must reference a `SHARED_POT` bucket |
| `member_name` | `string(80)` | Classmate / org member name |
| `expected_cents` | `bigint` | Share owed (e.g., `20000` = ₱200) |
| `paid_cents` | `bigint` | Amount collected so far |
| `status` | `string(16)` | `'UNPAID' \| 'PARTIAL' \| 'PAID'` |
| `created_at` / `updated_at` / `deleted_at` | `timestamp` | |

### `sync_outbox` (Frontend Local-Only Table)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `seq` | `auto-increment PK` | Preserves strict mutation order |
| `entity_type` | `string(32)` | Table name (`'transactions'`, `'buckets'`, etc.) |
| `entity_id` | `UUID` | Record UUID |
| `operation` | `string(12)` | `'UPSERT' \| 'DELETE'` |
| `payload_json` | `string` | Snapshot at mutation time |
| `created_at` | `timestamp` | |
| `synced_at` | `timestamp (nullable)` | Marked once acknowledged by Laravel API |

---

## 4. Future Laravel Cloud Sync API Contract (Phase 4)

All endpoints live under `/api/v1` and authenticate via `Authorization: Bearer <sanctum_token>`:

- `POST /api/v1/auth/register` & `POST /api/v1/auth/login` — returns Sanctum token + user profile.
- `POST /api/v1/sync/push` — accepts an ordered batch of `sync_outbox` mutations (idempotent by UUID + `updated_at` last-write-wins check); returns accepted IDs + server timestamp.
- `GET /api/v1/sync/pull?since=<ISO_UTC>` — returns all user-owned records across tables modified after `since` (including soft-deleted rows where `deleted_at IS NOT NULL`).
- `POST /api/v1/receipts` — uploads compressed receipt image (`max 1 MB`, WebP/JPEG) to R2/S3 and returns `receipt_remote_url`.
- `GET /api/v1/public/shared-pots/{share_token}` — unauthenticated read-only JSON summary for transparent Messenger sharing of a group pot.
