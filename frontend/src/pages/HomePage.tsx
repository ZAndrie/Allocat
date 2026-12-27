import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Flame,
  MoonStar,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  WifiOff,
  Zap,
} from 'lucide-react';
import { formatPHP, toLocalDateKey, type QuickLogPreset } from '../core';
import {
  deleteTransaction,
  logExpense,
  transferBetweenBuckets,
  type PocketPaceState,
} from '../db';
import { AppIcon } from '../components/Icon';
import { SafeToSpendGauge } from '../components/SafeToSpendGauge';
import { ExpenseSheet } from '../components/ExpenseSheet';
import { IncomeSheet } from '../components/IncomeSheet';
import { useToast } from '../components/ToastContext';

interface HomePageProps {
  state: PocketPaceState;
}

export function HomePage({ state }: HomePageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [busyPresetId, setBusyPresetId] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState(false);
  const [isOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const { profile, safeToSpend, defaultAccount, personalBucket } = state;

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

  // 3-Second One-Tap Quick-Log with instant Undo toast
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
        message: `${preset.label} · -${formatPHP(preset.amount_cents)}`,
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
        message: `Swept ${formatPHP(amount)} to ${sweepTargetBucket.name}!`,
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
    <div className="space-y-5 pb-4">
      {/* Compact Header */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Hi, {profile.display_name}
          </p>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            PocketPace
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              Local-First
            </span>
          )}
          <button
            type="button"
            aria-label="Settings"
            onClick={() => navigate('/settings')}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Dual Streak & Swept Ribbon (Feature D) */}
      {state.streaks && (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 flex items-center gap-2">
            <Flame className="h-4 w-4 shrink-0 text-amber-600" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-amber-950 tabular-nums">
                {state.streaks.underBudgetStreak}d
              </div>
              <div className="truncate text-[10px] font-medium text-amber-800">
                Under-cap
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-teal-600" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-teal-950 tabular-nums">
                {state.streaks.noSpendStreak}d
              </div>
              <div className="truncate text-[10px] font-medium text-teal-800">
                No-Spend
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-2">
            <div className="text-xs font-extrabold text-indigo-950 tabular-nums truncate">
              {formatPHP(state.streaks.totalSweptCents, { omitDecimalsIfZero: true })}
            </div>
            <div className="truncate text-[10px] font-medium text-indigo-800">
              Swept total
            </div>
          </div>
        </div>
      )}

      {/* Hero Daily Safe-to-Spend Gauge */}
      <SafeToSpendGauge
        result={safeToSpend}
        nextAllowanceDate={profile.next_allowance_date}
        rolloverMode={profile.rollover_mode}
        onUpdateAllowanceDate={() => navigate('/settings')}
      />

      {/* Primary Action Pair */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setExpenseOpen(true)}
          className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 px-4 text-sm font-bold text-white shadow-sm active:scale-[0.98] transition"
        >
          <ArrowUpRight className="h-4 w-4 text-rose-400" />
          Log Expense
        </button>
        <button
          type="button"
          onClick={() => setIncomeOpen(true)}
          className="flex items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3.5 px-4 text-sm font-bold text-white shadow-sm active:scale-[0.98] transition"
        >
          <ArrowDownLeft className="h-4 w-4 text-teal-100" />
          Log Inflow
        </button>
      </div>

      {/* 1-Tap Quick-Log Chips */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            1-Tap Quick Log
          </h2>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            Edit chips
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {state.quickLogPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={busyPresetId !== null}
              onClick={() => handleQuickLog(preset)}
              className="group flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-3 py-2.5 text-left shadow-2xs transition hover:border-teal-400 active:scale-[0.97] disabled:opacity-60"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white transition">
                  <AppIcon name={preset.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-800">
                    {preset.label}
                  </div>
                  <div className="text-xs font-extrabold text-teal-700 tabular-nums">
                    {formatPHP(preset.amount_cents, { omitDecimalsIfZero: true })}
                  </div>
                </div>
              </div>
              <Plus className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-teal-600" />
            </button>
          ))}
        </div>
      </section>

      {/* Evening / Anytime Pocket Sweep Card */}
      {sweepTargetBucket && safeToSpend.rolloverSurplusCents > 0 && (
        <section
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
            isSweepTime
              ? 'border-indigo-300 bg-indigo-50/90'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              {isSweepTime ? (
                <MoonStar className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">
                {isSweepTime ? '9 PM Pocket Sweep Ready' : 'Sweep Today’s Surplus'}
              </div>
              <p className="text-[11px] text-slate-600">
                Move{' '}
                <strong className="tabular-nums text-indigo-700">
                  {formatPHP(safeToSpend.rolloverSurplusCents)}
                </strong>{' '}
                into {sweepTargetBucket.name}?
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sweeping}
            onClick={handlePocketSweep}
            className="shrink-0 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
          >
            Sweep
          </button>
        </section>
      )}

      {/* Today's Activity */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Today’s Activity ({todayTransactions.length})
          </h2>
          <button
            type="button"
            onClick={() => navigate('/ledger')}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            View all
          </button>
        </div>

        {todayTransactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-6 text-center">
            <p className="text-xs font-semibold text-slate-600">
              No transactions logged yet today.
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Tap a quick-log chip above or log your allowance drop.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
            {todayTransactions.slice(0, 8).map((tx) => {
              const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
              const bkt = tx.bucket_id ? bucketMap.get(tx.bucket_id) : null;
              const isExpense = tx.transaction_type === 'EXPENSE';
              const isIncome = tx.transaction_type === 'INCOME';

              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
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
                          <span className="shrink-0 rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                            Shared
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {cat?.name ?? bkt?.name ?? tx.transaction_type}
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
                      {formatPHP(tx.amount_cents)}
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
                      className="rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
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

      {/* Modals */}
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
