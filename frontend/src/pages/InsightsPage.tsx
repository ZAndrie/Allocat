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
} from '../core';
import type { AllocatState } from '../db';
import { AppIcon } from '../components/Icon';
import { BurnRateChart } from '../components/BurnRateChart';

interface AnalyticsPageProps {
  state: AllocatState;
}

type PeriodDays = 7 | 30 | 120;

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
    periodDays === 7 ? 'Last 7 Days' : periodDays === 30 ? 'Last 30 Days' : '4 Months (120d)';

  const handlePrintDigest = () => {
    const win = window.open('', '_blank', 'width=760,height=860');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Allocat — Period Financial Health Digest</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 28px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 18px; }
    .box { border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px; background: #f8fafc; }
    .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .val { font-size: 20px; font-weight: 800; margin-top: 4px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0d9488;padding-bottom:12px;">
    <div>
      <div style="font-size:11px;font-weight:800;color:#0d9488;text-transform:uppercase;">Allocat · ${semesterDigest.periodLabel}</div>
      <h1 style="margin:4px 0 0;font-size:22px;">${profile.display_name}’s Financial Health Digest</h1>
    </div>
    <button class="no-print" onclick="window.print()" style="background:#0d9488;color:#fff;border:none;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer;">Save / Print PDF</button>
  </div>
  <div class="grid">
    <div class="box"><div class="label">Gross Personal Inflows</div><div class="val">${fmt(semesterDigest.grossPersonalInflowsCents)}</div></div>
    <div class="box"><div class="label">Total Personal Expenses</div><div class="val">${fmt(semesterDigest.totalPersonalExpensesCents)}</div></div>
    <div class="box"><div class="label">Total Saved & Swept</div><div class="val" style="color:#0d9488;">${fmt(semesterDigest.totalSavedAndSweptCents)} (${semesterDigest.netSavingsRatePercent}%)</div></div>
    <div class="box"><div class="label">Top Spending Category</div><div class="val">${semesterDigest.topCategoryName ?? 'N/A'} (${fmt(semesterDigest.topCategoryCents)})</div></div>
    <div class="box"><div class="label">Goals Reached / Active</div><div class="val">${semesterDigest.goalsReachedCount} / ${semesterDigest.activeGoalsCount}</div></div>
    <div class="box"><div class="label">Shared Pots Protected</div><div class="val" style="color:#6d28d9;">${fmt(semesterDigest.sharedPotProtectedCents)} (0% Co-Mingled)</div></div>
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
    <div className="space-y-6">
      {/* Header + Dynamic Timeframe Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Analytics & Spending Radar
          </h1>
          <p className="text-sm text-slate-500">
            Burn-rate pacing, {savingsTargetPercent}% savings benchmark, spending breakdown & anomaly radar
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/75 p-1 self-start sm:self-auto">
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
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                periodDays === opt.days
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      {/* Top Period KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            Gross Inflows ({periodLabel})
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900 tabular-nums">
            {fmt(periodSavings.grossPersonalInflowsCents, { omitDecimalsIfZero: true })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <TrendingDown className="h-3.5 w-3.5 text-rose-500" />
            Personal Spend ({periodLabel})
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900 tabular-nums">
            {fmt(periodBreakdown.totalExpenseCents, { omitDecimalsIfZero: true })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <PiggyBank className="h-3.5 w-3.5 text-teal-600" />
            Saved & Swept ({periodLabel})
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-teal-700 tabular-nums">
            {fmt(periodSavings.savedCents, { omitDecimalsIfZero: true })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Net Savings Rate
          </div>
          <div
            className={`mt-1.5 text-xl font-extrabold tabular-nums ${
              periodSavings.meetsTarget ? 'text-teal-700' : 'text-amber-600'
            }`}
          >
            {periodSavings.ratePercent}%{' '}
            <span className="text-xs font-semibold text-slate-400">
              / {savingsTargetPercent}% goal
            </span>
          </div>
        </div>
      </div>

      {/* Row 1: Burn-Rate Chart (7 cols) + Net Savings Rate Meter (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <BurnRateChart data={weeklyBurnRate} currencyCode={state.currencyCode} />
        </div>

        <section className="lg:col-span-5 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <PiggyBank className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Net Savings Benchmark ({periodLabel})
                </h2>
                <p className="text-xs text-slate-500">
                  Target: save {savingsTargetPercent}%+ of gross inflows
                </p>
              </div>
            </div>
            <div className="text-right">
              <div
                className={`text-2xl font-extrabold tabular-nums ${
                  periodSavings.meetsTarget ? 'text-teal-700' : 'text-amber-600'
                }`}
              >
                {periodSavings.ratePercent}%
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">
                {periodSavings.meetsTarget ? 'On target' : `Below ${savingsTargetPercent}%`}
              </div>
            </div>
          </div>

          <div className="relative pt-1">
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  periodSavings.meetsTarget ? 'bg-teal-600' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, periodSavings.ratePercent)}%` }}
              />
            </div>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-slate-900"
              style={{ left: `${Math.min(95, savingsTargetPercent)}%` }}
              title={`${savingsTargetPercent}% Target`}
            />
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>
                Saved:{' '}
                <strong className="text-slate-900">
                  {fmt(periodSavings.savedCents, { omitDecimalsIfZero: true })}
                </strong>
              </span>
              <span>
                Inflows:{' '}
                <strong className="text-slate-900">
                  {fmt(periodSavings.grossPersonalInflowsCents, {
                    omitDecimalsIfZero: true,
                  })}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-[11px] text-slate-500">Swept Surplus</div>
              <div className="mt-0.5 text-sm font-extrabold text-indigo-700 tabular-nums">
                {fmt(periodSavings.sweptCents, { omitDecimalsIfZero: true })}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-[11px] text-slate-500">Under-Budget Streak</div>
              <div className="mt-0.5 inline-flex items-center gap-1 text-sm font-extrabold text-amber-700 tabular-nums">
                <Flame className="h-3.5 w-3.5" />
                {streaks?.underBudgetStreak ?? 0} days
              </div>
            </div>
          </div>

          {!periodSavings.meetsTarget && periodSavings.gapToTargetCents > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/70 px-3 py-2.5 text-xs text-amber-900">
              Save <strong>{fmt(periodSavings.gapToTargetCents)}</strong> more in this
              window to hit your {savingsTargetPercent}% savings milestone.
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Spending Breakdown (6 cols) + Campus Leakage Radar (6 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          className={`${modules.showSpendingRadar ? 'lg:col-span-6' : 'lg:col-span-12'} rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4`}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Spending Breakdown ({periodLabel})
              </h2>
              <p className="text-xs text-slate-500">
                Personal expenses only (Shared Pots excluded)
              </p>
            </div>
            <span className="text-base font-extrabold text-slate-900 tabular-nums">
              {fmt(periodBreakdown.totalExpenseCents, { omitDecimalsIfZero: true })}
            </span>
          </div>

          {periodBreakdown.totalExpenseCents > 0 && (
            <div className="space-y-2">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {essPct > 0 && <div className="bg-teal-500" style={{ width: `${essPct}%` }} />}
                {acadPct > 0 && <div className="bg-indigo-500" style={{ width: `${acadPct}%` }} />}
                {discPct > 0 && <div className="bg-amber-400" style={{ width: `${discPct}%` }} />}
                {oblPct > 0 && <div className="bg-slate-500" style={{ width: `${oblPct}%` }} />}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-teal-500" />
                  Essential {essPct}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  Work/Study {acadPct}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Discret. {discPct}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-500" />
                  Bills {oblPct}%
                </span>
              </div>
            </div>
          )}

          {periodBreakdown.byCategory.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              Log personal expenses to view category proportions.
            </p>
          ) : (
            <div className="space-y-3 border-t border-slate-100 pt-3">
              {periodBreakdown.byCategory.slice(0, 8).map((item) => (
                <div key={item.categoryId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 truncate">
                      <AppIcon name={item.icon} className="h-3.5 w-3.5 text-slate-400" />
                      {item.name}
                      <span className="text-[10px] text-slate-400">({item.count}×)</span>
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums shrink-0">
                      {fmt(item.totalCents, { omitDecimalsIfZero: true })} · {item.sharePercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, item.sharePercent)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Spending Leakage Radar */}
        {modules.showSpendingRadar && (
        <section className="lg:col-span-6 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Radar className="h-4 w-4 text-indigo-600" />
              Spending Leakage Radar
            </h2>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              On-device detection
            </span>
          </div>

          {leakageAlerts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No unusual spending spikes detected this week. Keep logging daily expenses and
              Leakage Radar will surface micro-expense leaks automatically.
            </div>
          ) : (
            <div className="space-y-3">
              {leakageAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    alert.severity === 'SPIKE'
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-indigo-200/80 bg-indigo-50/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        alert.severity === 'SPIKE'
                          ? 'bg-amber-500 text-white'
                          : 'bg-indigo-600 text-white'
                      }`}
                    >
                      {alert.severity === 'SPIKE' ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900">
                        {alert.headline}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{alert.detail}</p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/95 px-3 py-2 text-xs font-medium text-slate-700">
                    💡 {alert.tradeoffHint}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}
      </div>

      {/* Row 3: Full-Width Period Health Digest */}
      <section className="rounded-3xl bg-slate-900 p-6 text-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
              <Award className="h-3.5 w-3.5" />
              {semesterDigest.periodLabel}
            </span>
            <h2 className="mt-1.5 text-lg font-extrabold">
              Period Financial Health Digest
            </h2>
          </div>
          <button
            type="button"
            onClick={handlePrintDigest}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Export Digest PDF
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white/8 p-4">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Total Saved & Swept
            </div>
            <div className="mt-1 text-xl font-extrabold text-teal-300 tabular-nums">
              {fmt(semesterDigest.totalSavedAndSweptCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-2xl bg-white/8 p-4">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Gross Personal Inflows
            </div>
            <div className="mt-1 text-xl font-extrabold text-white tabular-nums">
              {fmt(semesterDigest.grossPersonalInflowsCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-2xl bg-white/8 p-4">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Top Expense Category
            </div>
            <div className="mt-1 truncate text-sm font-bold text-white">
              {semesterDigest.topCategoryName ?? 'No expenses yet'}
            </div>
            <div className="text-xs text-slate-300 tabular-nums">
              {fmt(semesterDigest.topCategoryCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-2xl bg-white/8 p-4">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Co-Mingling Safety
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-violet-300">
              <ShieldCheck className="h-4 w-4" />
              0% Mixed Funds
            </div>
            <div className="text-xs text-slate-300 tabular-nums">
              {fmt(semesterDigest.sharedPotProtectedCents, { omitDecimalsIfZero: true })} isolated
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-teal-400" />
            {semesterDigest.transactionCount} transactions tracked this period
          </span>
          <span>
            Goals reached: {semesterDigest.goalsReachedCount}/{semesterDigest.activeGoalsCount} ·
            Debts settled: {semesterDigest.debtsSettledCount}
          </span>
        </div>
      </section>
    </div>
  );
}

export const InsightsPage = AnalyticsPage;
