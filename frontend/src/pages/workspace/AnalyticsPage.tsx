import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Flame,
  PiggyBank,
  Printer,
  Radar,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  computeNetSavingsRate,
  computeSpendingBreakdown,
} from '../../core';
import type { AllocatState } from '../../db';
import { AppIcon, BurnRateChart } from '../../components';

interface AnalyticsPageProps {
  state: AllocatState;
}

type PeriodDays = 7 | 30 | 120;

const CATEGORY_COLORS = [
  'var(--ws-accent)',
  '#F59E0B',
  '#0EA5E9',
  '#8B5CF6',
  '#E11D48',
];

export function AnalyticsPage({ state }: AnalyticsPageProps) {
  const [periodDays, setPeriodDays] = useState<PeriodDays>(30);

  const {
    profile,
    weeklyBurnRate,
    leakageAlerts,
    semesterDigest,
    streaks,
    fmt,
    modules,
    savingsTargetPercent,
  } = state;

  const periodBreakdown = useMemo(
    () =>
      computeSpendingBreakdown({
        todayDateKey: state.todayDateKey,
        lookbackDays: periodDays,
        transactions: state.transactions,
        categories: state.categories,
      }),
    [state.todayDateKey, periodDays, state.transactions, state.categories]
  );

  const periodSavings = useMemo(
    () =>
      computeNetSavingsRate({
        todayDateKey: state.todayDateKey,
        lookbackDays: periodDays,
        transactions: state.transactions,
        buckets: state.buckets,
        targetPercent: savingsTargetPercent,
      }),
    [state.todayDateKey, periodDays, state.transactions, state.buckets, savingsTargetPercent]
  );

  if (!profile || !weeklyBurnRate || !semesterDigest) {
    return null;
  }

  const periodLabel =
    periodDays === 7 ? '7 days' : periodDays === 30 ? '30 days' : '4 months';

  const handlePrintDigest = () => {
    const esc = (raw: string) =>
      raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const win = window.open('', '_blank', 'width=760,height=860');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Allocat — Financial Summary</title>
  <style>
    body { font-family: 'Geist Variable', 'Geist', system-ui, -apple-system, sans-serif; color: #18181b; margin: 32px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 20px; }
    .box { border: 1px solid #e4e4e7; border-radius: 14px; padding: 14px; background: #fafafa; }
    .label { font-size: 11px; text-transform: uppercase; color: #71717a; letter-spacing: 0.06em; }
    .val { font-size: 20px; font-weight: 700; margin-top: 4px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #18181b;padding-bottom:12px;">
    <div>
      <div style="font-size:11px;color:#059669;text-transform:uppercase;letter-spacing:0.1em;">Allocat · ${esc(semesterDigest.periodLabel)}</div>
      <h1 style="margin:4px 0 0;font-size:24px;font-weight:400;">${esc(profile.display_name)}’s Financial Summary</h1>
    </div>
    <button class="no-print" onclick="window.print()" style="background:#18181b;color:#fff;border:none;border-radius:999px;padding:10px 18px;font-size:12px;cursor:pointer;">Save / Print PDF</button>
  </div>
  <div class="grid">
    <div class="box"><div class="label">Total Income</div><div class="val">${esc(fmt(semesterDigest.grossPersonalInflowsCents))}</div></div>
    <div class="box"><div class="label">Total Spent</div><div class="val">${esc(fmt(semesterDigest.totalPersonalExpensesCents))}</div></div>
    <div class="box"><div class="label">Total Saved</div><div class="val" style="color:#059669;">${esc(fmt(semesterDigest.totalSavedAndSweptCents))} (${semesterDigest.netSavingsRatePercent}%)</div></div>
    <div class="box"><div class="label">Top Category</div><div class="val">${esc(semesterDigest.topCategoryName ?? 'N/A')} (${esc(fmt(semesterDigest.topCategoryCents))})</div></div>
    <div class="box"><div class="label">Goals Reached / Active</div><div class="val">${semesterDigest.goalsReachedCount} / ${semesterDigest.activeGoalsCount}</div></div>
    <div class="box"><div class="label">Shared Pots Isolated</div><div class="val">${esc(fmt(semesterDigest.sharedPotProtectedCents))}</div></div>
  </div>
</body>
</html>`);
    win.document.close();
  };

  const totalMix = Math.max(1, periodBreakdown.totalExpenseCents);
  const essPct = Math.round((periodBreakdown.essentialCents / totalMix) * 100);
  const acadPct = Math.round((periodBreakdown.academicCents / totalMix) * 100);
  const discPct = Math.round((periodBreakdown.discretionaryCents / totalMix) * 100);
  const oblPct = Math.max(0, 100 - essPct - acadPct - discPct);

  return (
    <div className="space-y-4">
      {/* Header + Timeframe Pill Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            Analytics
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Spending pace, {savingsTargetPercent}% savings goal, category share &amp; spending insights
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <div
            style={{
              backgroundColor: 'var(--ws-surface-muted)',
              borderColor: 'var(--ws-border)',
            }}
            className="w-full grid grid-cols-3 sm:w-auto sm:inline-flex rounded-full border p-1 gap-0.5"
          >
            {(
              [
                { days: 7 as PeriodDays, label: '7 Days' },
                { days: 30 as PeriodDays, label: '30 Days' },
                { days: 120 as PeriodDays, label: '4 Months' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setPeriodDays(opt.days)}
                style={
                  periodDays === opt.days
                    ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                    : { color: 'var(--ws-text-muted)' }
                }
                className={`rounded-full px-3 sm:px-3.5 py-1.5 sm:py-1 text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer ${
                  periodDays === opt.days ? 'shadow-2xs' : ''
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePrintDigest}
            style={{
              borderColor: 'var(--ws-border)',
              backgroundColor: 'var(--ws-surface)',
              color: 'var(--ws-text)',
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 py-2 sm:py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
            Export PDF
          </button>
        </div>
      </div>

      {/* Top 4-Card Bento KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
          className="rounded-2xl border p-4 shadow-2xs"
        >
          <div
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--ws-text-muted)' }}
          >
            <TrendingUp className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
            Income ({periodLabel})
          </div>
          <div
            className="mt-1.5 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: 'var(--ws-text)' }}
          >
            {fmt(periodSavings.grossPersonalInflowsCents, { omitDecimalsIfZero: true })}
          </div>
        </div>

        <div
          style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
          className="rounded-2xl border p-4 shadow-2xs"
        >
          <div
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--ws-text-muted)' }}
          >
            <TrendingDown className="h-3.5 w-3.5 text-[#F59E0B]" />
            Spent ({periodLabel})
          </div>
          <div
            className="mt-1.5 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: 'var(--ws-text)' }}
          >
            {fmt(periodBreakdown.totalExpenseCents, { omitDecimalsIfZero: true })}
          </div>
        </div>

        <div
          style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
          className="rounded-2xl border p-4 shadow-2xs"
        >
          <div
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--ws-text-muted)' }}
          >
            <PiggyBank className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
            Saved ({periodLabel})
          </div>
          <div
            className="mt-1.5 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: 'var(--ws-accent)' }}
          >
            {fmt(periodSavings.savedCents, { omitDecimalsIfZero: true })}
          </div>
        </div>

        <div
          style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
          className="rounded-2xl border p-4 shadow-2xs"
        >
          <div
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--ws-text-muted)' }}
          >
            <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
            Savings Rate
          </div>
          <div
            className="mt-1.5 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: periodSavings.meetsTarget ? 'var(--ws-accent)' : 'var(--ws-text)' }}
          >
            {periodSavings.ratePercent}%{' '}
            <span className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
              / {savingsTargetPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Row 1: Weekly Burn-Rate (7 cols) + Savings Benchmark (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7">
          <BurnRateChart data={weeklyBurnRate} currencyCode={state.currencyCode} />
        </div>

        <section
          style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
          className="lg:col-span-5 h-full rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                Savings Benchmark
              </h2>
              <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                Goal: save {savingsTargetPercent}% of income ({periodLabel})
              </p>
            </div>
            <div className="text-right">
              <div
                className="text-2xl font-normal tracking-tight tabular-nums"
                style={{ color: periodSavings.meetsTarget ? 'var(--ws-accent)' : '#D97706' }}
              >
                {periodSavings.ratePercent}%
              </div>
              <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--ws-text-muted)' }}>
                {periodSavings.meetsTarget ? 'On target' : `Below ${savingsTargetPercent}%`}
              </div>
            </div>
          </div>

          <div className="relative pt-1">
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--ws-surface-muted)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, periodSavings.ratePercent)}%`,
                  backgroundColor: periodSavings.meetsTarget ? 'var(--ws-accent)' : '#F59E0B',
                }}
              />
            </div>
            <div
              className="mt-2 flex items-center justify-between text-xs tabular-nums"
              style={{ color: 'var(--ws-text-muted)' }}
            >
              <span>
                Saved:{' '}
                <strong style={{ color: 'var(--ws-text)' }}>
                  {fmt(periodSavings.savedCents, { omitDecimalsIfZero: true })}
                </strong>
              </span>
              <span>
                Income:{' '}
                <strong style={{ color: 'var(--ws-text)' }}>
                  {fmt(periodSavings.grossPersonalInflowsCents, { omitDecimalsIfZero: true })}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div
              style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
              className="rounded-xl border p-3"
            >
              <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                Swept Savings
              </div>
              <div
                className="mt-0.5 text-sm font-bold tabular-nums"
                style={{ color: 'var(--ws-text)' }}
              >
                {fmt(periodSavings.sweptCents, { omitDecimalsIfZero: true })}
              </div>
            </div>
            <div
              style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
              className="rounded-xl border p-3"
            >
              <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                On-Budget Streak
              </div>
              <div
                className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold tabular-nums"
                style={{ color: 'var(--ws-accent)' }}
              >
                <Flame className="h-3.5 w-3.5" />
                {streaks?.underBudgetStreak ?? 0}{' '}
                {(streaks?.underBudgetStreak ?? 0) === 1 ? 'day' : 'days'}
              </div>
            </div>
            <div
              style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
              className="rounded-xl border p-3"
            >
              <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                No-Spend Streak
              </div>
              <div
                className="mt-0.5 text-sm font-bold tabular-nums"
                style={{ color: 'var(--ws-text)' }}
              >
                {streaks?.noSpendStreak ?? 0}{' '}
                {(streaks?.noSpendStreak ?? 0) === 1 ? 'day' : 'days'}
              </div>
            </div>
            <div
              style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
              className="rounded-xl border p-3"
            >
              <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                Active Goals
              </div>
              <div
                className="mt-0.5 text-sm font-bold tabular-nums"
                style={{ color: 'var(--ws-text)' }}
              >
                {semesterDigest.goalsReachedCount} / {semesterDigest.activeGoalsCount} reached
              </div>
            </div>
          </div>

          {!periodSavings.meetsTarget && periodSavings.gapToTargetCents > 0 && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2.5 text-xs text-amber-700">
              Save <strong>{fmt(periodSavings.gapToTargetCents)}</strong> more to reach your{' '}
              {savingsTargetPercent}% target.
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Spending Breakdown + Spending Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section
          style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
          className={`${modules.showSpendingRadar ? 'lg:col-span-6' : 'lg:col-span-12'} h-full rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                Spending by Category ({periodLabel})
              </h2>
              <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                Personal spending only — Shared Pots excluded
              </p>
            </div>
            <span
              className="text-base font-bold tabular-nums"
              style={{ color: 'var(--ws-text)' }}
            >
              {fmt(periodBreakdown.totalExpenseCents, { omitDecimalsIfZero: true })}
            </span>
          </div>

          {periodBreakdown.totalExpenseCents > 0 && (
            <div className="space-y-2">
              <div
                className="flex h-2 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--ws-surface-muted)' }}
              >
                {essPct > 0 && <div style={{ width: `${essPct}%`, backgroundColor: 'var(--ws-accent)' }} />}
                {acadPct > 0 && <div className="bg-[#0EA5E9]" style={{ width: `${acadPct}%` }} />}
                {discPct > 0 && <div className="bg-[#F59E0B]" style={{ width: `${discPct}%` }} />}
                {oblPct > 0 && <div className="bg-[#71717A]" style={{ width: `${oblPct}%` }} />}
              </div>
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]"
                style={{ color: 'var(--ws-text-muted)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--ws-accent)' }} />
                  Essential {essPct}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" />
                  Work/Study {acadPct}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                  Lifestyle {discPct}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#71717A]" />
                  Bills {oblPct}%
                </span>
              </div>
            </div>
          )}

          {periodBreakdown.byCategory.length === 0 ? (
            <p className="text-xs text-center py-6" style={{ color: 'var(--ws-text-muted)' }}>
              Record expenses to see your category breakdown here.
            </p>
          ) : (
            <div
              className="space-y-3 border-t pt-3"
              style={{ borderColor: 'var(--ws-border)' }}
            >
              {periodBreakdown.byCategory.slice(0, 8).map((item, idx) => {
                const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                return (
                  <div key={item.categoryId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <strong className="tabular-nums" style={{ color }}>
                          {item.sharePercent}%
                        </strong>
                        <AppIcon name={item.icon} className="h-3.5 w-3.5 opacity-60" />
                        <span style={{ color: 'var(--ws-text)' }}>{item.name}</span>
                        <span className="text-[10px]" style={{ color: 'var(--ws-text-muted)' }}>
                          ({item.count}×)
                        </span>
                      </span>
                      <span
                        className="font-semibold tabular-nums shrink-0"
                        style={{ color: 'var(--ws-text)' }}
                      >
                        {fmt(item.totalCents, { omitDecimalsIfZero: true })}
                      </span>
                    </div>
                    <div
                      className="h-1 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--ws-surface-muted)' }}
                    >
                      <div
                        className="h-full rounded-full"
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
          )}
        </section>

        {modules.showSpendingRadar && (
          <section
            style={{ backgroundColor: 'var(--ws-surface)', borderColor: 'var(--ws-border)' }}
            className="lg:col-span-6 h-full rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                className="inline-flex items-center gap-2 text-sm font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <Radar className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Spending Radar
              </h2>
              <span
                style={{
                  backgroundColor: 'var(--ws-accent-soft)',
                  color: 'var(--ws-accent-text)',
                }}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              >
                Live insights
              </span>
            </div>

            {leakageAlerts.length === 0 ? (
              <div
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="rounded-xl border border-dashed p-6 text-center text-xs leading-relaxed"
              >
                No unusual spending spikes detected this week. As you log expenses, Allocat automatically flags small leaks before they add up.
              </div>
            ) : (
              <div className="space-y-3">
                {leakageAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-4 space-y-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        style={{
                          backgroundColor:
                            alert.severity === 'SPIKE'
                              ? 'rgba(245, 158, 11, 0.16)'
                              : 'var(--ws-accent-soft)',
                          color: alert.severity === 'SPIKE' ? '#D97706' : 'var(--ws-accent)',
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      >
                        {alert.severity === 'SPIKE' ? (
                          <AlertTriangle className="h-4 w-4" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold" style={{ color: 'var(--ws-text)' }}>
                          {alert.headline}
                        </div>
                        <p className="mt-0.5 text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                          {alert.detail}
                        </p>
                      </div>
                    </div>
                    <div
                      style={{
                        backgroundColor: 'var(--ws-surface)',
                        color: 'var(--ws-text)',
                      }}
                      className="rounded-lg px-3 py-2 text-xs"
                    >
                      {alert.tradeoffHint}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Row 3: Theme-Aware Period Health Summary */}
      <section
        style={{
          backgroundColor: 'var(--ws-primary)',
          color: 'var(--ws-primary-fg)',
        }}
        className="rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ws-accent)' }}
            >
              <Award className="h-3.5 w-3.5" />
              {semesterDigest.periodLabel}
            </span>
            <h2 className="mt-1 text-lg font-normal tracking-tight">
              Period Financial Summary
            </h2>
          </div>
          <button
            type="button"
            onClick={handlePrintDigest}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-white/12 px-4 py-2 sm:py-1.5 text-xs font-semibold hover:bg-white/20 transition cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            Save PDF Summary
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-white/8 p-3.5">
            <div className="text-[11px] opacity-65">Total Saved</div>
            <div
              className="mt-1 text-xl font-bold tabular-nums"
              style={{ color: 'var(--ws-accent)' }}
            >
              {fmt(semesterDigest.totalSavedAndSweptCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-xl bg-white/8 p-3.5">
            <div className="text-[11px] opacity-65">Total Income</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {fmt(semesterDigest.grossPersonalInflowsCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-xl bg-white/8 p-3.5">
            <div className="text-[11px] opacity-65">Top Category</div>
            <div className="mt-1 truncate text-sm font-semibold">
              {semesterDigest.topCategoryName ?? 'None yet'}
            </div>
            <div className="text-xs opacity-70 tabular-nums">
              {fmt(semesterDigest.topCategoryCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-xl bg-white/8 p-3.5">
            <div className="text-[11px] opacity-65">Shared Pots Isolated</div>
            <div className="mt-1 inline-flex items-center gap-1 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
              {fmt(semesterDigest.sharedPotProtectedCents, { omitDecimalsIfZero: true })}
            </div>
            <div className="text-[11px] opacity-70">0% mixed with personal cash</div>
          </div>
        </div>
      </section>
    </div>
  );
}
