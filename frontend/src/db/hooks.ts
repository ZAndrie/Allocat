import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  computeDualStreaks,
  computeLeakageRadar,
  computeNetSavingsRate,
  computeSafeToSpend,
  computeSemesterDigest,
  computeSpendingBreakdown,
  computeWeeklyBurnRate,
  toLocalDateKey,
  type Account,
  type Bucket,
  type Category,
  type Debt,
  type FixedObligation,
  type LeakageAlert,
  type QuickLogPreset,
  type SafeToSpendResult,
  type SavingsRateResult,
  type SemesterDigestResult,
  type SharedPotContributor,
  type SpendingBreakdownResult,
  type SplitRule,
  type StreakSummary,
  type Transaction,
  type UserProfile,
  type WeeklyBurnRateResult,
} from '../core';
import { db } from './database';

export interface PocketPaceState {
  isLoading: boolean;
  profile: UserProfile | null;
  accounts: Account[];
  buckets: Bucket[];
  categories: Category[];
  transactions: Transaction[];
  splitRules: SplitRule[];
  quickLogPresets: QuickLogPreset[];
  fixedObligations: FixedObligation[];
  debts: Debt[];
  sharedPotContributors: SharedPotContributor[];
  pendingSyncCount: number;
  todayDateKey: string;
  safeToSpend: SafeToSpendResult | null;
  streaks: StreakSummary | null;
  weeklyBurnRate: WeeklyBurnRateResult | null;
  spendingBreakdown: SpendingBreakdownResult | null;
  netSavingsRate: SavingsRateResult | null;
  leakageAlerts: LeakageAlert[];
  semesterDigest: SemesterDigestResult | null;
  defaultAccount: Account | null;
  personalBucket: Bucket | null;
}

export function usePocketPaceState(): PocketPaceState {
  const todayDateKey = toLocalDateKey();

  const raw = useLiveQuery(async () => {
    const [
      profiles,
      accounts,
      buckets,
      categories,
      transactions,
      splitRules,
      quickLogPresets,
      fixedObligations,
      debts,
      sharedPotContributors,
      pendingSyncCount,
    ] = await Promise.all([
      db.userProfile.toArray(),
      db.accounts.toArray(),
      db.buckets.toArray(),
      db.categories.toArray(),
      db.transactions.toArray(),
      db.splitRules.toArray(),
      db.quickLogPresets.toArray(),
      db.fixedObligations.toArray(),
      db.debts.toArray(),
      db.sharedPotContributors.toArray(),
      db.syncOutbox.filter((item) => item.synced_at === null).count(),
    ]);

    return {
      profile: profiles[0] ?? null,
      accounts: accounts
        .filter((a) => !a.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      buckets: buckets.filter((b) => !b.deleted_at),
      categories: categories
        .filter((c) => !c.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      transactions: transactions
        .filter((t) => !t.deleted_at)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
      splitRules: splitRules
        .filter((r) => !r.deleted_at)
        .sort((a, b) => a.priority_order - b.priority_order),
      quickLogPresets: quickLogPresets
        .filter((p) => !p.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      fixedObligations: fixedObligations
        .filter((o) => !o.deleted_at)
        .sort((a, b) => a.due_date.localeCompare(b.due_date)),
      debts: debts
        .filter((d) => !d.deleted_at)
        .sort((a, b) => (a.status === b.status ? 0 : a.status === 'ACTIVE' ? -1 : 1)),
      sharedPotContributors: sharedPotContributors.filter((c) => !c.deleted_at),
      pendingSyncCount,
    };
  }, []);

  const derived = useMemo(() => {
    if (!raw?.profile) {
      return {
        safeToSpend: null,
        streaks: null,
        weeklyBurnRate: null,
        spendingBreakdown: null,
        netSavingsRate: null,
        leakageAlerts: [] as LeakageAlert[],
        semesterDigest: null,
      };
    }

    const safeToSpend = computeSafeToSpend({
      todayDateKey,
      nextAllowanceDate: raw.profile.next_allowance_date,
      rolloverMode: raw.profile.rollover_mode,
      cycleBaseDailyCents: raw.profile.cycle_base_daily_cents,
      yesterdayRolloverCents: raw.profile.yesterday_rollover_cents,
      accounts: raw.accounts,
      buckets: raw.buckets,
      fixedObligations: raw.fixedObligations,
      debts: raw.debts,
      transactions: raw.transactions,
    });

    const streaks = computeDualStreaks({
      todayDateKey,
      dailyCeilingCents: safeToSpend.dailyCeilingCents,
      transactions: raw.transactions,
      profileCreatedAt: raw.profile.created_at,
    });

    const weeklyBurnRate = computeWeeklyBurnRate({
      todayDateKey,
      dailyCeilingCents: safeToSpend.dailyCeilingCents,
      transactions: raw.transactions,
    });

    const spendingBreakdown = computeSpendingBreakdown({
      todayDateKey,
      lookbackDays: 30,
      transactions: raw.transactions,
      categories: raw.categories,
    });

    const netSavingsRate = computeNetSavingsRate({
      todayDateKey,
      lookbackDays: 30,
      transactions: raw.transactions,
      buckets: raw.buckets,
    });

    const leakageAlerts = computeLeakageRadar({
      todayDateKey,
      transactions: raw.transactions,
      categories: raw.categories,
      buckets: raw.buckets,
    });

    const semesterDigest = computeSemesterDigest({
      todayDateKey,
      transactions: raw.transactions,
      categories: raw.categories,
      buckets: raw.buckets,
      debts: raw.debts,
    });

    return {
      safeToSpend,
      streaks,
      weeklyBurnRate,
      spendingBreakdown,
      netSavingsRate,
      leakageAlerts,
      semesterDigest,
    };
  }, [raw, todayDateKey]);

  if (!raw) {
    return {
      isLoading: true,
      profile: null,
      accounts: [],
      buckets: [],
      categories: [],
      transactions: [],
      splitRules: [],
      quickLogPresets: [],
      fixedObligations: [],
      debts: [],
      sharedPotContributors: [],
      pendingSyncCount: 0,
      todayDateKey,
      ...derived,
      defaultAccount: null,
      personalBucket: null,
    };
  }

  const defaultAccount =
    raw.accounts.find((a) => a.is_default) ?? raw.accounts[0] ?? null;
  const personalBucket =
    raw.buckets.find((b) => b.bucket_type === 'PERSONAL_SPENDING') ??
    raw.buckets[0] ??
    null;

  return {
    isLoading: false,
    ...raw,
    todayDateKey,
    ...derived,
    defaultAccount,
    personalBucket,
  };
}
