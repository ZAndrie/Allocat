import { computeNetSavingsRate, computeSpendingBreakdown } from './analytics';
import { addDaysToDateKey, formatMoney, toLocalDateKey } from './money';
import type { Bucket, Category, CurrencyCode, Debt, Transaction } from './types';

export interface LeakageAlert {
  id: string;
  severity: 'SPIKE' | 'TIP';
  categoryName: string;
  categoryIcon: string;
  headline: string;
  detail: string;
  tradeoffHint: string;
  percentChange: number | null;
  recentTotalCents: number;
  recentVisitCount: number;
}

/**
 * Feature E: On-Device Campus Leakage Radar.
 *
 * Compares rolling 7-day spend against the prior 21-day weekly average per category
 * to surface non-judgmental campus insights and concrete savings trade-offs.
 */
export function computeLeakageRadar(input: {
  todayDateKey: string;
  transactions: Transaction[];
  categories: Category[];
  buckets: Bucket[];
  currencyCode?: CurrencyCode;
}): LeakageAlert[] {
  const cur = input.currencyCode ?? 'PHP';
  const catMap = new Map(input.categories.map((c) => [c.id, c]));
  const recentStart = addDaysToDateKey(input.todayDateKey, -6); // 7 days inclusive
  const baselineStart = addDaysToDateKey(input.todayDateKey, -27); // prior 21 days (3 weeks)
  const baselineEnd = addDaysToDateKey(input.todayDateKey, -7);

  const recentByCat = new Map<string, { cents: number; count: number }>();
  const baselineByCat = new Map<string, { cents: number; count: number }>();

  for (const tx of input.transactions) {
    if (tx.deleted_at || tx.is_shared_pot || tx.transaction_type !== 'EXPENSE') {
      continue;
    }
    const cid = tx.category_id;
    if (!cid) continue;
    const key = toLocalDateKey(tx.occurred_at);

    if (key >= recentStart && key <= input.todayDateKey) {
      const cur = recentByCat.get(cid) ?? { cents: 0, count: 0 };
      cur.cents += tx.amount_cents;
      cur.count += 1;
      recentByCat.set(cid, cur);
    } else if (key >= baselineStart && key <= baselineEnd) {
      const cur = baselineByCat.get(cid) ?? { cents: 0, count: 0 };
      cur.cents += tx.amount_cents;
      cur.count += 1;
      baselineByCat.set(cid, cur);
    }
  }

  const topGoal = input.buckets.find(
    (b) =>
      !b.deleted_at &&
      b.bucket_type === 'SAVINGS_GOAL' &&
      (b.target_amount_cents ?? 0) > b.current_balance_cents
  );
  const goalLabel = topGoal ? `your ${topGoal.name}` : 'your Emergency Fund';

  const alerts: LeakageAlert[] = [];

  for (const [cid, recent] of recentByCat.entries()) {
    const cat = catMap.get(cid);
    if (!cat || cat.financial_nature === 'OBLIGATION') continue;

    const baseline = baselineByCat.get(cid);
    const baselineWeeklyAvg = baseline ? Math.round(baseline.cents / 3) : 0;

    if (baselineWeeklyAvg > 0 && recent.count >= 2) {
      const pctChange = Math.round(
        ((recent.cents - baselineWeeklyAvg) / baselineWeeklyAvg) * 100
      );
      if (pctChange >= 30) {
        const avgPerVisit = Math.round(recent.cents / recent.count);
        const monthlyPreserve = avgPerVisit * 4;
        alerts.push({
          id: `spike-${cid}`,
          severity: 'SPIKE',
          categoryName: cat.name,
          categoryIcon: cat.icon,
          headline: `${cat.name} is up ${pctChange}% this week`,
          detail: `${formatMoney(recent.cents, cur)} spent across ${recent.count} visits (usual weekly pace: ${formatMoney(baselineWeeklyAvg, cur)}).`,
          tradeoffHint: `Trimming just 1 visit per week (${formatMoney(avgPerVisit, cur, { omitDecimalsIfZero: true })}) frees ${formatMoney(monthlyPreserve, cur, { omitDecimalsIfZero: true })}/month toward ${goalLabel}.`,
          percentChange: pctChange,
          recentTotalCents: recent.cents,
          recentVisitCount: recent.count,
        });
      }
    }
  }

  // Sort biggest spikes first
  alerts.sort((a, b) => (b.percentChange ?? 0) - (a.percentChange ?? 0));

  // Always include a constructive discretionary trade-off tip if user has recent discretionary spend
  const discretionaryTop = Array.from(recentByCat.entries())
    .map(([cid, stats]) => ({ cid, stats, cat: catMap.get(cid) }))
    .filter(
      (x) =>
        x.cat &&
        x.cat.financial_nature === 'DISCRETIONARY' &&
        x.stats.count >= 2 &&
        !alerts.some((a) => a.id === `spike-${x.cid}`)
    )
    .sort((a, b) => b.stats.cents - a.stats.cents)[0];

  if (discretionaryTop?.cat) {
    const avgItem = Math.round(
      discretionaryTop.stats.cents / discretionaryTop.stats.count
    );
    const monthlySaved = avgItem * 4;
    alerts.push({
      id: `tip-${discretionaryTop.cid}`,
      severity: 'TIP',
      categoryName: discretionaryTop.cat.name,
      categoryIcon: discretionaryTop.cat.icon,
      headline: `Small swap opportunity in ${discretionaryTop.cat.name}`,
      detail: `${formatMoney(discretionaryTop.stats.cents, cur)} across ${discretionaryTop.stats.count} entries in the past 7 days.`,
      tradeoffHint: `Skipping 1 item (${formatMoney(avgItem, cur, { omitDecimalsIfZero: true })}) per week preserves ${formatMoney(monthlySaved, cur, { omitDecimalsIfZero: true })}/month toward ${goalLabel}.`,
      percentChange: null,
      recentTotalCents: discretionaryTop.stats.cents,
      recentVisitCount: discretionaryTop.stats.count,
    });
  }

  return alerts.slice(0, 4);
}

export interface SemesterDigestResult {
  periodLabel: string;
  grossPersonalInflowsCents: number;
  totalPersonalExpensesCents: number;
  totalSavedAndSweptCents: number;
  netSavingsRatePercent: number;
  topCategoryName: string | null;
  topCategoryCents: number;
  goalsReachedCount: number;
  activeGoalsCount: number;
  debtsSettledCount: number;
  debtRemainingCents: number;
  sharedPotProtectedCents: number;
  transactionCount: number;
}

/**
 * Phase 3: Semester-End Financial Health Digest (rolling 120-day term summary).
 */
export function computeSemesterDigest(input: {
  todayDateKey: string;
  transactions: Transaction[];
  categories: Category[];
  buckets: Bucket[];
  debts: Debt[];
  lookbackDays?: number;
}): SemesterDigestResult {
  const lookbackDays = input.lookbackDays ?? 120;
  const startKey = addDaysToDateKey(input.todayDateKey, -(lookbackDays - 1));

  const savings = computeNetSavingsRate({
    todayDateKey: input.todayDateKey,
    lookbackDays,
    transactions: input.transactions,
    buckets: input.buckets,
  });

  const breakdown = computeSpendingBreakdown({
    todayDateKey: input.todayDateKey,
    lookbackDays,
    transactions: input.transactions,
    categories: input.categories,
  });

  const activeBuckets = input.buckets.filter((b) => !b.deleted_at);
  const goals = activeBuckets.filter((b) => b.bucket_type === 'SAVINGS_GOAL');
  const goalsReachedCount = goals.filter(
    (g) => (g.target_amount_cents ?? 0) > 0 && g.current_balance_cents >= (g.target_amount_cents ?? 0)
  ).length;

  const sharedPotProtectedCents = activeBuckets
    .filter((b) => b.bucket_type === 'SHARED_POT')
    .reduce((sum, b) => sum + b.current_balance_cents, 0);

  const activeDebts = input.debts.filter((d) => !d.deleted_at);
  const debtsSettledCount = activeDebts.filter((d) => d.status === 'SETTLED').length;
  const debtRemainingCents = activeDebts
    .filter((d) => d.status === 'ACTIVE' && d.direction === 'OWED_BY_ME')
    .reduce((sum, d) => sum + d.remaining_cents, 0);

  const txInPeriod = input.transactions.filter(
    (t) =>
      !t.deleted_at &&
      toLocalDateKey(t.occurred_at) >= startKey &&
      toLocalDateKey(t.occurred_at) <= input.todayDateKey
  ).length;

  return {
    periodLabel: `Last ${lookbackDays} days (Period Digest)`,
    grossPersonalInflowsCents: savings.grossPersonalInflowsCents,
    totalPersonalExpensesCents: breakdown.totalExpenseCents,
    totalSavedAndSweptCents: savings.savedCents,
    netSavingsRatePercent: savings.ratePercent,
    topCategoryName: breakdown.byCategory[0]?.name ?? null,
    topCategoryCents: breakdown.byCategory[0]?.totalCents ?? 0,
    goalsReachedCount,
    activeGoalsCount: goals.length,
    debtsSettledCount,
    debtRemainingCents,
    sharedPotProtectedCents,
    transactionCount: txInPeriod,
  };
}
