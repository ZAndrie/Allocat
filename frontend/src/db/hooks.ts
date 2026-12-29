import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  DEFAULT_TRACKER_MODULES,
  computeDualStreaks,
  computeLeakageRadar,
  computeNetSavingsRate,
  computeSafeToSpend,
  computeSemesterDigest,
  computeSpendingBreakdown,
  computeWeeklyBurnRate,
  formatMoney,
  toLocalDateKey,
  type Account,
  type Bucket,
  type Category,
  type ColorThemeId,
  type CurrencyCode,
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
  type TrackerModulesConfig,
  type Transaction,
  type UserProfile,
  type WeeklyBurnRateResult,
} from '../core';
import {
  clearTabSessionMarkers,
  enforceBrowserSessionOnBoot,
  markTabSessionActive,
  SESSION_CHANNEL_NAME,
  touchTabAlive,
  verifyRemoteSession,
} from './auth';
import { db, type AuthAccountRecord } from './database';
import { syncNow } from './sync';

export interface AllocatState {
  isLoading: boolean;
  isAuthenticated: boolean;
  authAccount: AuthAccountRecord | null;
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
  lastSyncedAt: string | null;
  hasRemoteSession: boolean;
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
  currencyCode: CurrencyCode;
  colorTheme: ColorThemeId;
  savingsTargetPercent: number;
  modules: TrackerModulesConfig;
  fmt: (cents: number, opts?: { showSign?: boolean; omitDecimalsIfZero?: boolean }) => string;
}

export function useAllocatState(): AllocatState {
  const todayDateKey = toLocalDateKey();
  const [bootChecked, setBootChecked] = useState(false);

  useEffect(() => {
    let active = true;

    void enforceBrowserSessionOnBoot().then((status) => {
      if (!active) return;
      setBootChecked(true);
      if (status === 'kept') {
        void verifyRemoteSession().then((valid) => {
          if (valid) void syncNow();
        });
      }
    });

    const onOnline = () => {
      void verifyRemoteSession().then((valid) => {
        if (valid) void syncNow();
      });
    };

    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const raw = useLiveQuery(async () => {
    const session = await db.authSession.get('current');
    if (!session) {
      return {
        isAuthenticated: false,
        authAccount: null as AuthAccountRecord | null,
        profile: null as UserProfile | null,
        accounts: [] as Account[],
        buckets: [] as Bucket[],
        categories: [] as Category[],
        transactions: [] as Transaction[],
        splitRules: [] as SplitRule[],
        quickLogPresets: [] as QuickLogPreset[],
        fixedObligations: [] as FixedObligation[],
        debts: [] as Debt[],
        sharedPotContributors: [] as SharedPotContributor[],
        pendingSyncCount: 0,
        lastSyncedAt: null as string | null,
        hasRemoteSession: false,
      };
    }

    const uid = session.user_id;
    const [
      authAccount,
      profile,
      accounts,
      buckets,
      categories,
      transactions,
      splitRules,
      quickLogPresets,
      fixedObligations,
      debts,
      pendingSyncCount,
    ] = await Promise.all([
      db.authAccounts.get(uid),
      db.userProfile.get(uid),
      db.accounts.where('user_id').equals(uid).toArray(),
      db.buckets.where('user_id').equals(uid).toArray(),
      db.categories.where('user_id').equals(uid).toArray(),
      db.transactions.where('user_id').equals(uid).toArray(),
      db.splitRules.where('user_id').equals(uid).toArray(),
      db.quickLogPresets.where('user_id').equals(uid).toArray(),
      db.fixedObligations.where('user_id').equals(uid).toArray(),
      db.debts.where('user_id').equals(uid).toArray(),
      db.syncOutbox.filter((item) => item.synced_at === null).count(),
    ]);

    const activeBuckets = buckets.filter((b) => !b.deleted_at);
    const bucketIds = activeBuckets.map((b) => b.id);
    const sharedPotContributors =
      bucketIds.length > 0
        ? (
            await db.sharedPotContributors
              .where('bucket_id')
              .anyOf(bucketIds)
              .toArray()
          ).filter((c) => !c.deleted_at)
        : [];

    return {
      isAuthenticated: Boolean(authAccount),
      authAccount: authAccount ?? null,
      profile: profile ?? null,
      accounts: accounts
        .filter((a) => !a.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      buckets: activeBuckets,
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
      sharedPotContributors,
      pendingSyncCount,
      lastSyncedAt: session.last_synced_at ?? null,
      hasRemoteSession: Boolean(session.token),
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
      targetPercent: raw.profile.savings_target_percent ?? 20,
    });

    const leakageAlerts = computeLeakageRadar({
      todayDateKey,
      transactions: raw.transactions,
      categories: raw.categories,
      buckets: raw.buckets,
      currencyCode: raw.profile.currency_code ?? 'PHP',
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

  const currencyCode: CurrencyCode = raw?.profile?.currency_code ?? 'PHP';
  const colorTheme: ColorThemeId = raw?.profile?.color_theme ?? 'charcoal-emerald';
  const savingsTargetPercent = raw?.profile?.savings_target_percent ?? 20;
  const modules: TrackerModulesConfig = {
    ...DEFAULT_TRACKER_MODULES,
    ...(raw?.profile?.enabled_modules ?? {}),
  };
  const fmt = (
    cents: number,
    opts?: { showSign?: boolean; omitDecimalsIfZero?: boolean }
  ) => formatMoney(cents, currencyCode, opts);

  const authenticatedUserId =
    bootChecked && raw?.isAuthenticated && raw.authAccount ? raw.authAccount.id : null;

  // Keep this tab's alive marker fresh (survives F5 reloads; catches tab/browser close & PC shutdown)
  // and respond to sibling tabs so opening a second tab does not log out an active session.
  useEffect(() => {
    if (!authenticatedUserId) return;

    markTabSessionActive(authenticatedUserId);

    const stampAlive = () => touchTabAlive();
    const interval = window.setInterval(stampAlive, 5_000);
    window.addEventListener('pagehide', stampAlive);
    window.addEventListener('beforeunload', stampAlive);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent) => {
          const data = event.data as { type?: string; requestId?: string } | undefined;
          if (data?.type === 'SESSION_PING' && data.requestId) {
            channel?.postMessage({
              type: 'SESSION_ALIVE',
              requestId: data.requestId,
              userId: authenticatedUserId,
            });
          } else if (data?.type === 'SESSION_LOGOUT') {
            clearTabSessionMarkers();
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pagehide', stampAlive);
      window.removeEventListener('beforeunload', stampAlive);
      try {
        channel?.close();
      } catch {
        // Ignore close errors
      }
    };
  }, [authenticatedUserId]);

  if (!raw || !bootChecked) {
    return {
      isLoading: true,
      isAuthenticated: false,
      authAccount: null,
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
      lastSyncedAt: null,
      hasRemoteSession: false,
      todayDateKey,
      ...derived,
      defaultAccount: null,
      personalBucket: null,
      currencyCode,
      colorTheme,
      savingsTargetPercent,
      modules,
      fmt,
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
    currencyCode,
    colorTheme,
    savingsTargetPercent,
    modules,
    fmt,
  };
}
