# PocketPace — Production & Architecture Reference Docs

This directory is the **single source of truth** for PocketPace's engineering rules, financial logic, database design, hardware constraints, and production deployment path. Keep these documents updated whenever schemas, formulas, or deployment targets change.

---

## Document Map

| Document | Purpose |
| :--- | :--- |
| [01 — Tech Stack & Constraints](01-tech-stack-and-constraints.md) | Approved technologies, verified PC environment, architectural boundaries, and anti-patterns to avoid. |
| [02 — Financial Rules & Formulas](02-financial-rules-and-formulas.md) | Canonical Safe-to-Spend math, rollover modes, integer centavos rule, auto-split guardrails, campus categories, and retention logic. |
| [03 — Data Schema & Sync Contract](03-data-schema-and-sync.md) | Complete Dexie (IndexedDB) & Laravel relational schema, Account vs. Bucket separation, and future offline-to-cloud delta sync API contract. |
| [04 — Build Roadmap & Neon Production Guide](04-roadmap-and-neon-production.md) | Phased delivery order, SQLite → Neon PostgreSQL migration compatibility rules, and production launch checklist. |

---

## Non-Negotiable Engineering Rules (Quick Cheat Sheet)

1. **Offline-First Always**: Every daily action (Quick-Log, Safe-to-Spend, Auto-Split, Goal ETA, Shared Pot logging) must work in **0 ms with zero internet** against local IndexedDB (`Dexie.js`). Cloud sync is strictly additive and opt-in.
2. **Decoupled SPA + Headless API Only**: Never use Inertia.js or Blade views for the app. Laravel serves pure versioned JSON (`/api/v1/*`) via Sanctum so both the React PWA and future Android apps share one backend.
3. **Integer Centavos Everywhere**: All currency amounts are stored as **integers in centavos** (`₱75.50` = `7550`) across TypeScript, IndexedDB, SQLite, and Neon PostgreSQL. Format to `₱` only at the UI boundary.
4. **Strict Account vs. Bucket Separation**: Physical funding sources (`accounts`: Cash, GCash, Maya) are stored separately from earmarked purposes (`buckets`: Personal Spending, Savings Goals, Debt Payoff, Shared Pots) to prevent double-counting.
5. **Zero Co-Mingling**: `SHARED_POT` balances and transactions are **strictly excluded** from personal Daily Safe-to-Spend, personal burn-rate charts, and personal Net Savings Rate.
6. **Portable Core Engine**: All financial formulas, split execution, and validation schemas live in `frontend/src/core/` with **zero React, DOM, or browser API imports**, so they can be reused directly in future Android builds.
7. **PostgreSQL-Safe Laravel Migrations**: Local dev uses SQLite, production uses **Neon PostgreSQL**. Never use SQLite-only SQL, native DB `ENUM` types, or case-sensitive `LIKE` assumptions.
8. **Hardware Discipline**: Keep this project outside OneDrive (`D:\Projects\PocketPace`), avoid Docker Desktop and Android Studio on the dev PC, and run only one dev server at a time when RAM is tight.
