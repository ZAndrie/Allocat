import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Plus,
  Trash2,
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
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { AppIcon, ExpenseSheet, IncomeSheet } from '../../components';

interface DashboardPageProps {
  state: AllocatState;
}

const SPENT_BAR_COLORS = [
  'var(--ws-accent)',
  '#F59E0B',
  '#0EA5E9',
  '#8B5CF6',
  '#E11D48',
];

function compactCurrency(cents: number, symbol: string): string {
  const abs = Math.abs(cents) / 100;
  if (abs >= 1_000_000) return `${symbol}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${symbol}${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  return `${symbol}${Math.round(abs)}`;
}

export function DashboardPage({ state }: DashboardPageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [hideBalances, setHideBalances] = useState(false);
  const [bottomView, setBottomView] = useState<'CHART' | 'ACTIVITY'>('CHART');
  const [busyPresetId, setBusyPresetId] = useState<string | null>(null);

  const { profile, safeToSpend, defaultAccount, personalBucket, fmt, modules } = state;

  const categoryMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );

  const recentTransactions = useMemo(
    () => state.transactions.slice(0, 6),
    [state.transactions]
  );

  // Build real 7-day mirrored Income vs Spent series ending today
  const sevenDaySeries = useMemo(() => {
    const days: Array<{
      dateKey: string;
      weekday: string;
      incomeCents: number;
      spentCents: number;
      isToday: boolean;
    }> = [];

    const [ty, tm, td] = state.todayDateKey.split('-').map(Number);
    for (let offset = 6; offset >= 0; offset--) {
      const dt = new Date(ty, tm - 1, td - offset);
      const dateKey = toLocalDateKey(dt);
      const weekday = dt.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({
        dateKey,
        weekday,
        incomeCents: 0,
        spentCents: 0,
        isToday: offset === 0,
      });
    }

    const byKey = new Map(days.map((d) => [d.dateKey, d]));
    for (const tx of state.transactions) {
      if (tx.deleted_at || tx.is_shared_pot) continue;
      const bucket = byKey.get(toLocalDateKey(tx.occurred_at));
      if (!bucket) continue;
      if (tx.transaction_type === 'INCOME') {
        bucket.incomeCents += tx.amount_cents;
      } else if (tx.transaction_type === 'EXPENSE') {
        bucket.spentCents += tx.amount_cents;
      }
    }

    const maxCents = Math.max(
      1,
      ...days.map((d) => Math.max(d.incomeCents, d.spentCents))
    );
    const hasAnyData = days.some((d) => d.incomeCents > 0 || d.spentCents > 0);
    return { days, maxCents, hasAnyData };
  }, [state.transactions, state.todayDateKey]);

  const goalBuckets = useMemo(
    () => state.buckets.filter((b) => b.bucket_type !== 'PERSONAL_SPENDING'),
    [state.buckets]
  );

  if (!profile || !safeToSpend || !defaultAccount || !personalBucket) {
    return null;
  }

  const isDarkTheme = isColorThemeDark(state.colorTheme);
  const symbol =
    state.currencyCode === 'PHP'
      ? '₱'
      : state.currencyCode === 'USD'
        ? '$'
        : state.currencyCode === 'EUR'
          ? '€'
          : state.currencyCode === 'GBP'
            ? '£'
            : `${state.currencyCode} `;

  const readableToday = new Date().toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const mask = (formatted: string) => (hideBalances ? '••••••' : formatted);

  // Donut ring geometry (Total Balance breakdown: Spendable / Locked Savings / Shared Pots)
  const spendableVal = Math.max(0, safeToSpend.spendablePoolCents);
  const savingsVal = Math.max(0, safeToSpend.lockedBucketsCents);
  const sharedVal = Math.max(0, safeToSpend.sharedPotsCents);
  const totalRingCents = spendableVal + savingsVal + sharedVal;

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const segments = [
    {
      label: 'Spendable',
      cents: spendableVal,
      color: 'var(--ws-accent)',
    },
    {
      label: 'Savings',
      cents: savingsVal,
      color: isDarkTheme ? '#60A5FA' : 'var(--ws-primary)',
    },
    {
      label: 'Shared Pots',
      cents: sharedVal,
      color: '#F59E0B',
    },
  ];

  let cumulativeFraction = 0;
  const ringArcs =
    totalRingCents > 0
      ? segments
          .filter((s) => s.cents > 0)
          .map((seg) => {
            const frac = seg.cents / totalRingCents;
            const dash = Math.max(4, frac * ringCircumference - 4);
            const offset = -cumulativeFraction * ringCircumference;
            cumulativeFraction += frac;
            return { ...seg, dash, offset };
          })
      : [];

  // Spending breakdown top categories (30 days)
  const totalSpent30d = state.spendingBreakdown?.totalExpenseCents ?? 0;
  const topCategories = (state.spendingBreakdown?.byCategory ?? []).slice(0, 5);
  const fallbackCategoryNames = state.categories.slice(0, 4).map((c) => c.name);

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

  return (
    <div className="space-y-4">
      {/* Top Overview Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            Overview
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Today is {readableToday}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/settings')}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text-muted)',
            }}
            className="w-fit inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:opacity-85 transition cursor-pointer"
          >
            <CalendarClock className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
            {safeToSpend.isFlexibleBudget || !profile.next_allowance_date
              ? 'Flexible budget · Set payday'
              : safeToSpend.isCycleOverdue
                ? 'Payday reached · Update date'
                : `${safeToSpend.daysRemaining}d left · Next ${formatShortDate(profile.next_allowance_date)}`}
          </button>

          <div className="hidden md:flex md:items-center gap-2">
            <button
              type="button"
              onClick={() => setIncomeOpen(true)}
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-2xs hover:opacity-90 transition cursor-pointer"
            >
              <ArrowDownLeft className="h-3.5 w-3.5" />
              Add Money
            </button>

            <button
              type="button"
              onClick={() => setExpenseOpen(true)}
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-2xs hover:opacity-90 transition cursor-pointer"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Record Expense
            </button>
          </div>
        </div>
      </div>

      {/* ROW 1 — 3 EQUAL BENTO CARDS (Total Balance Donut, Total Spent Bars, Wallet Cards) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Total Balance Donut Ring */}
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
              {safeToSpend.isFlexibleBudget ? 'Available Balance' : 'Safe to Spend'}
            </h2>
            <span className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
              All wallets
            </span>
          </div>

          {/* Segmented Donut Ring */}
          <div className="relative flex items-center justify-center py-1">
            <svg
              viewBox="0 0 144 144"
              className="h-36 w-36 -rotate-90"
              aria-label="Balance breakdown ring"
            >
              <circle
                cx="72"
                cy="72"
                r={ringRadius}
                fill="none"
                stroke="var(--ws-surface-muted)"
                strokeWidth="10"
              />
              {ringArcs.map((arc) => (
                <circle
                  key={arc.label}
                  cx="72"
                  cy="72"
                  r={ringRadius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${arc.dash} ${ringCircumference}`}
                  strokeDashoffset={arc.offset}
                  className="transition-all duration-500"
                />
              ))}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <div
                className="text-2xl font-normal tracking-tight tabular-nums leading-none"
                style={{ color: 'var(--ws-text)' }}
              >
                {mask(fmt(safeToSpend.remainingTodayCents, { omitDecimalsIfZero: true }))}
              </div>
              <span className="mt-1 text-[10px]" style={{ color: 'var(--ws-text-muted)' }}>
                {safeToSpend.isFlexibleBudget ? 'Available now' : 'Left today'}
              </span>
            </div>
          </div>

          {/* 3-Dot Breakdown Legend + Quiet Reserved Note */}
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-4 text-[11px]">
              {segments.map((seg) => (
                <div key={seg.label} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span style={{ color: 'var(--ws-text-muted)' }}>{seg.label}</span>
                </div>
              ))}
            </div>

            {safeToSpend.status === 'DEFICIT' && (() => {
              const reservedTotal =
                safeToSpend.lockedBucketsCents +
                safeToSpend.fixedObligationsCents +
                safeToSpend.sharedPotsCents;
              const reason =
                safeToSpend.fixedObligationsCents > 0 &&
                safeToSpend.lockedBucketsCents === 0 &&
                safeToSpend.sharedPotsCents === 0
                  ? 'upcoming bills'
                  : safeToSpend.lockedBucketsCents > 0 &&
                      safeToSpend.fixedObligationsCents === 0
                    ? 'reserved savings'
                    : 'savings & upcoming bills';

              return (
                <p
                  className="text-center text-[11px] leading-snug"
                  style={{ color: 'var(--ws-text-muted)' }}
                >
                  {mask(fmt(reservedTotal, { omitDecimalsIfZero: true }))} set aside for {reason}
                </p>
              );
            })()}
          </div>
        </section>

        {/* Card 2: Total Spent + Horizontal Category Progress Bars */}
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                Total Spent
              </h2>
              <span className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                Last 30 days
              </span>
            </div>
            <div
              className="text-2xl font-normal tracking-tight tabular-nums"
              style={{ color: 'var(--ws-text)' }}
            >
              {mask(fmt(totalSpent30d, { omitDecimalsIfZero: true }))}
            </div>
          </div>

          {topCategories.length > 0 ? (
            <div className="space-y-2.5">
              {topCategories.map((item, idx) => {
                const color = SPENT_BAR_COLORS[idx % SPENT_BAR_COLORS.length];
                return (
                  <div key={item.categoryId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate">
                        <strong className="tabular-nums mr-1.5" style={{ color }}>
                          {item.sharePercent}%
                        </strong>
                        <span style={{ color: 'var(--ws-text-muted)' }}>
                          {item.name}
                        </span>
                      </span>
                      <span
                        className="text-[11px] font-medium tabular-nums shrink-0"
                        style={{ color: 'var(--ws-text)' }}
                      >
                        {mask(fmt(item.totalCents, { omitDecimalsIfZero: true }))}
                      </span>
                    </div>
                    <div
                      className="h-1 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--ws-surface-muted)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(4, item.sharePercent)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {fallbackCategoryNames.map((name, idx) => (
                <div key={name} className="space-y-1 opacity-65">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate">
                      <strong
                        className="tabular-nums mr-1.5"
                        style={{ color: SPENT_BAR_COLORS[idx % SPENT_BAR_COLORS.length] }}
                      >
                        0%
                      </strong>
                      <span style={{ color: 'var(--ws-text-muted)' }}>{name}</span>
                    </span>
                  </div>
                  <div
                    className="h-1 w-full rounded-full"
                    style={{ backgroundColor: 'var(--ws-surface-muted)' }}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => setExpenseOpen(true)}
                style={{ color: 'var(--ws-accent)' }}
                className="text-xs font-medium underline underline-offset-4 hover:opacity-80 cursor-pointer"
              >
                Record an expense to see breakdown
              </button>
            </div>
          )}
        </section>

        {/* Card 3: Wallets (Architectural Cards with Privacy Eye Toggle) */}
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
              Wallets
            </h2>
            <button
              type="button"
              onClick={() => navigate('/wallets')}
              style={{ color: 'var(--ws-accent)' }}
              className="text-[11px] font-semibold hover:underline cursor-pointer"
            >
              All wallets →
            </button>
          </div>

          <div className="space-y-2.5 flex-1 flex flex-col justify-between">
            {state.accounts.slice(0, 2).map((acc, idx) => {
              const isPrimaryCard = idx === 0;
              return (
                <div
                  key={acc.id}
                  style={
                    isPrimaryCard
                      ? {
                          backgroundColor: 'var(--ws-primary)',
                          color: 'var(--ws-primary-fg)',
                        }
                      : {
                          backgroundColor: 'var(--ws-accent-soft)',
                          borderColor: 'var(--ws-accent-border)',
                          color: 'var(--ws-text)',
                        }
                  }
                  className={`relative overflow-hidden rounded-xl p-3.5 flex flex-col justify-between gap-2.5 ${
                    isPrimaryCard ? '' : 'border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] opacity-75">{acc.name}</div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="text-xl font-bold tabular-nums leading-tight">
                          {mask(fmt(acc.current_balance_cents, { omitDecimalsIfZero: true }))}
                        </span>
                        {isPrimaryCard && (
                          <button
                            type="button"
                            onClick={() => setHideBalances((v) => !v)}
                            aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                            className="opacity-70 hover:opacity-100 transition cursor-pointer"
                          >
                            {hideBalances ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={
                        isPrimaryCard
                          ? { backgroundColor: 'rgba(255,255,255,0.14)' }
                          : {
                              backgroundColor: 'var(--ws-surface)',
                              color: 'var(--ws-text-muted)',
                            }
                      }
                    >
                      {acc.account_type === 'EWALLET' ? 'E-Wallet' : acc.account_type}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/wallets')}
                      style={
                        isPrimaryCard
                          ? { backgroundColor: 'rgba(255,255,255,0.16)', color: 'inherit' }
                          : {
                              backgroundColor: 'var(--ws-surface)',
                              color: 'var(--ws-text)',
                            }
                      }
                      className="rounded-full px-3 py-1 text-[11px] font-semibold hover:opacity-90 transition cursor-pointer"
                    >
                      See wallet details
                    </button>
                    {isPrimaryCard && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: 'var(--ws-accent)' }}
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {state.accounts.length === 1 && (
              <button
                type="button"
                onClick={() => navigate('/wallets')}
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="flex-1 rounded-xl border border-dashed px-4 py-3 text-xs font-medium flex items-center justify-center gap-1.5 hover:opacity-85 transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                Add E-Wallet or Bank
              </button>
            )}
          </div>
        </section>
      </div>

      {/* ROW 2 — COMPARE INCOME & SPENT (8 cols) + GOALS CHECKLIST (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Card (8 cols): Mirrored 7-Day Income vs Spent Capsule Chart (with Activity toggle) */}
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="lg:col-span-8 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                {bottomView === 'CHART' ? 'Compare Income & Spent' : 'Recent Transactions'}
              </h2>
              {bottomView === 'CHART' && (
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--ws-accent)' }}
                    />
                    <span style={{ color: 'var(--ws-text-muted)' }}>Income</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                    <span style={{ color: 'var(--ws-text-muted)' }}>Spent</span>
                  </span>
                </div>
              )}
            </div>

            <div
              className="w-full grid grid-cols-2 sm:w-auto sm:inline-flex rounded-full border p-0.5 text-[11px]"
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
              }}
            >
              <button
                type="button"
                onClick={() => setBottomView('CHART')}
                style={
                  bottomView === 'CHART'
                    ? {
                        backgroundColor: 'var(--ws-surface)',
                        color: 'var(--ws-text)',
                      }
                    : { color: 'var(--ws-text-muted)' }
                }
                className="rounded-full px-2.5 py-1 sm:py-0.5 font-semibold text-center whitespace-nowrap transition cursor-pointer"
              >
                7-Day Chart
              </button>
              <button
                type="button"
                onClick={() => setBottomView('ACTIVITY')}
                style={
                  bottomView === 'ACTIVITY'
                    ? {
                        backgroundColor: 'var(--ws-surface)',
                        color: 'var(--ws-text)',
                      }
                    : { color: 'var(--ws-text-muted)' }
                }
                className="rounded-full px-2.5 py-1 sm:py-0.5 font-semibold text-center whitespace-nowrap transition cursor-pointer"
              >
                Activity ({state.transactions.length})
              </button>
            </div>
          </div>

          {bottomView === 'CHART' ? (
            <div className="relative pt-1">
              {/* Mirrored Vertical Capsule Bars */}
              <div className="relative grid grid-cols-7 gap-2 items-center">
                {/* Horizontal center zero-axis line */}
                <div
                  aria-hidden="true"
                  style={{ backgroundColor: 'var(--ws-border)' }}
                  className="pointer-events-none absolute left-0 right-0 top-[96px] h-px"
                />

                {sevenDaySeries.days.map((day) => {
                  const incHeight =
                    day.incomeCents > 0
                      ? Math.max(10, Math.round((day.incomeCents / sevenDaySeries.maxCents) * 68))
                      : 0;
                  const expHeight =
                    day.spentCents > 0
                      ? Math.max(10, Math.round((day.spentCents / sevenDaySeries.maxCents) * 68))
                      : 0;

                  return (
                    <div key={day.dateKey} className="flex flex-col items-center">
                      {/* Upper half: Income */}
                      <div className="h-[96px] flex flex-col items-center justify-end pb-1.5">
                        {day.incomeCents > 0 && (
                          <span
                            className="mb-1 text-[10px] font-semibold tabular-nums"
                            style={{ color: 'var(--ws-accent)' }}
                          >
                            +{mask(compactCurrency(day.incomeCents, symbol))}
                          </span>
                        )}
                        <div
                          className="w-2.5 sm:w-3 rounded-t-full transition-all duration-500"
                          style={{
                            height: `${incHeight}px`,
                            backgroundColor: 'var(--ws-accent)',
                            opacity: incHeight > 0 ? 1 : 0,
                          }}
                        />
                      </div>

                      {/* Lower half: Spent */}
                      <div className="h-[96px] flex flex-col items-center justify-start pt-1.5">
                        <div
                          className="w-2.5 sm:w-3 rounded-b-full transition-all duration-500 bg-[#F59E0B]"
                          style={{
                            height: `${expHeight}px`,
                            opacity: expHeight > 0 ? 0.88 : 0,
                          }}
                        />
                        {day.spentCents > 0 && (
                          <span className="mt-1 text-[10px] font-semibold tabular-nums text-[#D97706]">
                            -{mask(compactCurrency(day.spentCents, symbol))}
                          </span>
                        )}
                      </div>

                      {/* Weekday label */}
                      <span
                        className="mt-1 text-[11px] font-medium"
                        style={{
                          color: day.isToday ? 'var(--ws-text)' : 'var(--ws-text-muted)',
                          fontWeight: day.isToday ? 700 : 500,
                        }}
                      >
                        {day.weekday}
                      </span>
                    </div>
                  );
                })}
              </div>

              {!sevenDaySeries.hasAnyData && (
                <div className="pointer-events-none absolute inset-x-0 top-[82px] flex justify-center">
                  <span
                    style={{
                      backgroundColor: 'var(--ws-surface)',
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text-muted)',
                    }}
                    className="rounded-full border px-3 py-1 text-[11px]"
                  >
                    Add money or record an expense to see your 7-day cashflow
                  </span>
                </div>
              )}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
              }}
              className="rounded-xl border border-dashed py-10 text-center space-y-2"
            >
              <p className="text-sm font-medium" style={{ color: 'var(--ws-text)' }}>
                No transactions yet
              </p>
              <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                Click Add Money or Record Expense above to log your first entry.
              </p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
              {recentTransactions.map((tx) => {
                const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                const isIncome = tx.transaction_type === 'INCOME';
                const isExpense = tx.transaction_type === 'EXPENSE';
                return (
                  <div
                    key={tx.id}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        style={{
                          backgroundColor: isIncome
                            ? 'var(--ws-accent-soft)'
                            : 'var(--ws-surface-muted)',
                          color: isIncome ? 'var(--ws-accent)' : 'var(--ws-text-muted)',
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      >
                        <AppIcon
                          name={cat?.icon ?? (isIncome ? 'Banknote' : 'Wallet')}
                          className="h-4 w-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <div
                          className="truncate text-xs font-semibold"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {tx.note || cat?.name || tx.transaction_type}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                          {cat?.name ?? tx.transaction_type} · {toLocalDateKey(tx.occurred_at)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-xs font-bold tabular-nums"
                        style={{ color: isIncome ? 'var(--ws-accent)' : 'var(--ws-text)' }}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {mask(fmt(tx.amount_cents))}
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
                        className="rounded-md p-1 opacity-55 hover:opacity-100 hover:text-rose-500 transition cursor-pointer"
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

        {/* Right Card (4 cols): Goals Checklist */}
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="lg:col-span-4 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
              Goals
            </h2>
            <button
              type="button"
              onClick={() => navigate('/wallets')}
              style={{ color: 'var(--ws-accent)' }}
              className="text-[11px] font-semibold hover:underline cursor-pointer"
            >
              Manage →
            </button>
          </div>

          <div className="space-y-3.5 flex-1">
            {goalBuckets.slice(0, 4).map((bucket) => {
              const target = bucket.target_amount_cents ?? 0;
              const isComplete = target > 0 && bucket.current_balance_cents >= target;
              const pct =
                target > 0
                  ? Math.min(100, Math.round((bucket.current_balance_cents / target) * 100))
                  : 0;

              return (
                <button
                  key={bucket.id}
                  type="button"
                  onClick={() => navigate('/wallets')}
                  className="w-full text-left flex items-start gap-2.5 group cursor-pointer"
                >
                  {isComplete ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--ws-accent)' }}
                    />
                  ) : (
                    <Circle
                      className="h-4 w-4 shrink-0 mt-0.5"
                      style={{
                        color:
                          bucket.bucket_type === 'SHARED_POT' ? '#F59E0B' : 'var(--ws-accent)',
                      }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-xs font-semibold truncate group-hover:underline"
                      style={{ color: 'var(--ws-text)' }}
                    >
                      {bucket.name}
                    </div>
                    <p
                      className="text-[11px] leading-relaxed mt-0.5 tabular-nums"
                      style={{ color: 'var(--ws-text-muted)' }}
                    >
                      {target > 0
                        ? `${mask(fmt(bucket.current_balance_cents, { omitDecimalsIfZero: true }))} saved of ${mask(fmt(target, { omitDecimalsIfZero: true }))} (${pct}%)`
                        : `${mask(fmt(bucket.current_balance_cents, { omitDecimalsIfZero: true }))} saved · Tap to set a target`}
                    </p>
                  </div>
                </button>
              );
            })}

            {goalBuckets.length === 0 && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ws-text-muted)' }}>
                Create savings goals or shared group pots to keep money set aside for what matters.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/wallets')}
            style={{
              borderColor: 'var(--ws-border)',
              backgroundColor: 'var(--ws-surface-muted)',
              color: 'var(--ws-text)',
            }}
            className="w-full rounded-xl border py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-85 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
            Add savings goal
          </button>
        </section>
      </div>

      {/* Optional Compact 1-Line Quick Shortcuts Strip (Respects Quick Log toggle) */}
      {modules.showQuickLog && state.quickLogPresets.length > 0 && (
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold mr-1"
              style={{ color: 'var(--ws-text-muted)' }}
            >
              <Zap className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
              Quick log:
            </span>
            {state.quickLogPresets.slice(0, 6).map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={busyPresetId !== null}
                onClick={() => handleQuickLog(preset)}
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                  color: 'var(--ws-text)',
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium hover:opacity-85 transition cursor-pointer disabled:opacity-50"
              >
                <AppIcon name={preset.icon} className="h-3 w-3" />
                <span>{preset.label}</span>
                <span className="font-bold tabular-nums" style={{ color: 'var(--ws-accent)' }}>
                  {fmt(preset.amount_cents, { omitDecimalsIfZero: true })}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            style={{ color: 'var(--ws-accent)' }}
            className="text-[11px] font-semibold hover:underline cursor-pointer"
          >
            Edit shortcuts
          </button>
        </section>
      )}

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
        categories={state.categories}
        splitRules={state.splitRules}
        defaultAccountId={defaultAccount.id}
      />
    </div>
  );
}
