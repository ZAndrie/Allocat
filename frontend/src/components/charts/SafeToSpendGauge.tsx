import { AlertTriangle, CalendarClock, Lock, Users } from 'lucide-react';
import {
  formatMoney,
  formatShortDate,
  type CurrencyCode,
  type RolloverMode,
  type SafeToSpendResult,
} from '../../core';

interface SafeToSpendGaugeProps {
  result: SafeToSpendResult;
  nextAllowanceDate: string | null;
  rolloverMode: RolloverMode;
  currencyCode?: CurrencyCode;
  onUpdateAllowanceDate?: () => void;
}

export function SafeToSpendGauge({
  result,
  nextAllowanceDate,
  rolloverMode,
  currencyCode = 'PHP',
  onUpdateAllowanceDate,
}: SafeToSpendGaugeProps) {
  const fmt = (
    c: number,
    opts?: { showSign?: boolean; omitDecimalsIfZero?: boolean }
  ) => formatMoney(c, currencyCode, opts);
  const radius = 84;
  const strokeWidth = 14;
  const circumference = Math.PI * radius;
  const progress = Math.max(0, Math.min(100, result.percentRemaining)) / 100;
  const dashOffset = circumference * (1 - progress);

  const tone =
    result.status === 'DEFICIT' || result.status === 'OVERSPENT_TODAY'
      ? {
          arc: '#E11D48',
          badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
          amountText: 'text-rose-600',
          label: result.status === 'DEFICIT' ? 'Overcommitted' : 'Over today’s cap',
        }
      : result.status === 'CAUTION'
        ? {
            arc: '#D97706',
            badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
            amountText: 'text-amber-600',
            label: 'Tight margin today',
          }
        : {
            arc: '#0D9488',
            badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
            amountText: 'text-slate-900',
            label: result.isFlexibleBudget ? 'Available to spend' : 'Safe to spend today',
          };

  return (
    <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs ring-1 ring-slate-200/80">
      {/* Top status row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tone.badgeBg}`}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: tone.arc }}
          />
          {tone.label}
        </span>
        <button
          type="button"
          onClick={onUpdateAllowanceDate}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
            result.isCycleOverdue
              ? 'bg-amber-100 text-amber-900'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          <CalendarClock className="h-3.5 w-3.5" />
          {result.isFlexibleBudget || !nextAllowanceDate
            ? 'Flexible budget · Set payday'
            : result.isCycleOverdue
              ? 'Cycle due — update date'
              : `${result.daysRemaining} days left · Next: ${formatShortDate(nextAllowanceDate)}`}
        </button>
      </div>

      {/* Responsive Split: Semi-circular Gauge + Metrics Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        <div className="sm:col-span-6 flex flex-col items-center">
          <svg
            viewBox="0 0 200 112"
            className="w-full max-w-[260px] overflow-visible"
            aria-label="Daily Safe-to-Spend Gauge"
          >
            <path
              d="M 16 100 A 84 84 0 0 1 184 100"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <path
              d="M 16 100 A 84 84 0 0 1 184 100"
              fill="none"
              stroke={tone.arc}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="-mt-14 text-center">
            <div
              className={`text-3xl lg:text-4xl font-extrabold tracking-tight tabular-nums ${tone.amountText}`}
            >
              {fmt(result.remainingTodayCents)}
            </div>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              of{' '}
              <span className="font-bold text-slate-700">
                {fmt(result.dailyCeilingCents)}
              </span>{' '}
              {result.isFlexibleBudget ? 'available' : 'daily ceiling'} ·{' '}
              {fmt(result.spentTodayCents)} spent today
            </p>
          </div>
        </div>

        {/* Side breakdown tiles */}
        <div className="sm:col-span-6 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Spendable Pool</div>
            <div className="mt-1 text-base font-extrabold text-slate-900 tabular-nums">
              {fmt(result.spendablePoolCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3">
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
              <Lock className="h-3 w-3" />
              Locked Goals
            </div>
            <div className="mt-1 text-base font-extrabold text-indigo-950 tabular-nums">
              {fmt(result.lockedBucketsCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-xl bg-violet-50/70 border border-violet-100 p-3">
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700">
              <Users className="h-3 w-3" />
              Shared Pots
            </div>
            <div className="mt-1 text-base font-extrabold text-violet-950 tabular-nums">
              {fmt(result.sharedPotsCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3">
            <div className="text-[11px] font-semibold text-amber-800">Bills Reserved</div>
            <div className="mt-1 text-base font-extrabold text-amber-950 tabular-nums">
              {fmt(result.fixedObligationsCents, { omitDecimalsIfZero: true })}
            </div>
          </div>
        </div>
      </div>

      {result.status === 'DEFICIT' && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 border border-rose-200/80">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>
            Upcoming obligations and locked buckets exceed liquid cash by{' '}
            <strong className="tabular-nums">
              {fmt(Math.abs(result.spendablePoolCents))}
            </strong>
            . Log an allowance or adjust a reserve.
          </span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>
          Rollover policy:{' '}
          <strong className="text-slate-700">
            {rolloverMode === 'CARRY_TOMORROW'
              ? 'Carry surplus into tomorrow'
              : 'Spread evenly across remaining days'}
          </strong>
        </span>
        <span className="tabular-nums">
          Total liquid across wallets:{' '}
          <strong className="text-slate-800">{fmt(result.liquidCashCents)}</strong>
        </span>
      </div>
    </section>
  );
}
