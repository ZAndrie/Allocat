import { addDaysToDateKey, formatShortDate, toLocalDateKey } from './money';
import type {
  Bucket,
  Category,
  CategoryDomain,
  FinancialNature,
  Transaction,
} from './types';

export interface BurnRatePoint {
  dayIndex: number; // 1..N
  dateKey: string;
  label: string;
  dailySpendCents: number;
  actualCumulativeCents: number;
  plannedCumulativeCents: number;
  isFuture: boolean;
}

export type BurnRateStatus = 'ON_TRACK' | 'AMBER_WARNING' | 'RED_OVER';

export interface WeeklyBurnRateResult {
  windowDays: number;
  startDateKey: string;
  endDateKey: string;
  plannedBudgetCents: number;
  actualSpentCents: number;
  plannedToDateCents: number;
  paceRatio: number; // actual / plannedToDate
  status: BurnRateStatus;
  projectedDepletionDay: number | null;
  summaryText: string;
  points: BurnRatePoint[];
}

/**
 * Computes a 7-day rolling or current-week cumulative burn-rate comparison curve.
 * Strictly excludes `is_shared_pot` expenses.
 */
export function computeWeeklyBurnRate(input: {
  todayDateKey: string;
  dailyCeilingCents: number;
  transactions: Transaction[];
  windowDays?: number;
}): WeeklyBurnRateResult {
  const windowDays = input.windowDays ?? 7;
  // Align window to current Monday..Sunday or last 7 days ending today + remaining days of week
  const todayDate = new Date(`${input.todayDateKey}T12:00:00Z`);
  const dayOfWeek = todayDate.getUTCDay(); // 0=Sun..6=Sat
  const offsetFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const startDateKey = addDaysToDateKey(input.todayDateKey, -offsetFromMonday);
  const endDateKey = addDaysToDateKey(startDateKey, windowDays - 1);

  const dailyTotals = new Map<string, number>();
  for (const tx of input.transactions) {
    if (tx.deleted_at || tx.is_shared_pot || tx.transaction_type !== 'EXPENSE') {
      continue;
    }
    const key = toLocalDateKey(tx.occurred_at);
    if (key >= startDateKey && key <= endDateKey) {
      dailyTotals.set(key, (dailyTotals.get(key) ?? 0) + tx.amount_cents);
    }
  }

  const dailyPlanCents = Math.max(0, input.dailyCeilingCents);
  const plannedBudgetCents = dailyPlanCents * windowDays;

  const points: BurnRatePoint[] = [];
  let runningActual = 0;
  let actualToToday = 0;
  let plannedToToday = 0;
  let daysElapsed = 0;

  for (let i = 0; i < windowDays; i++) {
    const dateKey = addDaysToDateKey(startDateKey, i);
    const isFuture = dateKey > input.todayDateKey;
    const dailySpend = isFuture ? 0 : (dailyTotals.get(dateKey) ?? 0);
    if (!isFuture) {
      runningActual += dailySpend;
      actualToToday = runningActual;
      plannedToToday = dailyPlanCents * (i + 1);
      daysElapsed = i + 1;
    }

    points.push({
      dayIndex: i + 1,
      dateKey,
      label: formatShortDate(dateKey).split(' ')[1] ?? `D${i + 1}`,
      dailySpendCents: dailySpend,
      actualCumulativeCents: isFuture ? runningActual : runningActual,
      plannedCumulativeCents: dailyPlanCents * (i + 1),
      isFuture,
    });
  }

  const paceRatio =
    plannedToToday <= 0
      ? actualToToday > 0
        ? 2
        : 0
      : actualToToday / plannedToToday;

  const avgDailyActual = daysElapsed > 0 ? actualToToday / daysElapsed : 0;
  const projectedDepletionDay =
    plannedBudgetCents > 0 && avgDailyActual > 0
      ? Math.ceil(plannedBudgetCents / avgDailyActual)
      : null;

  let status: BurnRateStatus = 'ON_TRACK';
  let summaryText = 'Spending pace is safely under your weekly plan.';

  if (plannedBudgetCents > 0 && actualToToday > plannedBudgetCents) {
    status = 'RED_OVER';
    summaryText = 'Weekly spend has exceeded your planned 7-day ceiling.';
  } else if (paceRatio > 1.15 && actualToToday > 0) {
    status = 'AMBER_WARNING';
    summaryText =
      projectedDepletionDay && projectedDepletionDay <= windowDays
        ? `At this pace, your weekly budget hits ₱0 by Day ${projectedDepletionDay}.`
        : 'Current burn rate is running over 15% faster than planned.';
  }

  return {
    windowDays,
    startDateKey,
    endDateKey,
    plannedBudgetCents,
    actualSpentCents: actualToToday,
    plannedToDateCents: plannedToToday,
    paceRatio,
    status,
    projectedDepletionDay,
    summaryText,
    points,
  };
}

export interface CategorySpendItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  domain: CategoryDomain;
  financialNature: FinancialNature;
  totalCents: number;
  count: number;
  sharePercent: number;
}

export interface SpendingBreakdownResult {
  totalExpenseCents: number;
  byCategory: CategorySpendItem[];
  essentialCents: number;
  discretionaryCents: number;
  academicCents: number;
  obligationCents: number;
}

/**
 * Computes personal spending proportions over a date window (default: last 30 days).
 * Strictly excludes `is_shared_pot` expenses.
 */
export function computeSpendingBreakdown(input: {
  todayDateKey: string;
  lookbackDays: number;
  transactions: Transaction[];
  categories: Category[];
}): SpendingBreakdownResult {
  const startKey = addDaysToDateKey(input.todayDateKey, -(input.lookbackDays - 1));
  const catMap = new Map(input.categories.map((c) => [c.id, c]));
  const agg = new Map<string, { total: number; count: number }>();

  let totalExpenseCents = 0;

  for (const tx of input.transactions) {
    if (tx.deleted_at || tx.is_shared_pot || tx.transaction_type !== 'EXPENSE') {
      continue;
    }
    const key = toLocalDateKey(tx.occurred_at);
    if (key < startKey || key > input.todayDateKey) continue;

    const cid =
      tx.category_id && catMap.has(tx.category_id) ? tx.category_id : 'uncategorized';
    const cur = agg.get(cid) ?? { total: 0, count: 0 };
    cur.total += tx.amount_cents;
    cur.count += 1;
    agg.set(cid, cur);
    totalExpenseCents += tx.amount_cents;
  }

  let essentialCents = 0;
  let discretionaryCents = 0;
  let academicCents = 0;
  let obligationCents = 0;

  const byCategory: CategorySpendItem[] = Array.from(agg.entries())
    .map(([cid, stats]) => {
      const cat = catMap.get(cid);
      const nature: FinancialNature = cat?.financial_nature ?? 'DISCRETIONARY';
      if (nature === 'ESSENTIAL') essentialCents += stats.total;
      else if (nature === 'ACADEMIC') academicCents += stats.total;
      else if (nature === 'OBLIGATION') obligationCents += stats.total;
      else discretionaryCents += stats.total;

      return {
        categoryId: cid,
        name: cat?.name ?? 'Uncategorized',
        icon: cat?.icon ?? 'Tag',
        color: cat?.color ?? '#64748B',
        domain: cat?.domain ?? 'PERSONAL_DISCRETIONARY',
        financialNature: nature,
        totalCents: stats.total,
        count: stats.count,
        sharePercent:
          totalExpenseCents > 0
            ? Math.round((stats.total / totalExpenseCents) * 100)
            : 0,
      };
    })
    .sort((a, b) => b.totalCents - a.totalCents);

  return {
    totalExpenseCents,
    byCategory,
    essentialCents,
    discretionaryCents,
    academicCents,
    obligationCents,
  };
}

export interface SavingsRateResult {
  grossPersonalInflowsCents: number;
  savedCents: number;
  sweptCents: number;
  ratePercent: number;
  targetPercent: number;
  meetsTarget: boolean;
  gapToTargetCents: number;
}

/**
 * Computes live Net Savings Rate benchmarked against the 20% target.
 * Excludes SHARED_POT inflows & transfers.
 */
export function computeNetSavingsRate(input: {
  todayDateKey: string;
  lookbackDays: number;
  transactions: Transaction[];
  buckets: Bucket[];
  targetPercent?: number;
}): SavingsRateResult {
  const targetPercent = input.targetPercent ?? 20;
  const startKey = addDaysToDateKey(input.todayDateKey, -(input.lookbackDays - 1));
  const savingsBucketIds = new Set(
    input.buckets
      .filter(
        (b) =>
          !b.deleted_at &&
          (b.bucket_type === 'SAVINGS_GOAL' || b.bucket_type === 'DEBT_PAYOFF')
      )
      .map((b) => b.id)
  );

  let grossPersonalInflowsCents = 0;
  let savedCents = 0;
  let sweptCents = 0;

  for (const tx of input.transactions) {
    if (tx.deleted_at || tx.is_shared_pot) continue;
    const key = toLocalDateKey(tx.occurred_at);
    if (key < startKey || key > input.todayDateKey) continue;

    if (tx.transaction_type === 'INCOME' && tx.inflow_type !== 'SHARED_COLLECTION') {
      grossPersonalInflowsCents += tx.amount_cents;
      if (tx.bucket_id && savingsBucketIds.has(tx.bucket_id)) {
        savedCents += tx.amount_cents;
      }
    } else if (tx.transaction_type === 'SWEEP') {
      sweptCents += tx.amount_cents;
      savedCents += tx.amount_cents;
    } else if (
      tx.transaction_type === 'BUCKET_TRANSFER' &&
      tx.destination_bucket_id &&
      savingsBucketIds.has(tx.destination_bucket_id)
    ) {
      savedCents += tx.amount_cents;
    } else if (
      tx.transaction_type === 'BUCKET_TRANSFER' &&
      tx.bucket_id &&
      savingsBucketIds.has(tx.bucket_id) &&
      (!tx.destination_bucket_id || !savingsBucketIds.has(tx.destination_bucket_id))
    ) {
      // Withdrawing from savings back into spending reduces net savings
      savedCents -= tx.amount_cents;
    }
  }

  const clampedSaved = Math.max(0, savedCents);
  const ratePercent =
    grossPersonalInflowsCents <= 0
      ? 0
      : Math.min(100, Math.round((clampedSaved / grossPersonalInflowsCents) * 100));

  const targetAmountCents = Math.round(
    (grossPersonalInflowsCents * targetPercent) / 100
  );

  return {
    grossPersonalInflowsCents,
    savedCents: clampedSaved,
    sweptCents,
    ratePercent,
    targetPercent,
    meetsTarget: grossPersonalInflowsCents > 0 && ratePercent >= targetPercent,
    gapToTargetCents: Math.max(0, targetAmountCents - clampedSaved),
  };
}

export interface StreakSummary {
  underBudgetStreak: number;
  noSpendStreak: number;
  totalSweptCents: number;
  todayIsNoSpendSoFar: boolean;
  todayIsUnderBudgetSoFar: boolean;
}

/**
 * Evaluates dual streaks accurately from transaction history (backdate-safe).
 * Evaluates completed days up to yesterday, plus live status for today.
 */
export function computeDualStreaks(input: {
  todayDateKey: string;
  dailyCeilingCents: number;
  transactions: Transaction[];
  profileCreatedAt: string;
}): StreakSummary {
  const activeTxs = input.transactions.filter(
    (t) => !t.deleted_at && !t.is_shared_pot
  );

  const spendByDate = new Map<string, number>();
  let totalSweptCents = 0;

  for (const tx of activeTxs) {
    if (tx.transaction_type === 'EXPENSE') {
      const key = toLocalDateKey(tx.occurred_at);
      spendByDate.set(key, (spendByDate.get(key) ?? 0) + tx.amount_cents);
    } else if (tx.transaction_type === 'SWEEP') {
      totalSweptCents += tx.amount_cents;
    }
  }

  const createdKey = toLocalDateKey(input.profileCreatedAt);
  // Look back up to 60 days, bounded by earliest of profile creation or earliest tx
  let earliestKey = createdKey;
  for (const k of spendByDate.keys()) {
    if (k < earliestKey) earliestKey = k;
  }

  const todaySpent = spendByDate.get(input.todayDateKey) ?? 0;
  const todayIsNoSpendSoFar = todaySpent === 0;
  const todayIsUnderBudgetSoFar =
    input.dailyCeilingCents > 0
      ? todaySpent <= input.dailyCeilingCents
      : todaySpent === 0;

  let underBudgetStreak = 0;
  let noSpendStreak = 0;
  let underOpen = true;
  let noSpendOpen = true;

  // Walk backwards starting from today if active (or yesterday for completed streak)
  for (let offset = 0; offset < 60; offset++) {
    const dateKey = addDaysToDateKey(input.todayDateKey, -offset);
    if (dateKey < earliestKey) break;

    const spent = spendByDate.get(dateKey) ?? 0;

    if (underOpen) {
      const ok =
        input.dailyCeilingCents > 0 ? spent <= input.dailyCeilingCents : spent === 0;
      if (ok) underBudgetStreak += 1;
      else underOpen = false;
    }

    if (noSpendOpen) {
      if (spent === 0) noSpendStreak += 1;
      else noSpendOpen = false;
    }

    if (!underOpen && !noSpendOpen) break;
  }

  return {
    underBudgetStreak,
    noSpendStreak,
    totalSweptCents,
    todayIsNoSpendSoFar,
    todayIsUnderBudgetSoFar,
  };
}
