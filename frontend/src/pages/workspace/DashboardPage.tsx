import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Flame,
  Lock,
  MoonStar,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  formatShortDate,
  isColorThemeDark,
  toLocalDateKey,
  type QuickLogPreset,
} from '../../core';
import {
  deleteTransaction,
  logExpense,
  transferBetweenBuckets,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { AppIcon, ExpenseSheet, IncomeSheet } from '../../components';

interface DashboardPageProps {
  state: AllocatState;
}

export function DashboardPage({ state }: DashboardPageProps) {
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
    () => (todayTransactions.length > 0 ? todayTransactions : state.transactions.slice(0, 8)),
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

  const isDarkTheme = isColorThemeDark(state.colorTheme);
  const firstName = profile.display_name.trim().split(/\s+/)[0] || profile.display_name;
  const readableToday = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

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

  const isOver =
    safeToSpend.status === 'DEFICIT' || safeToSpend.status === 'OVERSPENT_TODAY';
  const isCaution = safeToSpend.status === 'CAUTION';
  const progressPct = Math.max(0, Math.min(100, safeToSpend.percentRemaining));

  const statusLabel = isOver
    ? safeToSpend.status === 'DEFICIT'
      ? 'Overcommitted'
      : 'Over today’s budget'
    : isCaution
      ? 'Running low today'
      : safeToSpend.isFlexibleBudget
        ? 'Available to spend'
        : 'Safe to spend today';

  const statusColor = isOver ? '#E11D48' : isCaution ? '#D97706' : 'var(--ws-accent)';

  const summaryItems = [
    {
      label: 'Total in wallets',
      value: fmt(safeToSpend.liquidCashCents, { omitDecimalsIfZero: true }),
      icon: Wallet,
      onClick: () => navigate('/wallets'),
    },
    {
      label: 'Locked savings',
      value: fmt(safeToSpend.lockedBucketsCents, { omitDecimalsIfZero: true }),
      icon: Lock,
      onClick: () => navigate('/wallets'),
    },
    ...(modules.showSharedPots
      ? [
          {
            label: 'Shared pots',
            value: fmt(safeToSpend.sharedPotsCents, { omitDecimalsIfZero: true }),
            icon: Users,
            onClick: () => navigate('/wallets'),
          },
        ]
      : []),
    {
      label: 'Upcoming bills',
      value: fmt(safeToSpend.fixedObligationsCents, { omitDecimalsIfZero: true }),
      icon: CalendarClock,
      onClick: () => navigate(modules.showPlan ? '/plan' : '/settings'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* HERO OVERVIEW CARD: Balance + Primary Actions + Clean Summary Strip */}
      <section
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="rounded-2xl border shadow-2xs overflow-hidden"
      >
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Left: Greeting + Main Number + Progress Bar */}
          <div className="space-y-3 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-medium" style={{ color: 'var(--ws-text-muted)' }}>
                Welcome back, <strong style={{ color: 'var(--ws-text)' }}>{firstName}</strong> ·{' '}
                {readableToday}
              </span>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium hover:opacity-85 transition cursor-pointer"
              >
                <CalendarClock className="h-3 w-3" />
                {safeToSpend.isFlexibleBudget || !profile.next_allowance_date
                  ? 'Flexible budget · Set payday'
                  : safeToSpend.isCycleOverdue
                    ? 'Payday reached — update date'
                    : `${safeToSpend.daysRemaining}d left · Next ${formatShortDate(profile.next_allowance_date)}`}
              </button>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div
                className="text-4xl sm:text-[2.75rem] font-normal tracking-[-0.03em] leading-none tabular-nums"
                style={{ color: isOver ? '#E11D48' : 'var(--ws-text)' }}
              >
                {fmt(safeToSpend.remainingTodayCents)}
              </div>
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: statusColor }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: statusColor }}
                />
                {statusLabel}
              </span>
            </div>

            {/* Clean Progress Bar + Plain-English Subtitle */}
            <div className="max-w-md space-y-1.5">
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--ws-surface-muted)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: statusColor,
                  }}
                />
              </div>
              <p className="text-xs tabular-nums" style={{ color: 'var(--ws-text-muted)' }}>
                {safeToSpend.isFlexibleBudget
                  ? `Spent today: ${fmt(safeToSpend.spentTodayCents)} · Remaining spendable pool: ${fmt(safeToSpend.spendablePoolCents)}`
                  : `Today’s limit: ${fmt(safeToSpend.dailyCeilingCents)} · Spent today: ${fmt(safeToSpend.spentTodayCents)}`}
              </p>
            </div>
          </div>

          {/* Right: 2 Clear Everyday Action Buttons */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIncomeOpen(true)}
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-2xs hover:opacity-90 transition cursor-pointer"
            >
              <ArrowDownLeft className="h-4 w-4" />
              Add Money
            </button>
            <button
              type="button"
              onClick={() => setExpenseOpen(true)}
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-2xs hover:opacity-90 transition cursor-pointer"
            >
              <ArrowUpRight className="h-4 w-4" />
              Record Expense
            </button>
          </div>
        </div>

        {safeToSpend.status === 'DEFICIT' && (
          <div className="mx-5 sm:mx-6 mb-4 flex items-start gap-2 rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-600">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Your locked savings and upcoming bills exceed your wallet cash by{' '}
              <strong className="tabular-nums">
                {fmt(Math.abs(safeToSpend.spendablePoolCents))}
              </strong>
              . Add money or adjust a reserve to balance it out.
            </span>
          </div>
        )}

        {/* Quiet Integrated Bottom Breakdown Strip (No Rainbow Clutter) */}
        <div
          style={{
            borderColor: 'var(--ws-border)',
            backgroundColor: 'var(--ws-surface-muted)',
          }}
          className={`grid border-t divide-y sm:divide-y-0 sm:divide-x ${
            summaryItems.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {summaryItems.map(({ label, value, icon: Icon, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              style={{ borderColor: 'var(--ws-border)' }}
              className="px-5 py-3 text-left flex items-center justify-between gap-2 hover:opacity-85 transition cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                  {label}
                </div>
                <div
                  className="mt-0.5 text-base font-bold tabular-nums truncate"
                  style={{ color: 'var(--ws-text)' }}
                >
                  {value}
                </div>
              </div>
              <Icon className="h-4 w-4 shrink-0 opacity-45" style={{ color: 'var(--ws-text)' }} />
            </button>
          ))}
        </div>
      </section>

      {/* Optional Pocket Sweep Strip (Only appears when there is unused daily surplus in payday mode) */}
      {modules.showPocketSweep &&
        !safeToSpend.isFlexibleBudget &&
        sweepTargetBucket &&
        safeToSpend.rolloverSurplusCents > 0 && (
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: isSweepTime ? 'var(--ws-accent)' : 'var(--ws-border)',
            }}
            className="rounded-2xl border px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
          >
            <div className="flex items-center gap-3">
              <span
                style={{
                  backgroundColor: 'var(--ws-accent-soft)',
                  color: 'var(--ws-accent)',
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              >
                {isSweepTime ? <MoonStar className="h-4.5 w-4.5" /> : <Sparkles className="h-4.5 w-4.5" />}
              </span>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                  {isSweepTime ? 'End-of-day savings sweep ready' : 'Move leftover budget to savings'}
                </div>
                <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  Save{' '}
                  <strong className="tabular-nums" style={{ color: 'var(--ws-accent)' }}>
                    {fmt(safeToSpend.rolloverSurplusCents)}
                  </strong>{' '}
                  of today’s unused budget into <strong>{sweepTargetBucket.name}</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={sweeping}
              onClick={handlePocketSweep}
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="shrink-0 rounded-full px-4 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              Sweep to savings
            </button>
          </section>
        )}

      {/* BALANCED 2-COLUMN WORKSPACE GRID (Zero Unused Dead Space) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Column (7 cols): Recent Activity */}
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold" style={{ color: 'var(--ws-text)' }}>
                {todayTransactions.length > 0
                  ? `Today’s Activity (${todayTransactions.length})`
                  : 'Recent Activity'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                {todayTransactions.length > 0
                  ? 'Every entry updates your available balance right away'
                  : 'Your latest income and expenses will show up here'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/ledger')}
              style={{ color: 'var(--ws-accent)' }}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer shrink-0"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
              }}
              className="rounded-xl border border-dashed px-5 py-9 text-center space-y-3"
            >
              <p className="text-sm font-medium" style={{ color: 'var(--ws-text)' }}>
                No transactions yet
              </p>
              <p
                className="text-xs max-w-xs mx-auto leading-relaxed"
                style={{ color: 'var(--ws-text-muted)' }}
              >
                Start by adding money to your wallet or recording your first expense.
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setIncomeOpen(true)}
                  style={{
                    backgroundColor: 'var(--ws-accent)',
                    color: isDarkTheme ? '#09090B' : '#FFFFFF',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add money
                </button>
                <button
                  type="button"
                  onClick={() => setExpenseOpen(true)}
                  style={{
                    borderColor: 'var(--ws-border)',
                    backgroundColor: 'var(--ws-surface)',
                    color: 'var(--ws-text)',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold hover:opacity-85 transition cursor-pointer"
                >
                  Record expense
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
              {recentTransactions.map((tx) => {
                const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                const bkt = tx.bucket_id ? bucketMap.get(tx.bucket_id) : null;
                const isExpense = tx.transaction_type === 'EXPENSE';
                const isIncome = tx.transaction_type === 'INCOME';

                return (
                  <div
                    key={tx.id}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        style={{
                          backgroundColor: isIncome
                            ? 'var(--ws-accent-soft)'
                            : 'var(--ws-surface-muted)',
                          color: isIncome ? 'var(--ws-accent)' : 'var(--ws-text-muted)',
                        }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      >
                        <AppIcon
                          name={cat?.icon ?? (isIncome ? 'Banknote' : 'Wallet')}
                          className="h-4 w-4"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="truncate text-sm font-medium"
                            style={{ color: 'var(--ws-text)' }}
                          >
                            {tx.note || cat?.name || tx.transaction_type}
                          </span>
                          {tx.is_shared_pot && (
                            <span
                              style={{
                                backgroundColor: 'var(--ws-accent-soft)',
                                color: 'var(--ws-accent-text)',
                              }}
                              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            >
                              Shared
                            </span>
                          )}
                        </div>
                        <div
                          className="text-xs truncate"
                          style={{ color: 'var(--ws-text-muted)' }}
                        >
                          {cat?.name ?? bkt?.name ?? tx.transaction_type} ·{' '}
                          {toLocalDateKey(tx.occurred_at)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-sm font-semibold tabular-nums"
                        style={{
                          color: isIncome ? 'var(--ws-accent)' : 'var(--ws-text)',
                        }}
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
                        style={{ color: 'var(--ws-text-muted)' }}
                        className="rounded-lg p-1.5 opacity-55 hover:opacity-100 hover:text-rose-500 transition cursor-pointer"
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

        {/* Right Side Column (5 cols): Wallets + Quick Shortcuts + Quiet Habits */}
        <div className="lg:col-span-5 space-y-5">
          {/* Your Wallets Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="rounded-2xl border p-5 shadow-2xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold" style={{ color: 'var(--ws-text)' }}>
                Your Wallets
              </h2>
              <button
                type="button"
                onClick={() => navigate('/wallets')}
                style={{ color: 'var(--ws-accent)' }}
                className="text-xs font-semibold hover:underline cursor-pointer"
              >
                Manage →
              </button>
            </div>

            <div className="space-y-2">
              {state.accounts.map((acc) => (
                <div
                  key={acc.id}
                  style={{
                    backgroundColor: 'var(--ws-surface-muted)',
                    borderColor: 'var(--ws-border)',
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div
                      className="text-sm font-medium truncate"
                      style={{ color: 'var(--ws-text)' }}
                    >
                      {acc.name}
                    </div>
                    <div
                      className="text-[11px] capitalize"
                      style={{ color: 'var(--ws-text-muted)' }}
                    >
                      {acc.account_type === 'EWALLET'
                        ? 'E-Wallet'
                        : acc.account_type.toLowerCase()}
                    </div>
                  </div>
                  <div
                    className="text-sm font-bold tabular-nums shrink-0"
                    style={{ color: 'var(--ws-text)' }}
                  >
                    {fmt(acc.current_balance_cents)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 1-Tap Quick Shortcuts (Respects Quick Log toggle) */}
          {modules.showQuickLog && state.quickLogPresets.length > 0 && (
            <section
              style={{
                backgroundColor: 'var(--ws-surface)',
                borderColor: 'var(--ws-border)',
              }}
              className="rounded-2xl border p-5 shadow-2xs space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="inline-flex items-center gap-1.5 text-base font-semibold"
                  style={{ color: 'var(--ws-text)' }}
                >
                  <Zap className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                  Quick Shortcuts
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  style={{ color: 'var(--ws-accent)' }}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {state.quickLogPresets.slice(0, 6).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busyPresetId !== null}
                    onClick={() => handleQuickLog(preset)}
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="group flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition hover:opacity-90 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        style={{
                          backgroundColor: 'var(--ws-accent-soft)',
                          color: 'var(--ws-accent)',
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                      >
                        <AppIcon name={preset.icon} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div
                          className="truncate text-xs font-semibold"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {preset.label}
                        </div>
                        <div
                          className="text-[11px] font-bold tabular-nums"
                          style={{ color: 'var(--ws-accent)' }}
                        >
                          {fmt(preset.amount_cents, { omitDecimalsIfZero: true })}
                        </div>
                      </div>
                    </div>
                    <Plus
                      className="h-3.5 w-3.5 shrink-0 opacity-45 group-hover:opacity-100"
                      style={{ color: 'var(--ws-text)' }}
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Quiet Habits Strip (Respects Streaks toggle) */}
          {modules.showStreaks && state.streaks && state.netSavingsRate && (
            <section
              style={{
                backgroundColor: 'var(--ws-surface)',
                borderColor: 'var(--ws-border)',
              }}
              className="rounded-2xl border p-4 shadow-2xs grid grid-cols-2 gap-3"
            >
              <div className="flex items-center gap-2.5">
                <span
                  style={{
                    backgroundColor: 'var(--ws-accent-soft)',
                    color: 'var(--ws-accent)',
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                >
                  <Flame className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-sm font-bold tabular-nums"
                    style={{ color: 'var(--ws-text)' }}
                  >
                    {state.streaks.underBudgetStreak}{' '}
                    {state.streaks.underBudgetStreak === 1 ? 'day' : 'days'}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--ws-text-muted)' }}>
                    On-budget streak
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  style={{
                    backgroundColor: 'var(--ws-accent-soft)',
                    color: 'var(--ws-accent)',
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                >
                  <PiggyBank className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-sm font-bold tabular-nums"
                    style={{ color: 'var(--ws-text)' }}
                  >
                    {state.netSavingsRate.ratePercent}%
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--ws-text-muted)' }}>
                    30-day savings rate
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Centered Modals */}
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
