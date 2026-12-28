import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Gauge,
  Lock,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  CURRENCY_OPTIONS,
  formatMoney,
  getCurrencySymbol,
  pesosToCents,
  type CurrencyCode,
} from '../../core';

interface SimulatorScenario {
  id: string;
  label: string;
  tagline: string;
  incomeBasePhp: number;
  days: number;
  lockedBasePhp: number;
  sharedBasePhp: number;
}

const SCENARIOS: SimulatorScenario[] = [
  {
    id: 'salaried',
    label: 'Salaried',
    tagline: 'Bi-weekly payday with bills & 20% savings locked',
    incomeBasePhp: 18000,
    days: 14,
    lockedBasePhp: 6500,
    sharedBasePhp: 2400,
  },
  {
    id: 'freelancer',
    label: 'Freelancer',
    tagline: 'Pacing a client payout across 21 days',
    incomeBasePhp: 32000,
    days: 21,
    lockedBasePhp: 11000,
    sharedBasePhp: 3000,
  },
  {
    id: 'household',
    label: 'Household',
    tagline: 'Personal cashflow with shared utilities isolated',
    incomeBasePhp: 24000,
    days: 15,
    lockedBasePhp: 7200,
    sharedBasePhp: 5500,
  },
  {
    id: 'student',
    label: 'Student',
    tagline: 'Weekly allowance + walled-off group project pot',
    incomeBasePhp: 1500,
    days: 7,
    lockedBasePhp: 300,
    sharedBasePhp: 400,
  },
];

// Friendly rough multipliers so preset examples look natural in every currency
const CURRENCY_SCALE: Record<CurrencyCode, number> = {
  PHP: 1,
  USD: 0.04,
  EUR: 0.035,
  GBP: 0.03,
  SGD: 0.05,
  AUD: 0.055,
  JPY: 3.5,
};

function scaleAmount(phpAmount: number, currency: CurrencyCode): string {
  const scaled = phpAmount * CURRENCY_SCALE[currency];
  if (currency === 'JPY') {
    return String(Math.max(100, Math.round(scaled / 100) * 100));
  }
  if (currency === 'PHP') {
    return String(Math.round(scaled));
  }
  return String(Math.max(10, Math.round(scaled / 5) * 5));
}

interface SafeToSpendSimulatorProps {
  currencyCode: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
}

export function SafeToSpendSimulator({
  currencyCode,
  onCurrencyChange,
}: SafeToSpendSimulatorProps) {
  const [activeScenarioId, setActiveScenarioId] = useState<string>('salaried');
  const [simIncome, setSimIncome] = useState(() => scaleAmount(18000, currencyCode));
  const [simDays, setSimDays] = useState('14');
  const [simLocked, setSimLocked] = useState(() => scaleAmount(6500, currencyCode));
  const [simSharedPot, setSimSharedPot] = useState(() => scaleAmount(2400, currencyCode));

  const symbol = getCurrencySymbol(currencyCode);

  const fmt = (cents: number, omitDecimalsIfZero = false) =>
    formatMoney(cents, currencyCode, { omitDecimalsIfZero });

  const applyScenario = (scenario: SimulatorScenario, targetCurrency = currencyCode) => {
    setActiveScenarioId(scenario.id);
    setSimIncome(scaleAmount(scenario.incomeBasePhp, targetCurrency));
    setSimDays(String(scenario.days));
    setSimLocked(scaleAmount(scenario.lockedBasePhp, targetCurrency));
    setSimSharedPot(scaleAmount(scenario.sharedBasePhp, targetCurrency));
  };

  const handleCurrencySelect = (nextCurrency: CurrencyCode) => {
    onCurrencyChange(nextCurrency);
    const current = SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];
    applyScenario(current, nextCurrency);
  };

  const simResult = useMemo(() => {
    const personalIncome = Math.max(0, pesosToCents(simIncome));
    const days = Math.max(1, Math.min(365, parseInt(simDays || '1', 10) || 1));
    const locked = Math.max(0, pesosToCents(simLocked));
    const shared = Math.max(0, pesosToCents(simSharedPot));
    const rawSpendable = personalIncome - locked;
    const isDeficit = rawSpendable < 0;
    const spendable = Math.max(0, rawSpendable);
    const dailyCap = Math.floor(spendable / days);
    const savingsRate =
      personalIncome > 0
        ? Math.min(100, Math.round((Math.min(locked, personalIncome) / personalIncome) * 100))
        : 0;
    const totalHeld = personalIncome + shared;

    const spendablePct = totalHeld > 0 ? Math.round((spendable / totalHeld) * 100) : 0;
    const lockedPct =
      totalHeld > 0 ? Math.round((Math.min(locked, personalIncome) / totalHeld) * 100) : 0;
    const sharedPct = Math.max(0, 100 - spendablePct - lockedPct);

    // Gauge progress reflects healthy spendable availability vs overcommitment
    const gaugeProgress = isDeficit
      ? 0.06
      : personalIncome > 0
        ? Math.max(0.12, Math.min(0.95, spendable / personalIncome))
        : 0;

    return {
      personalIncome,
      totalHeld,
      spendable,
      deficitCents: isDeficit ? Math.abs(rawSpendable) : 0,
      isDeficit,
      dailyCap,
      savingsRate,
      days,
      locked,
      shared,
      spendablePct,
      lockedPct,
      sharedPct,
      gaugeProgress,
    };
  }, [simIncome, simDays, simLocked, simSharedPot]);

  const activeScenario = SCENARIOS.find((s) => s.id === activeScenarioId);
  const arcRadius = 46;
  const arcCircumference = Math.PI * arcRadius;
  const arcDashOffset = arcCircumference * (1 - simResult.gaugeProgress);

  return (
    <div className="relative rounded-3xl bg-white p-5 sm:p-6 shadow-xl shadow-slate-900/[0.06] ring-1 ring-slate-200/90 space-y-4">
      {/* Header Row + Currency Switcher */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
            <Gauge className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-teal-700">
              Interactive Formula Preview
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
              Safe-to-Spend Simulator
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <label htmlFor="sim-currency" className="sr-only">
            Preview currency
          </label>
          <select
            id="sim-currency"
            value={currencyCode}
            onChange={(e) => handleCurrencySelect(e.target.value as CurrencyCode)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-300 focus:border-teal-500 focus:bg-white focus:outline-none cursor-pointer"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => applyScenario(activeScenario ?? SCENARIOS[0])}
            title="Reset sample numbers"
            aria-label="Reset sample numbers"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800 transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Lifestyle Scenario Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-slate-400 mr-1">Try preset:</span>
        {SCENARIOS.map((sc) => {
          const isActive = sc.id === activeScenarioId;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => applyScenario(sc)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              {sc.label}
            </button>
          );
        })}
      </div>

      {/* Result Showcase Panel with Mini Gauge */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-5 text-white relative overflow-hidden">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-teal-500/20 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-200">
              <span
                className={`h-2 w-2 rounded-full ${
                  simResult.isDeficit ? 'bg-rose-400' : 'bg-teal-400'
                }`}
              />
              {simResult.isDeficit ? 'Overcommitted Pool' : 'Safe to Spend Today'}
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
              {fmt(simResult.dailyCap)}
              <span className="text-sm font-semibold text-slate-300"> /day</span>
            </div>
            <div className="text-xs text-slate-300 tabular-nums">
              Across <strong className="text-white">{simResult.days}</strong>{' '}
              {simResult.days === 1 ? 'day' : 'days'} ·{' '}
              <strong className="text-teal-200">{fmt(simResult.spendable, true)}</strong>{' '}
              spendable pool
            </div>
          </div>

          {/* Mini SVG Gauge + Badges */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5">
            <svg
              viewBox="0 0 116 64"
              className="w-24 h-13 overflow-visible shrink-0"
              aria-hidden="true"
            >
              <path
                d="M 12 56 A 46 46 0 0 1 104 56"
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 12 56 A 46 46 0 0 1 104 56"
                fill="none"
                stroke={simResult.isDeficit ? '#FB7185' : '#2DD4BF'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={arcCircumference}
                strokeDashoffset={arcDashOffset}
                className="transition-all duration-500 ease-out"
              />
              <text
                x="58"
                y="52"
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                fill="#FFFFFF"
              >
                {simResult.isDeficit ? 'Deficit' : `${100 - simResult.savingsRate}% free`}
              </text>
            </svg>

            <div className="flex flex-wrap sm:justify-end gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-teal-200 tabular-nums">
                <Lock className="h-3 w-3" />
                {simResult.savingsRate}% Protected
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-violet-500/25 px-2.5 py-1 text-[11px] font-bold text-violet-200 tabular-nums">
                <Users className="h-3 w-3" />
                {fmt(simResult.shared, true)} Walled Off
              </span>
            </div>
          </div>
        </div>

        {/* Visual Isolation Breakdown Bar */}
        {simResult.totalHeld > 0 && (
          <div className="relative mt-4 pt-3.5 border-t border-white/10 space-y-2">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              {simResult.spendablePct > 0 && (
                <div
                  className="bg-teal-400 transition-all duration-300"
                  style={{ width: `${simResult.spendablePct}%` }}
                  title={`Spendable Pool (${simResult.spendablePct}%)`}
                />
              )}
              {simResult.lockedPct > 0 && (
                <div
                  className="bg-indigo-400 transition-all duration-300"
                  style={{ width: `${simResult.lockedPct}%` }}
                  title={`Locked Savings & Bills (${simResult.lockedPct}%)`}
                />
              )}
              {simResult.sharedPct > 0 && (
                <div
                  className="bg-violet-400 transition-all duration-300"
                  style={{ width: `${simResult.sharedPct}%` }}
                  title={`Walled-Off Shared Pot (${simResult.sharedPct}%)`}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-teal-400" />
                Spendable {simResult.spendablePct}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-400" />
                Locked {simResult.lockedPct}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-400" />
                Shared Pot {simResult.sharedPct}% (Excluded)
              </span>
            </div>
          </div>
        )}
      </div>

      {simResult.isDeficit && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <span>
            Locked savings &amp; bills exceed personal income by{' '}
            <strong className="tabular-nums">{fmt(simResult.deficitCents)}</strong>. Allocat
            flags this immediately so your daily cap stays honest.
          </span>
        </div>
      )}

      {/* Inputs Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="sim-income"
            className="block text-[11px] font-bold text-slate-600 mb-1"
          >
            Personal Income ({symbol})
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
              {symbol}
            </span>
            <input
              id="sim-income"
              type="number"
              min="0"
              value={simIncome}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setSimIncome(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-sm font-bold text-slate-900 tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="sim-days"
            className="block text-[11px] font-bold text-slate-600 mb-1"
          >
            Days Until Next Income
          </label>
          <input
            id="sim-days"
            type="number"
            min="1"
            max="365"
            value={simDays}
            onChange={(e) => {
              setActiveScenarioId('custom');
              setSimDays(e.target.value);
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sim-locked"
            className="block text-[11px] font-bold text-indigo-700 mb-1"
          >
            Locked Savings &amp; Bills ({symbol})
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-indigo-400">
              {symbol}
            </span>
            <input
              id="sim-locked"
              type="number"
              min="0"
              value={simLocked}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setSimLocked(e.target.value);
              }}
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50/40 py-2 pl-8 pr-3 text-sm font-bold text-indigo-950 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="sim-shared"
            className="block text-[11px] font-bold text-violet-700 mb-1"
          >
            Shared Group Pot Held ({symbol})
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-violet-400">
              {symbol}
            </span>
            <input
              id="sim-shared"
              type="number"
              min="0"
              value={simSharedPot}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setSimSharedPot(e.target.value);
              }}
              className="w-full rounded-xl border border-violet-200 bg-violet-50/40 py-2 pl-8 pr-3 text-sm font-bold text-violet-950 tabular-nums focus:border-violet-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Zero Co-Mingling Footnote */}
      <div className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 border border-slate-100">
        <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
        <p className="leading-relaxed">
          Even though your wallet holds{' '}
          <strong className="text-slate-900 tabular-nums">
            {fmt(simResult.totalHeld)}
          </strong>{' '}
          in total cash, Allocat strictly isolates locked reserves and shared group pots so
          you never accidentally spend money that isn’t yours.
        </p>
      </div>
    </div>
  );
}
