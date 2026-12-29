import { calendarDaysBetween, toLocalDateKey } from './money';
import type {
  Account,
  Bucket,
  Debt,
  FixedObligation,
  RolloverMode,
  Transaction,
} from './types';

export type SafeToSpendStatus =
  | 'HEALTHY'
  | 'CAUTION'
  | 'OVERSPENT_TODAY'
  | 'DEFICIT';

export interface SafeToSpendInput {
  todayDateKey: string; // YYYY-MM-DD
  nextAllowanceDate: string | null | undefined; // YYYY-MM-DD, or null/empty for flexible mode
  rolloverMode: RolloverMode;
  cycleBaseDailyCents?: number | null;
  yesterdayRolloverCents?: number;
  accounts: Account[];
  buckets: Bucket[];
  fixedObligations: FixedObligation[];
  debts?: Debt[];
  transactions: Transaction[];
}

export interface SafeToSpendResult {
  liquidCashCents: number;
  lockedBucketsCents: number;
  sharedPotsCents: number;
  fixedObligationsCents: number;
  spendablePoolCents: number;
  openingSpendablePoolCents: number;
  isFlexibleBudget: boolean;
  daysRemaining: number;
  rawDaysRemaining: number;
  isCycleOverdue: boolean;
  spentTodayCents: number;
  sweptTodayCents: number;
  dailyCeilingCents: number;
  remainingTodayCents: number;
  rolloverSurplusCents: number;
  percentRemaining: number;
  status: SafeToSpendStatus;
  /** Reconciles total accounts vs total buckets (should always be 0) */
  ledgerDiscrepancyCents: number;
}

/**
 * Canonical Two-Stage Daily Safe-to-Spend Engine (Formulas 1 & 2).
 *
 * Stage 1 computes the opening spendable pool before today's personal spending so
 * logging an expense during the day shrinks `remainingTodayCents` 1-for-1 instead
 * of distorting the start-of-day ceiling.
 */
export function computeSafeToSpend(input: SafeToSpendInput): SafeToSpendResult {
  const activeAccounts = input.accounts.filter((a) => !a.deleted_at);
  const activeBuckets = input.buckets.filter((b) => !b.deleted_at);
  const activeObligations = input.fixedObligations.filter(
    (o) => !o.deleted_at && !o.is_paid
  );
  const activeDebts = (input.debts ?? []).filter(
    (d) => !d.deleted_at && d.status === 'ACTIVE' && d.direction === 'OWED_BY_ME'
  );
  const activeTransactions = input.transactions.filter((t) => !t.deleted_at);

  const liquidCashCents = activeAccounts.reduce(
    (sum, a) => sum + a.current_balance_cents,
    0
  );

  const totalBucketBalanceCents = activeBuckets.reduce(
    (sum, b) => sum + b.current_balance_cents,
    0
  );

  const sharedPotsCents = activeBuckets
    .filter((b) => b.bucket_type === 'SHARED_POT')
    .reduce((sum, b) => sum + b.current_balance_cents, 0);

  const lockedBucketsCents = activeBuckets
    .filter(
      (b) =>
        b.bucket_type !== 'SHARED_POT' &&
        b.bucket_type !== 'PERSONAL_SPENDING' &&
        b.is_locked
    )
    .reduce((sum, b) => sum + b.current_balance_cents, 0);

  // Build map of locked debt-payoff buckets to prevent double-counting debt due dates
  const bucketBalanceById = new Map<string, number>();
  for (const b of activeBuckets) {
    if (b.is_locked) {
      bucketBalanceById.set(b.id, b.current_balance_cents);
    }
  }

  const normalizedNextDate =
    typeof input.nextAllowanceDate === 'string' && input.nextAllowanceDate.trim().length > 0
      ? input.nextAllowanceDate.trim()
      : null;
  const isFlexibleBudget = normalizedNextDate === null;

  // In flexible mode (no fixed payday), reserve bills/debts due within the next 30 days
  const flexibleCutoffKey = (() => {
    const [y, m, d] = input.todayDateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + 30);
    return toLocalDateKey(dt);
  })();
  const obligationCutoffDate = normalizedNextDate ?? flexibleCutoffKey;

  // Fixed obligations due on or before next allowance date (or next 30 days if flexible)
  const obligationsDueCents = activeObligations
    .filter((o) => o.due_date <= obligationCutoffDate)
    .reduce((sum, o) => sum + o.amount_cents, 0);

  // Upcoming debts owed by the user due on or before cutoff,
  // subtracting any locked balance already reserved in a linked DEBT_PAYOFF bucket
  const uncoveredDebtDueCents = activeDebts
    .filter(
      (d) => d.target_due_date !== null && d.target_due_date <= obligationCutoffDate
    )
    .reduce((sum, d) => {
      const reserved = d.linked_bucket_id
        ? (bucketBalanceById.get(d.linked_bucket_id) ?? 0)
        : 0;
      return sum + Math.max(0, d.remaining_cents - reserved);
    }, 0);

  const fixedObligationsCents = obligationsDueCents + uncoveredDebtDueCents;

  // Remaining liquid cash after locked savings, isolated shared pots, and upcoming fixed obligations
  const spendablePoolCents =
    liquidCashCents - lockedBucketsCents - sharedPotsCents - fixedObligationsCents;

  // Aggregate today's personal expenses & sweeps (strictly excluding shared pots)
  let spentTodayCents = 0;
  let sweptTodayCents = 0;

  for (const tx of activeTransactions) {
    if (tx.is_shared_pot) continue;
    const txDateKey = toLocalDateKey(tx.occurred_at);
    if (txDateKey !== input.todayDateKey) continue;

    if (tx.transaction_type === 'EXPENSE') {
      spentTodayCents += tx.amount_cents;
    } else if (tx.transaction_type === 'SWEEP') {
      sweptTodayCents += tx.amount_cents;
    }
  }

  // Reconstruct start-of-day spendable pool before today's personal outflow
  const openingSpendablePoolCents =
    spendablePoolCents + spentTodayCents + sweptTodayCents;

  const rawDaysRemaining = normalizedNextDate
    ? calendarDaysBetween(input.todayDateKey, normalizedNextDate)
    : 1;
  const isCycleOverdue = normalizedNextDate !== null && rawDaysRemaining <= 0;
  const daysRemaining = normalizedNextDate ? Math.max(1, rawDaysRemaining) : 1;

  let dailyCeilingCents: number;

  if (openingSpendablePoolCents <= 0) {
    dailyCeilingCents = 0;
  } else if (isFlexibleBudget) {
    // Flexible budget mode: no forced payday division — show full available spendable pool
    dailyCeilingCents = openingSpendablePoolCents;
  } else if (
    input.rolloverMode === 'CARRY_TOMORROW' &&
    typeof input.cycleBaseDailyCents === 'number' &&
    input.cycleBaseDailyCents > 0
  ) {
    const carried = Math.max(0, input.yesterdayRolloverCents ?? 0);
    dailyCeilingCents = Math.min(
      openingSpendablePoolCents,
      input.cycleBaseDailyCents + carried
    );
  } else {
    // Dynamic spread across remaining cycle days (conservative floor rounding)
    dailyCeilingCents = Math.floor(openingSpendablePoolCents / daysRemaining);
  }

  const remainingTodayCents =
    dailyCeilingCents - spentTodayCents - sweptTodayCents;

  // Formula 2: Rollover surplus available for Pocket Sweep or tomorrow
  const rolloverSurplusCents = Math.max(0, remainingTodayCents);

  let status: SafeToSpendStatus;
  if (spendablePoolCents < 0) {
    status = 'DEFICIT';
  } else if (remainingTodayCents < 0) {
    status = 'OVERSPENT_TODAY';
  } else if (
    dailyCeilingCents > 0 &&
    remainingTodayCents / dailyCeilingCents <= 0.25
  ) {
    status = 'CAUTION';
  } else {
    status = 'HEALTHY';
  }

  const percentRemaining =
    dailyCeilingCents <= 0
      ? 0
      : Math.max(
          0,
          Math.min(100, Math.round((remainingTodayCents / dailyCeilingCents) * 100))
        );

  return {
    liquidCashCents,
    lockedBucketsCents,
    sharedPotsCents,
    fixedObligationsCents,
    spendablePoolCents,
    openingSpendablePoolCents,
    isFlexibleBudget,
    daysRemaining,
    rawDaysRemaining,
    isCycleOverdue,
    spentTodayCents,
    sweptTodayCents,
    dailyCeilingCents,
    remainingTodayCents,
    rolloverSurplusCents,
    percentRemaining,
    status,
    ledgerDiscrepancyCents: liquidCashCents - totalBucketBalanceCents,
  };
}
