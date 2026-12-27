# 02 — Financial Rules, Formulas & Feature Constraints

This document defines the **audited, canonical business logic** for PocketPace. It incorporates all mathematical fixes and edge-case safeguards resolved during the initial concept review.

---

## 1. Core UX & Product Principles

1. **3-Second Transaction Capture**: Frequent campus micro-expenses (fare, lunch, printing, mobile data) must be loggable in **1 tap** via Quick-Log presets with a non-blocking **4-second Undo toast** (no confirmation modal).
2. **Daily Clarity Over Monthly Spreads**: The hero metric on the home screen is always **Remaining Safe-to-Spend Today**—never an intimidating lump-sum total.
3. **Frictionless "Pay Yourself First"**: Incoming allowances automatically partition across active Split Rules (debt repayment, savings buckets) before spendable daily cash is surfaced.
4. **Strict Co-Mingling Protection**: Shared/solicited funds (thesis groups, org dues, class collections) live in isolated pots strictly walled off from personal spending power.

---

## 2. Universal Money & Time Rules

### Integer Centavos Precision Rule
- All monetary values in TypeScript, IndexedDB, SQLite, and Neon PostgreSQL are stored as **signed integer centavos**:
  - `₱1.00` = `100`
  - `₱75.50` = `7550`
  - `₱3,000.00` = `300000`
- **Division Rounding Rule**:
  - When dividing available cash by remaining days (`S_daily`), round **down** (`Math.floor`) to the nearest centavo (conservative—never overstate spendable cash).
  - When evaluating percentage split rules, round **down** (`Math.floor`) per rule so any 1-centavo remainder safely stays in Personal Spending.
- Display formatting (`₱1,250.00`) happens strictly in UI helpers (`formatPHP(centavos)`).

### Timestamps: `occurred_at` vs. `created_at`
- Every transaction stores:
  - `occurred_at` (ISO date/time of when the expense/income actually took place — user-editable to support next-morning logging of last night's jeepney fare).
  - `created_at` (immutable UTC timestamp of when the record was created).
- All daily gauges, rollover calculations, streaks, and burn-rate charts aggregate by **`occurred_at`** (in the user's local calendar date `YYYY-MM-DD`).

---

## 3. Canonical Financial Formulas (Audited & Fixed)

### Formula 1: Two-Stage Daily Safe-to-Spend
> **Why two stages?** Computing $S_{daily}$ directly from live $C_{liquid}$ after every expense shrinks the daily ceiling mid-day and misreports remaining cash for today. PocketPace therefore separates **Start-of-Day Ceiling** from **Live Remaining Today**.

#### Stage 1A — Effective Spendable Pool ($P_{spendable}$)
$$P_{spendable} = C_{liquid} - B_{locked} - P_{shared} - O_{fixed}$$

Where:
- $C_{liquid}$ = Sum of balances across all active `accounts` (physical cash, GCash, Maya).
- $B_{locked}$ = Sum of balances in all locked `SAVINGS_GOAL` and `DEBT_PAYOFF` buckets (money already earmarked for goals or debt repayment).
- $P_{shared}$ = Sum of balances in all `SHARED_POT` buckets (classmate/group funds held in custody).
- $O_{fixed}$ = Sum of unpaid `fixed_obligations` (rent, boarding house, dues) **plus** unpaid `OWED_BY_ME` debt obligations due on or before `next_allowance_date`, **minus** any amount already set aside in a linked `DEBT_PAYOFF` bucket (prevents double-counting!).

#### Stage 1B — Remaining Cycle Days ($D_{remaining}$)
$$D_{remaining} = \max\left(1,\ \text{calendarDaysBetween}(\text{today},\ \text{next\_allowance\_date})\right)$$
- **Overdue Safeguard**: If `next_allowance_date <= today`, clamp $D_{remaining} = 1$ and set `isCycleOverdue = true` so the UI prompts the student to log their next allowance or extend the date. Never divide by zero or negative days.

#### Stage 1C — Start-of-Day Ceiling ($S_{ceiling\_today}$) & Live Remaining Today ($S_{remaining\_today}$)
Let $E_{today}$ be total **personal** expenses (`is_shared_pot = false`, `transaction_type = 'EXPENSE'`) whose local date equals today, and $W_{today}$ be today's pocket sweeps (`transaction_type = 'SWEEP'`).

- **Mode 1 — Dynamic Spread (`SPREAD_REMAINING`, default for irregular/stretched budgets)**:
  - Reconstruct opening spendable pool before today's personal spending:
    $$P_{opening} = P_{spendable} + E_{today} + W_{today}$$
  - Start-of-day ceiling:
    $$S_{ceiling\_today} = \left\lfloor \frac{P_{opening}}{D_{remaining}} \right\rfloor$$
  - Live remaining today:
    $$S_{remaining\_today} = S_{ceiling\_today} - E_{today} - W_{today}$$

- **Mode 2 — Fixed Daily Base + Explicit Rollover (`CARRY_TOMORROW`, matches Feature A)**:
  - Cycle base daily quota $S_{base}$ is calculated when the cycle begins (or updated on new allowance inflows) as $\lfloor P_{cycle\_start} / D_{cycle\_length} \rfloor$.
  - Tomorrow's ceiling carries over yesterday's unswept surplus $R_{yesterday}$:
    $$S_{ceiling\_today} = \min\left(P_{opening},\ S_{base} + R_{yesterday}\right)$$
  - Live remaining today:
    $$S_{remaining\_today} = S_{ceiling\_today} - E_{today} - W_{today}$$
  - **Overspend Handling**: If a user overspends today ($E_{today} > S_{ceiling\_today}$), $R_{today} = 0$ (no negative surprise trap by default; remaining days automatically re-clamp against $P_{opening}$ so total spending never exceeds actual cash).

- **Deficit / Overcommitted State**:
  - If $P_{spendable} < 0$, set `status = 'DEFICIT'` and show a clear overcommitted alert instead of hiding the shortfall behind `₱0.00`.

---

### Formula 2: End-of-Day Rollover Surplus & 9:00 PM Pocket Sweep ($R_{today}$)
$$R_{today} = \max\left(0,\ S_{ceiling\_today} - E_{today} - W_{today}\right)$$

- Triggered via the **9:00 PM Pocket Sweep** prompt only when $R_{today} > 0$.
- One tap transfers $R_{today}$ (or a rounded portion) from the Personal Spending bucket into the user's chosen savings jar (default: Emergency Fund) as an atomic `SWEEP` transaction.
- Unswept surplus automatically rolls into tomorrow according to the user's selected rollover mode (`SPREAD_REMAINING` or `CARRY_TOMORROW`).

---

### Formula 3: Cold-Start-Safe Goal Completion ETA ($T_{eta}$)
$$T_{eta} = \left\lceil \frac{\max(0,\ A_{target} - A_{current})}{\bar{C}_{daily}} \right\rceil$$

Where:
- $A_{target}$ = Goal target amount (centavos).
- $A_{current}$ = Current bucket balance (centavos).
- **Already Funded**: If $A_{current} \ge A_{target}$, return $T_{eta} = 0$ (`status = 'REACHED'`).
- **Cold-Start Protection**: Let $N_{eff} = \max\left(1,\ \min(N,\ \text{daysSinceBucketCreated})\right)$ (with default window $N = 14$ or $N = 30$). Compute rolling net positive contributions over $N_{eff}$ days:
  $$\bar{C}_{daily} = \frac{\text{netContributionsOver}(N_{eff})}{N_{eff}}$$
- **Zero-Rate Fallback**: If $\bar{C}_{daily} \le 0$:
  1. Check if an active `SPLIT_RULE` targets this bucket; if so, compute projected daily contribution from the rule + allowance cycle (`etaSource = 'PROJECTED_SPLIT'`).
  2. Otherwise return `etaDays = null` (`etaSource = 'NO_PACE'`, displayed as *"Add a contribution or split rule to see ETA"*). Never divide by zero.

---

## 4. Auto-Split Rules Engine Constraints

1. **Inflow Classification Gate (Critical)**:
   - Every `INCOME` transaction carries an `inflow_type`:
     - `ALLOWANCE` → **Triggers** `ON_ALLOWANCE_LOGGED` split rules by default.
     - `EXTRA_INCOME` (tutoring, gifts, side hustle) → Opt-in toggle to apply split rules.
     - `DEBT_RECEIVED` (friend pays you back) → Does **not** auto-split unless explicitly toggled.
     - `SHARED_COLLECTION` (classmate pays thesis share) → **NEVER triggers** personal auto-split rules; routes directly into the target `SHARED_POT` bucket.
2. **Execution Order & Shortfall Handling**:
   - Active rules execute in ascending `priority_order`.
   - `FIXED_AMOUNT` rules evaluate first (or strictly by `priority_order` with running `remainingInflow`).
   - `PERCENTAGE` rules calculate against gross inflow (capped so total active percentages cannot exceed `100%`) and clamp to `remainingInflow`.
   - **Shortfall Rule**: If an inflow is smaller than the sum of fixed-amount rules, each rule receives `Math.min(ruleAmount, remainingInflow)` in priority order until `remainingInflow === 0`—never creating negative liquid spending.
3. **Unsustainable Split Guardrail**:
   - When saving split rules (or previewing an allowance split), if the leftover daily liquid amount falls below the user's configurable essential daily baseline (default: `₱100.00/day`, based on Fare + Lunch), display a **non-blocking amber warning** so students don't accidentally lock away commute/meal money.

---

## 5. Seeded Campus Categories & Quick-Log Defaults

### 11 Default Campus Categories (3 Domains)
| Domain | Category | Financial Nature | Typical Range (PHP) |
| :--- | :--- | :--- | :--- |
| **Daily Campus Essentials** | Campus Meals & Snacks | `DISCRETIONARY` | ₱50 – ₱120 |
| | Daily Fare / Commute | `ESSENTIAL` | ₱30 – ₱80 |
| | Mobile Data & Load | `ESSENTIAL` | ₱20 – ₱50 |
| | Boarding House & Utilities | `OBLIGATION` | ₱1,500 – ₱4,000/mo |
| **Academic & School Costs** | Printing & Photocopies | `ACADEMIC` | ₱5 – ₱50 |
| | School Supplies | `ACADEMIC` | ₱20 – ₱150 |
| | Lab & Project Materials | `ACADEMIC` | ₱100 – ₱800 |
| | Org Fees & Class Dues | `OBLIGATION` | ₱50 – ₱300 |
| **Personal & Discretionary** | Social Hangouts & Coffee | `DISCRETIONARY` | ₱80 – ₱250 |
| | Digital Subscriptions | `DISCRETIONARY` | ₱50 – ₱150/mo |
| | Unexpected School Buffer | `CONTINGENCY` | ₱50 – ₱200 |

### Default 1-Tap Quick-Log Presets
- **Commute / Fare**: `₱30.00` (`3000` centavos)
- **Campus Lunch**: `₱75.00` (`7500` centavos)
- **Printing / Photocopy**: `₱20.00` (`2000` centavos)
- **Mobile Data Pass**: `₱25.00` (`2500` centavos)

---

## 6. Retention, Analytics & Group Pot Rules

- **Allowance Cycles Supported**: `DAILY`, `WEEKLY`, `BIWEEKLY`, `MONTHLY`, and `IRREGULAR` (manual target end date or "stretch for X days").
- **Dual Streaks**:
  - `UNDER_BUDGET_DAYS` (**primary daily streak**): Increments when total personal spending for the completed calendar day $\le S_{ceiling}$ (realistic for commuting students).
  - `NO_SPEND_DAYS` (**bonus badge**): Increments when personal spending for the day equals `₱0.00`.
- **Weekly Burn-Rate Curve**: Compares cumulative personal daily spending against the linear planned spending cap for the current cycle. Entering **> 115%** of expected day-N pace triggers an **amber warning**; exceeding **100%** of total period budget triggers **red**.
- **Net Savings Rate Benchmark**:
  $$\text{Net Savings Rate} = \frac{\text{Personal Savings Transfers + Sweeps}}{\text{Personal Gross Inflows}} \times 100\%$$
  Benchmarked against the **20%** target (strictly excluding Shared Pot collections).
- **Campus Leakage Radar (On-Device)**: Flags discretionary/variable categories where rolling 7-day spend exceeds the prior 30-day weekly average by **≥ 30%** (with at least 2 transactions to avoid noise) and translates the delta into concrete campus equivalents (e.g., project supplies or goal ETA days saved).
- **Isolated Shared / Solicited Group Pots**:
  - Tracks individual classmate contributions (`PAID` / `UNPAID` / `PARTIAL`), itemized project expenses, notes, and compressed local receipt images.
  - Supports **1-tap PDF (print layout) & CSV ledger export** so the custodian can drop transparent proof straight into Messenger group chats without requiring classmates to install the app.
