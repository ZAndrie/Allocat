import { AlertTriangle, CalendarClock, Lock, Users } from 'lucide-react';
import { formatPHP, formatShortDate, type RolloverMode, type SafeToSpendResult } from '../core';

interface SafeToSpendGaugeProps {
  result: SafeToSpendResult;
  nextAllowanceDate: string;
  rolloverMode: RolloverMode;
  onUpdateAllowanceDate?: () => void;
}

export function SafeToSpendGauge({
  result,
  nextAllowanceDate,
  rolloverMode,
  onUpdateAllowanceDate,
}: SafeToSpendGaugeProps) {
  const radius = 84;
  const strokeWidth = 14;
  const circumference = Math.PI * radius; // Semi-circle arc
  const progress = Math.max(0, Math.min(100, result.percentRemaining)) / 100;
  const dashOffset = circumference * (1 - progress);

  const tone =
    result.status === 'DEFICIT' || result.status === 'OVERSPENT_TODAY'
      ? {
          arc: '#E11D48',
          badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
          amountText: 'text-rose-600',
          label:
            result.status === 'DEFICIT'
              ? 'Overcommitted'
              : 'Over today’s cap',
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
            label: 'Safe to spend today',
          };

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80">
      {/* Top status row */}
      <div className="flex items-center justify-between gap-2 mb-1">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone.badgeBg}`}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: tone.arc }}
          />
          {tone.label}
        </span>
        <button
          type="button"
          onClick={onUpdateAllowanceDate}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
            result.isCycleOverdue
              ? 'bg-amber-100 text-amber-900'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          <CalendarClock className="h-3.5 w-3.5" />
          {result.isCycleOverdue
            ? 'Cycle due — update'
            : `${result.daysRemaining}d left · ${formatShortDate(nextAllowanceDate)}`}
        </button>
      </div>

      {/* Semi-circular Gauge */}
      <div className="relative flex flex-col items-center pt-2 pb-1">
        <svg
          viewBox="0 0 200 112"
          className="w-full max-w-[250px] overflow-visible"
          aria-label="Daily Safe-to-Spend Gauge"
        >
          {/* Background track */}
          <path
            d="M 16 100 A 84 84 0 0 1 184 100"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {/* Live remaining arc */}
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
          <div className={`text-3xl font-extrabold tracking-tight tabular-nums ${tone.amountText}`}>
            {formatPHP(result.remainingTodayCents)}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            of <span className="font-semibold text-slate-700">{formatPHP(result.dailyCeilingCents)}</span> ceiling ·{' '}
            <span>{formatPHP(result.spentTodayCents)} spent</span>
          </p>
        </div>
      </div>

      {/* Overcommitted / Overdue alert */}
      {result.status === 'DEFICIT' && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-2 text-xs text-rose-800 border border-rose-200/80">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>
            Upcoming obligations and locked buckets exceed liquid cash by{' '}
            <strong className="tabular-nums">{formatPHP(Math.abs(result.spendablePoolCents))}</strong>.
            Log an allowance or adjust a reserve.
          </span>
        </div>
      )}

      {/* Breakdown pill grid */}
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5 text-center">
        <div className="rounded-xl bg-slate-50 px-2 py-2">
          <div className="text-[11px] font-medium text-slate-500">Spendable Pool</div>
          <div className="mt-0.5 text-xs font-bold text-slate-900 tabular-nums">
            {formatPHP(result.spendablePoolCents, { omitDecimalsIfZero: true })}
          </div>
        </div>
        <div className="rounded-xl bg-indigo-50/70 px-2 py-2">
          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700">
            <Lock className="h-3 w-3" />
            Locked
          </div>
          <div className="mt-0.5 text-xs font-bold text-indigo-900 tabular-nums">
            {formatPHP(result.lockedBucketsCents, { omitDecimalsIfZero: true })}
          </div>
        </div>
        <div className="rounded-xl bg-violet-50/70 px-2 py-2">
          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-700">
            <Users className="h-3 w-3" />
            Shared Pot
          </div>
          <div className="mt-0.5 text-xs font-bold text-violet-900 tabular-nums">
            {formatPHP(result.sharedPotsCents, { omitDecimalsIfZero: true })}
          </div>
        </div>
      </div>

      {/* Footer note */}
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
        <span>
          Rollover:{' '}
          <strong className="text-slate-600">
            {rolloverMode === 'CARRY_TOMORROW' ? 'Carry to tomorrow' : 'Spread across days'}
          </strong>
        </span>
        {result.fixedObligationsCents > 0 && (
          <span className="tabular-nums text-amber-700 font-medium">
            {formatPHP(result.fixedObligationsCents, { omitDecimalsIfZero: true })} bills reserved
          </span>
        )}
      </div>
    </section>
  );
}
