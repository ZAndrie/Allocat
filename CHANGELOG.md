# Changelog — Allocat GitHub Push & Release Labels

All notable pushes to `main` on [`ZAndrie/Allocat`](https://github.com/ZAndrie/Allocat) are tracked below with matching annotated Git tags.

---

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
