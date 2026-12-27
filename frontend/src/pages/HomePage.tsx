import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Flame,
  MoonStar,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { toLocalDateKey, type QuickLogPreset } from '../core';
import {
  deleteTransaction,
  logExpense,
  transferBetweenBuckets,
  type AllocatState,
} from '../db';
import { AppIcon } from '../components/Icon';
import { SafeToSpendGauge } from '../components/SafeToSpendGauge';
import { ExpenseSheet } from '../components/ExpenseSheet';
import { IncomeSheet } from '../components/IncomeSheet';
import { useToast } from '../components/ToastContext';

interface HomePageProps {
  state: AllocatState;
}

export function HomePage({ state }: HomePageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [busyPresetId, setBusyPresetId] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState(false);

  const { profile, safeToSpend, defaultAccount, personalBucket, fmt, modules } = state;

  const categoryMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );
  const bucketMap = useMemo(
    () => new Map(state.buckets.map((b) => [b.id, b])),
    [state.buckets]
  );

  const todayTransactions = useMemo(
    () =>
      state.transactions.filter(
        (tx) => toLocalDateKey(tx.occurred_at) === state.todayDateKey
      ),
    [state.transactions, state.todayDateKey]
  );

  const recentTransactions = useMemo(
    () => (todayTransactions.length > 0 ? todayTransactions : state.transactions.slice(0, 7)),
    [todayTransactions, state.transactions]
  );

  const sweepTargetBucket = useMemo(() => {
    if (profile?.default_sweep_bucket_id) {
      const match = state.buckets.find((b) => b.id === profile.default_sweep_bucket_id);
      if (match) return match;
    }
    return state.buckets.find((b) => b.bucket_type === 'SAVINGS_GOAL') ?? null;
  }, [profile, state.buckets]);

  if (!profile || !safeToSpend || !defaultAccount || !personalBucket) {
    return null;
  }

  const handleQuickLog = async (preset: QuickLogPreset) => {
    if (busyPresetId) return;
    setBusyPresetId(preset.id);
    try {
      const tx = await logExpense({
        amountCents: preset.amount_cents,
        categoryId: preset.category_id,
        accountId: preset.default_account_id ?? defaultAccount.id,
        bucketId: preset.default_bucket_id ?? personalBucket.id,
        note: preset.label,
      });

      showToast({
        message: `${preset.label} · -${fmt(preset.amount_cents)}`,
        tone: 'success',
        undoLabel: 'Undo',
        onUndo: async () => {
          await deleteTransaction(tx.id);
          showToast({ message: `Undid ${preset.label}`, tone: 'info' });
        },
      });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Quick-log failed.',
        tone: 'error',
      });
    } finally {
      setBusyPresetId(null);
    }
  };

  const handlePocketSweep = async () => {
    if (!sweepTargetBucket || safeToSpend.rolloverSurplusCents <= 0 || sweeping) return;
    setSweeping(true);
    try {
      const amount = safeToSpend.rolloverSurplusCents;
      const tx = await transferBetweenBuckets({
        fromBucketId: personalBucket.id,
        toBucketId: sweepTargetBucket.id,
        amountCents: amount,
        isSweep: true,
        note: `Pocket Sweep → ${sweepTargetBucket.name}`,
      });
      showToast({
        message: `Swept ${fmt(amount)} to ${sweepTargetBucket.name}!`,
        tone: 'success',
        undoLabel: 'Undo',
        onUndo: async () => {
          await deleteTransaction(tx.id);
          showToast({ message: 'Pocket sweep undone', tone: 'info' });
        },
      });
    } finally {
      setSweeping(false);
    }
  };

  const currentHour = new Date().getHours();
  const isSweepTime = currentHour >= (profile.sweep_prompt_hour ?? 21);

  return (
    <div className="space-y-6">
      {/* Page Header + Primary Actions */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Welcome back, {profile.display_name}
          </h1>
          <p className="text-sm text-slate-500">
            Daily personal cashflow overview · {state.todayDateKey}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExpenseOpen(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-slate-800 transition cursor-pointer"
          >
            <ArrowUpRight className="h-4 w-4 text-rose-400" />
            Log Expense
          </button>
          <button
            type="button"
            onClick={() => setIncomeOpen(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
          >
            <ArrowDownLeft className="h-4 w-4 text-teal-100" />
            Log Income / Inflow
          </button>
        </div>
      </header>

      {/* Top KPI Ribbon (respects Streaks toggle) */}
      {modules.showStreaks && state.streaks && state.netSavingsRate && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-2xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {state.streaks.underBudgetStreak} days
              </div>
              <div className="text-xs font-medium text-slate-500">Under-Budget Streak</div>
            </div>
          </div>

          <div className="rounded-2xl border border-teal-200/80 bg-white p-4 shadow-2xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {state.streaks.noSpendStreak} days
              </div>
              <div className="text-xs font-medium text-slate-500">No-Spend Streak</div>
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-2xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <PiggyBank className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {state.netSavingsRate.ratePercent}%
              </div>
              <div className="text-xs font-medium text-slate-500">
                30d Savings Rate ({state.savingsTargetPercent}% goal)
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <MoonStar className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {fmt(state.streaks.totalSweptCents, { omitDecimalsIfZero: true })}
              </div>
              <div className="text-xs font-medium text-slate-500">Total Swept Savings</div>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Web Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Column (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <SafeToSpendGauge
            result={safeToSpend}
            nextAllowanceDate={profile.next_allowance_date}
            rolloverMode={profile.rollover_mode}
            currencyCode={state.currencyCode}
            onUpdateAllowanceDate={() => navigate('/settings')}
          />

          {/* 1-Tap Quick-Log Chips */}
          {modules.showQuickLog && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Zap className="h-4 w-4 text-amber-500" />
                1-Click Quick-Log Presets
              </h2>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Customize chips
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {state.quickLogPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={busyPresetId !== null}
                  onClick={() => handleQuickLog(preset)}
                  className="group flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-teal-400 hover:bg-white hover:shadow-xs active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white transition">
                      <AppIcon name={preset.icon} className="h-4 w-4" />
                    </div>
                    <Plus className="h-4 w-4 text-slate-300 group-hover:text-teal-600" />
                  </div>
                  <div>
                    <div className="truncate text-xs font-bold text-slate-800">
                      {preset.label}
                    </div>
                    <div className="text-sm font-extrabold text-teal-700 tabular-nums">
                      {fmt(preset.amount_cents, { omitDecimalsIfZero: true })}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
          )}

          {/* Pocket Sweep Banner */}
          {modules.showPocketSweep && sweepTargetBucket && safeToSpend.rolloverSurplusCents > 0 && (
            <section
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isSweepTime
                  ? 'border-indigo-300 bg-indigo-50/90'
                  : 'border-slate-200 bg-white shadow-xs'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  {isSweepTime ? (
                    <MoonStar className="h-5 w-5" />
                  ) : (
                    <Sparkles className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {isSweepTime ? '9:00 PM Pocket Sweep Ready' : 'End-of-Day Pocket Sweep'}
                  </div>
                  <p className="text-xs text-slate-600">
                    Sweep{' '}
                    <strong className="tabular-nums text-indigo-700">
                      {fmt(safeToSpend.rolloverSurplusCents)}
                    </strong>{' '}
                    of today’s unused daily allowance straight into{' '}
                    <strong>{sweepTargetBucket.name}</strong>?
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={sweeping}
                onClick={handlePocketSweep}
                className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
              >
                Sweep Now
              </button>
            </section>
          )}
        </div>

        {/* Right Activity Column (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {todayTransactions.length > 0
                    ? `Today’s Activity (${todayTransactions.length})`
                    : 'Recent Activity'}
                </h2>
                <p className="text-xs text-slate-500">
                  {todayTransactions.length > 0
                    ? 'Live updates against today’s daily cap'
                    : 'No entries logged yet today'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/ledger')}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Full Ledger →
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                <p className="text-xs font-semibold text-slate-600">
                  No transactions recorded yet.
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Click a quick-log preset or Log Allowance to begin.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTransactions.slice(0, 8).map((tx) => {
                  const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                  const bkt = tx.bucket_id ? bucketMap.get(tx.bucket_id) : null;
                  const isExpense = tx.transaction_type === 'EXPENSE';
                  const isIncome = tx.transaction_type === 'INCOME';

                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            tx.is_shared_pot
                              ? 'bg-violet-50 text-violet-700'
                              : isIncome
                                ? 'bg-emerald-50 text-emerald-700'
                                : isExpense
                                  ? 'bg-slate-100 text-slate-700'
                                  : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          <AppIcon
                            name={cat?.icon ?? (isIncome ? 'Banknote' : 'Wallet')}
                            className="h-4 w-4"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-slate-800">
                              {tx.note || cat?.name || tx.transaction_type}
                            </span>
                            {tx.is_shared_pot && (
                              <span className="shrink-0 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                                Shared
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {cat?.name ?? bkt?.name ?? tx.transaction_type} ·{' '}
                            {toLocalDateKey(tx.occurred_at)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-extrabold tabular-nums ${
                            isIncome
                              ? 'text-emerald-700'
                              : isExpense
                                ? 'text-slate-900'
                                : 'text-indigo-700'
                          }`}
                        >
                          {isIncome ? '+' : isExpense ? '-' : ''}
                          {fmt(tx.amount_cents)}
                        </span>
                        <button
                          type="button"
                          aria-label="Delete transaction"
                          onClick={async () => {
                            await deleteTransaction(tx.id);
                            showToast({
                              message: 'Transaction deleted & balance restored',
                              tone: 'info',
                            });
                          }}
                          className="rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Centered Web Modals */}
      <ExpenseSheet
        isOpen={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        accounts={state.accounts}
        buckets={state.buckets}
        categories={state.categories}
        defaultAccountId={defaultAccount.id}
        defaultBucketId={personalBucket.id}
        simpleWalletMode={profile.simple_wallet_mode}
      />

      <IncomeSheet
        isOpen={incomeOpen}
        onClose={() => setIncomeOpen(false)}
        profile={profile}
        accounts={state.accounts}
        buckets={state.buckets}
        splitRules={state.splitRules}
        defaultAccountId={defaultAccount.id}
      />
    </div>
  );
}
