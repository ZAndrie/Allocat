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
  type ManagedRecordItem,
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
  isPersistentDevice,
  LAST_ACTIVITY_STORAGE_KEY,
  LOGOUT_BROADCAST_STORAGE_KEY,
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
  archivedRecords: ManagedRecordItem[];
  trashedRecords: ManagedRecordItem[];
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
  const [sessionSyncTick, setSessionSyncTick] = useState(0);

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
        archivedRecords: [] as ManagedRecordItem[],
        trashedRecords: [] as ManagedRecordItem[],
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

    const activeBuckets = buckets.filter((b) => !b.deleted_at && !b.archived_at);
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

    const catNameById = new Map(categories.map((c) => [c.id, c.name]));

    const buildRecordItem = (
      entityType: ManagedRecordItem['entityType'],
      id: string,
      title: string,
      subtitle: string,
      amountCents: number | null,
      timestamp: string
    ): ManagedRecordItem => ({
      id,
      entityType,
      title,
      subtitle,
      amountCents,
      timestamp,
    });

    const archivedRecords: ManagedRecordItem[] = [
      ...transactions
        .filter((t) => !t.deleted_at && Boolean(t.archived_at))
        .map((t) =>
          buildRecordItem(
            'transactions',
            t.id,
            t.note || (t.category_id ? catNameById.get(t.category_id) : null) || t.transaction_type,
            `${t.transaction_type} · ${t.occurred_at.slice(0, 10)}`,
            t.amount_cents,
            t.archived_at!
          )
        ),
      ...accounts
        .filter((a) => !a.deleted_at && Boolean(a.archived_at))
        .map((a) =>
          buildRecordItem(
            'accounts',
            a.id,
            a.name,
            `Wallet · ${a.account_type}`,
            a.current_balance_cents,
            a.archived_at!
          )
        ),
      ...buckets
        .filter((b) => !b.deleted_at && Boolean(b.archived_at))
        .map((b) =>
          buildRecordItem(
            'buckets',
            b.id,
            b.name,
            b.bucket_type === 'SHARED_POT' ? 'Shared Pot' : 'Savings Goal',
            b.current_balance_cents,
            b.archived_at!
          )
        ),
      ...categories
        .filter((c) => !c.deleted_at && Boolean(c.archived_at))
        .map((c) =>
          buildRecordItem('categories', c.id, c.name, 'Category', null, c.archived_at!)
        ),
      ...fixedObligations
        .filter((o) => !o.deleted_at && Boolean(o.archived_at))
        .map((o) =>
          buildRecordItem(
            'fixed_obligations',
            o.id,
            o.title,
            `Bill · Due ${o.due_date}`,
            o.amount_cents,
            o.archived_at!
          )
        ),
      ...debts
        .filter((d) => !d.deleted_at && Boolean(d.archived_at))
        .map((d) =>
          buildRecordItem(
            'debts',
            d.id,
            d.counterparty_name,
            d.direction === 'OWED_BY_ME' ? 'Debt (I Owe)' : 'Debt (Owed to Me)',
            d.remaining_cents,
            d.archived_at!
          )
        ),
    ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const trashedRecords: ManagedRecordItem[] = [
      ...transactions
        .filter((t) => Boolean(t.deleted_at))
        .map((t) =>
          buildRecordItem(
            'transactions',
            t.id,
            t.note || (t.category_id ? catNameById.get(t.category_id) : null) || t.transaction_type,
            `${t.transaction_type} · ${t.occurred_at.slice(0, 10)}`,
            t.amount_cents,
            t.deleted_at!
          )
        ),
      ...accounts
        .filter((a) => Boolean(a.deleted_at))
        .map((a) =>
          buildRecordItem(
            'accounts',
            a.id,
            a.name,
            `Wallet · ${a.account_type}`,
            a.current_balance_cents,
            a.deleted_at!
          )
        ),
      ...buckets
        .filter((b) => Boolean(b.deleted_at))
        .map((b) =>
          buildRecordItem(
            'buckets',
            b.id,
            b.name,
            b.bucket_type === 'SHARED_POT' ? 'Shared Pot' : 'Savings Goal',
            b.current_balance_cents,
            b.deleted_at!
          )
        ),
      ...categories
        .filter((c) => Boolean(c.deleted_at))
        .map((c) =>
          buildRecordItem('categories', c.id, c.name, 'Category', null, c.deleted_at!)
        ),
      ...fixedObligations
        .filter((o) => Boolean(o.deleted_at))
        .map((o) =>
          buildRecordItem(
            'fixed_obligations',
            o.id,
            o.title,
            `Bill · Due ${o.due_date}`,
            o.amount_cents,
            o.deleted_at!
          )
        ),
      ...debts
        .filter((d) => Boolean(d.deleted_at))
        .map((d) =>
          buildRecordItem(
            'debts',
            d.id,
            d.counterparty_name,
            d.direction === 'OWED_BY_ME' ? 'Debt (I Owe)' : 'Debt (Owed to Me)',
            d.remaining_cents,
            d.deleted_at!
          )
        ),
    ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    return {
      isAuthenticated: Boolean(authAccount),
      authAccount: authAccount ?? null,
      profile: profile ?? null,
      accounts: accounts
        .filter((a) => !a.deleted_at && !a.archived_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      buckets: activeBuckets,
      categories: categories
        .filter((c) => !c.deleted_at && !c.archived_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      transactions: transactions
        .filter((t) => !t.deleted_at && !t.archived_at)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
      splitRules: splitRules
        .filter((r) => !r.deleted_at)
        .sort((a, b) => a.priority_order - b.priority_order),
      quickLogPresets: quickLogPresets
        .filter((p) => !p.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order),
      fixedObligations: fixedObligations
        .filter((o) => !o.deleted_at && !o.archived_at)
        .sort((a, b) => a.due_date.localeCompare(b.due_date)),
      debts: debts
        .filter((d) => !d.deleted_at && !d.archived_at)
        .sort((a, b) => (a.status === b.status ? 0 : a.status === 'ACTIVE' ? -1 : 1)),
      sharedPotContributors,
      archivedRecords,
      trashedRecords,
      pendingSyncCount,
      lastSyncedAt: session.last_synced_at ?? null,
      hasRemoteSession: Boolean(session.token),
    };
  }, [sessionSyncTick]);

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

  // Keep this tab's alive marker fresh (survives F5 reloads; catches tab/browser close & PC shutdown),
  // respond to sibling tab pings, and IMMEDIATELY sign out this tab whenever the same user
  // logs out in any other open tab (via BroadcastChannel, localStorage storage event, or tab focus).
  useEffect(() => {
    if (!authenticatedUserId) return;

    markTabSessionActive(authenticatedUserId);

    let handledLogout = false;
    const handleRemoteTabLogout = (logoutUserId?: string | null) => {
      if (handledLogout) return;
      if (logoutUserId && logoutUserId !== authenticatedUserId) return;
      handledLogout = true;
      clearTabSessionMarkers();
      setSessionSyncTick((n) => n + 1);
      window.dispatchEvent(new CustomEvent('allocat:cross-tab-logout'));
    };

    const stampAlive = () => touchTabAlive();
    const interval = window.setInterval(stampAlive, 5_000);
    window.addEventListener('pagehide', stampAlive);
    window.addEventListener('beforeunload', stampAlive);

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== LOGOUT_BROADCAST_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as { userId?: string | null };
        handleRemoteTabLogout(parsed.userId ?? null);
      } catch {
        handleRemoteTabLogout(null);
      }
    };
    window.addEventListener('storage', handleStorage);

    const LIVE_SYNC_INTERVAL_MS = 6_000;
    const LIVE_SYNC_MIN_GAP_MS = 2_500;
    const ACTIVE_SYNC_WINDOW_MS = 5 * 60 * 1000; // Pause live polling after 5 min idle so 10-min security timeout remains strict
    let lastLiveSyncAt = 0;

    const triggerLivePull = (force = false) => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const now = Date.now();
      if (!force && now - lastLiveSyncAt < LIVE_SYNC_MIN_GAP_MS) return;

      // On desktop PC browsers, stop background polling once user has been idle > 5 min
      // so the strict 10-minute inactivity timeout remains enforced.
      if (!force && !isPersistentDevice()) {
        try {
          const rawLast =
            typeof localStorage !== 'undefined'
              ? localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY)
              : null;
          const lastAct = rawLast ? Number(rawLast) : NaN;
          if (Number.isFinite(lastAct) && lastAct > 0 && now - lastAct > ACTIVE_SYNC_WINDOW_MS) {
            return;
          }
        } catch {
          // Ignore storage errors
        }
      }

      lastLiveSyncAt = now;
      void syncNow();
    };

    const liveSyncInterval = window.setInterval(() => triggerLivePull(false), LIVE_SYNC_INTERVAL_MS);

    const handleWindowFocus = () => {
      triggerLivePull(false);
    };
    window.addEventListener('focus', handleWindowFocus);

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      void db.authSession.get('current').then((current) => {
        if (!current || current.user_id !== authenticatedUserId) {
          handleRemoteTabLogout(authenticatedUserId);
        } else {
          triggerLivePull(true);
        }
      });
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent) => {
          const data = event.data as
            | { type?: string; requestId?: string; userId?: string | null }
            | undefined;
          if (data?.type === 'SESSION_PING' && data.requestId) {
            channel?.postMessage({
              type: 'SESSION_ALIVE',
              requestId: data.requestId,
              userId: authenticatedUserId,
            });
          } else if (data?.type === 'SESSION_LOGOUT') {
            handleRemoteTabLogout(data.userId ?? null);
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.clearInterval(interval);
      window.clearInterval(liveSyncInterval);
      window.removeEventListener('pagehide', stampAlive);
      window.removeEventListener('beforeunload', stampAlive);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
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
      archivedRecords: [],
      trashedRecords: [],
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
