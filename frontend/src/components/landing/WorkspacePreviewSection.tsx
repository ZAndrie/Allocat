import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Coffee,
  FileSpreadsheet,
  Flame,
  Gauge,
  HandCoins,
  Lock,
  Radar,
  Receipt,
  ShieldCheck,
  Sparkles,
  Split,
  Users,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { formatMoney, type CurrencyCode } from '../../core';

type PreviewTabId = 'dashboard' | 'analytics' | 'splits' | 'shared-pots';

const CURRENCY_MULT: Record<CurrencyCode, number> = {
  PHP: 1,
  USD: 0.04,
  EUR: 0.035,
  GBP: 0.03,
  SGD: 0.05,
  AUD: 0.055,
  JPY: 3.5,
};

function scaleCents(phpCents: number, currency: CurrencyCode): number {
  const raw = phpCents * CURRENCY_MULT[currency];
  if (currency === 'JPY') return Math.round(raw / 10000) * 10000;
  if (currency === 'PHP') return phpCents;
  return Math.max(100, Math.round(raw / 100) * 100);
}

const PREVIEW_TABS: Array<{
  id: PreviewTabId;
  label: string;
  route: string;
  icon: typeof Gauge;
  summary: string;
}> = [
  {
    id: 'dashboard',
    label: 'Daily Cashflow',
    route: 'allocat.app/dashboard',
    icon: Gauge,
    summary: 'Real-time Safe-to-Spend gauge, 1-tap Quick-Log chips, and evening Pocket Sweeps.',
  },
  {
    id: 'analytics',
    label: 'Burn-Rate & Radar',
    route: 'allocat.app/analytics',
    icon: BarChart3,
    summary: 'Weekly cumulative burn curve, Net Savings Rate benchmark, and micro-leak alerts.',
  },
  {
    id: 'splits',
    label: 'Auto-Splits & Debts',
    route: 'allocat.app/plan',
    icon: Split,
    summary: 'Pay-Yourself-First paycheck splits with essential floor guardrails and bi-directional debt tracking.',
  },
  {
    id: 'shared-pots',
    label: 'Isolated Shared Pots',
    route: 'allocat.app/wallets',
    icon: Users,
    summary: 'Walled-off group collections with member checklists, compressed receipts, and PDF/CSV proof.',
  },
];

interface WorkspacePreviewSectionProps {
  currencyCode: CurrencyCode;
  isAuthenticated: boolean;
  onPrimaryAction: () => void;
}

export function WorkspacePreviewSection({
  currencyCode,
  isAuthenticated,
  onPrimaryAction,
}: WorkspacePreviewSectionProps) {
  const [activeTab, setActiveTab] = useState<PreviewTabId>('dashboard');
  const [demoSpentExtra, setDemoSpentExtra] = useState(0);
  const [selectedBurnDay, setSelectedBurnDay] = useState(4);

  const fmt = (phpCents: number, omitDecimalsIfZero = true) =>
    formatMoney(scaleCents(phpCents, currencyCode), currencyCode, {
      omitDecimalsIfZero,
    });

  const fmtRawCents = (cents: number, omitDecimalsIfZero = true) =>
    formatMoney(cents, currencyCode, { omitDecimalsIfZero });

  const activeTabMeta = PREVIEW_TABS.find((t) => t.id === activeTab) ?? PREVIEW_TABS[0];

  // Interactive demo dashboard calculations
  const baseDailyCapCents = scaleCents(82000, currencyCode);
  const baseSpentCents = scaleCents(23500, currencyCode);
  const spentTodayCents = baseSpentCents + demoSpentExtra;
  const remainingTodayCents = Math.max(0, baseDailyCapCents - spentTodayCents);
  const pctRemaining = Math.max(
    0,
    Math.min(100, Math.round((remainingTodayCents / Math.max(1, baseDailyCapCents)) * 100))
  );
  const gaugeRadius = 74;
  const gaugeCirc = Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc * (1 - pctRemaining / 100);

  const quickChips = [
    { label: 'Lunch / Meal', phpCents: 12000, icon: Utensils },
    { label: 'Coffee Break', phpCents: 8500, icon: Coffee },
    { label: 'Quick Transit', phpCents: 4500, icon: Zap },
  ];

  // Sample 7-day burn-rate points (Mon-Sun, Fri is today)
  const burnDays = [
    { day: 'Mon', planned: 80000, actual: 64000, future: false },
    { day: 'Tue', planned: 160000, actual: 142000, future: false },
    { day: 'Wed', planned: 240000, actual: 205000, future: false },
    { day: 'Thu', planned: 320000, actual: 279000, future: false },
    { day: 'Fri', planned: 400000, actual: 341000, future: false },
    { day: 'Sat', planned: 480000, actual: 0, future: true },
    { day: 'Sun', planned: 560000, actual: 0, future: true },
  ];

  const chartW = 360;
  const chartH = 148;
  const padL = 16;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxVal = 560000;
  const xPos = (i: number) => padL + (i / (burnDays.length - 1)) * plotW;
  const yPos = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const plannedPath = burnDays
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(d.planned).toFixed(1)}`)
    .join(' ');
  const elapsed = burnDays.filter((d) => !d.future);
  const actualPath = elapsed
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(d.actual).toFixed(1)}`)
    .join(' ');
  const areaPath = `${actualPath} L ${xPos(elapsed.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
  const activeBurnPoint = burnDays[selectedBurnDay] ?? burnDays[4];

  return (
    <section
      id="preview"
      className="scroll-mt-20 border-t border-slate-200/80 bg-white py-16 lg:py-22"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Heading + Single-Row Segmented Tab Selector */}
        <div className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
              <Sparkles className="h-3.5 w-3.5" />
              Interactive Workspace Preview
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900">
              See what lives inside your private workspace
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Explore live read-only snapshots of Allocat’s four core screens. Everything
              shown adapts to your currency ({currencyCode}) and stays locked behind your
              account.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Workspace preview tabs"
            className="inline-flex flex-wrap gap-1.5 rounded-2xl bg-slate-100 p-1.5 ring-1 ring-slate-200/70"
          >
            {PREVIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${isSelected ? 'text-teal-600' : 'text-slate-400'}`}
                  />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop App Window Frame */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-[#F7F9FB] shadow-xl shadow-slate-900/[0.05]">
          {/* Browser / App Chrome Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              <div className="ml-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                <Lock className="h-3 w-3 text-teal-600" />
                {activeTabMeta.route}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[10px] font-bold text-teal-800">
                Read-Only Sample Data
              </span>
              <span className="hidden sm:inline-block text-xs font-medium text-slate-500">
                {activeTabMeta.summary}
              </span>
            </div>
          </div>

          {/* Active Tab Stage */}
          <div className="p-5 sm:p-7">
            {activeTab === 'dashboard' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Gauge Preview */}
                <div className="lg:col-span-7 rounded-2xl bg-white p-5 sm:p-6 ring-1 ring-slate-200/80 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                        remainingTodayCents <= 0
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : pctRemaining < 35
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-teal-50 text-teal-700 border-teal-200'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          remainingTodayCents <= 0
                            ? 'bg-rose-600'
                            : pctRemaining < 35
                              ? 'bg-amber-500'
                              : 'bg-teal-600'
                        }`}
                      />
                      {remainingTodayCents <= 0
                        ? 'Reached today’s cap'
                        : pctRemaining < 35
                          ? 'Tight margin today'
                          : 'Safe to spend today'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                      <Clock className="h-3.5 w-3.5" />
                      9 days left · Next Payday
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    <div className="sm:col-span-6 flex flex-col items-center">
                      <svg
                        viewBox="0 0 180 100"
                        className="w-full max-w-[230px] overflow-visible"
                        aria-hidden="true"
                      >
                        <path
                          d="M 16 88 A 74 74 0 0 1 164 88"
                          fill="none"
                          stroke="#E2E8F0"
                          strokeWidth="13"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 16 88 A 74 74 0 0 1 164 88"
                          fill="none"
                          stroke={
                            remainingTodayCents <= 0
                              ? '#E11D48'
                              : pctRemaining < 35
                                ? '#D97706'
                                : '#0D9488'
                          }
                          strokeWidth="13"
                          strokeLinecap="round"
                          strokeDasharray={gaugeCirc}
                          strokeDashoffset={gaugeOffset}
                          className="transition-all duration-500 ease-out"
                        />
                      </svg>
                      <div className="-mt-12 text-center">
                        <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                          {fmtRawCents(remainingTodayCents, false)}
                        </div>
                        <p className="mt-1 text-xs text-slate-500 tabular-nums">
                          of{' '}
                          <strong className="text-slate-700">
                            {fmtRawCents(baseDailyCapCents)}
                          </strong>{' '}
                          cap · {fmtRawCents(spentTodayCents)} spent
                        </p>
                      </div>
                    </div>

                    <div className="sm:col-span-6 grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Spendable Pool
                        </div>
                        <div className="mt-1 text-base font-extrabold text-slate-900 tabular-nums">
                          {fmt(738000)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3">
                        <div className="text-[11px] font-semibold text-indigo-700">
                          Locked Goals
                        </div>
                        <div className="mt-1 text-base font-extrabold text-indigo-950 tabular-nums">
                          {fmt(420000)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-violet-50/70 border border-violet-100 p-3">
                        <div className="text-[11px] font-semibold text-violet-700">
                          Shared Pots
                        </div>
                        <div className="mt-1 text-base font-extrabold text-violet-950 tabular-nums">
                          {fmt(240000)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3">
                        <div className="text-[11px] font-semibold text-amber-800">
                          Bills Reserved
                        </div>
                        <div className="mt-1 text-base font-extrabold text-amber-950 tabular-nums">
                          {fmt(310000)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Interactive Quick-Log Sandbox + Evening Sweep */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-3.5 flex-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          1-Click Quick-Log Chips
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Try tapping a chip to watch the live gauge react
                        </p>
                      </div>
                      {demoSpentExtra > 0 && (
                        <button
                          type="button"
                          onClick={() => setDemoSpentExtra(0)}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200 transition cursor-pointer"
                        >
                          Undo
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                      {quickChips.map((chip) => {
                        const ChipIcon = chip.icon;
                        const amt = scaleCents(chip.phpCents, currencyCode);
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setDemoSpentExtra((prev) => prev + amt)}
                            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-left hover:border-teal-400 hover:bg-teal-50/50 transition cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-teal-600 ring-1 ring-slate-200">
                                <ChipIcon className="h-3.5 w-3.5" />
                              </span>
                              {chip.label}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                              -{fmtRawCents(amt)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-r from-teal-700 to-slate-900 p-4 text-white flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-200">
                        <Flame className="h-3.5 w-3.5" />
                        9 PM Pocket Sweep · 11-Day Streak
                      </div>
                      <p className="text-xs text-slate-200">
                        Sweep unused daily surplus straight into your Emergency Fund jar.
                      </p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold tabular-nums">
                      +{fmtRawCents(remainingTodayCents)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'analytics' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Interactive Weekly Burn-Rate Curve */}
                <div className="lg:col-span-7 rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Weekly Burn-Rate Curve
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Click any day to compare actual cumulative spend vs. planned cap
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-700">
                      <CheckCircle2 className="h-3 w-3" />
                      14.8% under cap
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs">
                    <span className="font-bold text-slate-700">
                      {activeBurnPoint.day}
                      {activeBurnPoint.future ? ' · Projected' : ' · Logged'}
                    </span>
                    <div className="flex items-center gap-4 tabular-nums">
                      {!activeBurnPoint.future && (
                        <span className="font-extrabold text-teal-700">
                          Actual: {fmt(activeBurnPoint.actual)}
                        </span>
                      )}
                      <span className="font-semibold text-slate-500">
                        Planned Cap: {fmt(activeBurnPoint.planned)}
                      </span>
                    </div>
                  </div>

                  <svg
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    className="w-full overflow-visible"
                    aria-label="Sample weekly burn-rate chart"
                  >
                    {[0, 0.5, 1].map((r) => {
                      const y = padT + plotH * (1 - r);
                      return (
                        <line
                          key={r}
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="#F1F5F9"
                          strokeWidth="1"
                        />
                      );
                    })}
                    <path
                      d={plannedPath}
                      fill="none"
                      stroke="#94A3B8"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                    <path d={areaPath} fill="rgba(13, 148, 136, 0.13)" />
                    <path
                      d={actualPath}
                      fill="none"
                      stroke="#0D9488"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {burnDays.map((d, i) => {
                      const cx = xPos(i);
                      const cy = yPos(d.future ? d.planned : d.actual);
                      const isSel = i === selectedBurnDay;
                      return (
                        <g
                          key={d.day}
                          onClick={() => setSelectedBurnDay(i)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={cx - 20}
                            y={padT}
                            width={40}
                            height={plotH + 22}
                            fill="transparent"
                          />
                          {!d.future && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isSel ? 5.5 : 3.5}
                              fill="#FFFFFF"
                              stroke="#0D9488"
                              strokeWidth={isSel ? 3 : 2}
                            />
                          )}
                          <text
                            x={cx}
                            y={chartH - 6}
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight={isSel ? '700' : '500'}
                            fill={isSel ? '#0F172A' : '#94A3B8'}
                          >
                            {d.day}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Right Column: Net Savings Rate + Spending Radar */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        Net Savings Rate
                      </span>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-700">
                        Target: 20%
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                        24.6%
                      </span>
                      <span className="text-xs font-semibold text-teal-600">
                        +4.6% ahead of goal
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-teal-500 to-emerald-500" />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-3 flex-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-700">
                      <Radar className="h-4 w-4" />
                      Spending Radar Alert
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 space-y-1">
                      <div className="text-xs font-bold text-amber-950">
                        Coffee &amp; Treats spiked +34% vs last week
                      </div>
                      <p className="text-[11px] text-amber-900/80 leading-relaxed">
                        5 small purchases totaled{' '}
                        <strong className="tabular-nums">{fmt(68000)}</strong>. Trimming 2
                        trips pulls your Laptop Upgrade ETA 6 days closer.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'splits' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Auto-Split Waterfall */}
                <div className="lg:col-span-7 rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Pay-Yourself-First Split Execution
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Incoming payday ({fmt(1800000)}) auto-partitioned before spending
                        starts
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      Floor Guardrail Passed
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      {
                        name: 'Emergency Fund Jar (15%)',
                        amount: fmt(270000),
                        bar: 'w-[18%] bg-indigo-500',
                        tag: 'Locked Goal',
                      },
                      {
                        name: 'Fixed Bills Reserve (Rent & Internet)',
                        amount: fmt(380000),
                        bar: 'w-[24%] bg-amber-500',
                        tag: 'Obligation',
                      },
                      {
                        name: 'Debt Payoff Jar (10%)',
                        amount: fmt(180000),
                        bar: 'w-[12%] bg-rose-500',
                        tag: 'Linked Debt',
                      },
                      {
                        name: 'Personal Spendable Pool (Remainder)',
                        amount: fmt(970000),
                        bar: 'w-[54%] bg-teal-600',
                        tag: 'Daily Safe-to-Spend',
                      },
                    ].map((row) => (
                      <div
                        key={row.name}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-800">{row.name}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="hidden sm:inline rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                              {row.tag}
                            </span>
                            <span className="font-extrabold text-slate-900 tabular-nums">
                              {row.amount}
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div className={`h-full rounded-full ${row.bar}`} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bi-Directional Debt Ledger */}
                <div className="lg:col-span-5 rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                      <HandCoins className="h-4 w-4 text-rose-600" />
                      Bi-Directional Debt Ledger
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      Partial payments supported
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-rose-900">Owed by Me · Marco</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                          Linked to Auto-Split
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-rose-950 tabular-nums">
                          {fmt(150000)} left
                        </span>
                        <span className="text-[11px] text-rose-700">60% repaid</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-teal-900">Owed to Me · Sam</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-teal-700 border border-teal-200">
                          Concert Tickets
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-teal-950 tabular-nums">
                          {fmt(95000)} pending
                        </span>
                        <span className="text-[11px] text-teal-700">Due next Friday</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'shared-pots' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Shared Pot Checklist */}
                <div className="lg:col-span-7 rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">
                        <Users className="h-3.5 w-3.5" />
                        Isolated Shared Pot
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        Apartment Utilities &amp; Weekend Trip
                      </h3>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-violet-950 tabular-nums">
                        {fmt(240000)}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        3 of 4 members paid
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {[
                      { name: 'Jamie Cruz', share: fmt(80000), status: 'PAID' },
                      { name: 'Alex Reyes (You)', share: fmt(80000), status: 'PAID' },
                      { name: 'Mika Santos', share: fmt(80000), status: 'PAID' },
                      { name: 'Devon Lim', share: fmt(80000), status: 'PARTIAL' },
                    ].map((member) => (
                      <div
                        key={member.name}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-slate-800">{member.name}</span>
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-slate-600 tabular-nums">
                            {member.share}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              member.status === 'PAID'
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {member.status === 'PAID' ? 'Paid' : 'Partial'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Isolation Proof & Exports */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  <div className="rounded-2xl bg-violet-950 p-5 text-white space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-200">
                      <ShieldCheck className="h-4 w-4 text-teal-300" />
                      Zero Co-Mingling Guarantee
                    </div>
                    <p className="text-xs text-violet-100/90 leading-relaxed">
                      Even if this {fmt(240000)} sits in your personal e-wallet or bank
                      account, Allocat deducts it completely from your Daily Safe-to-Spend,
                      burn-rate charts, and personal Net Savings Rate.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80 space-y-3 flex-1">
                    <div className="text-xs font-extrabold text-slate-900">
                      Transparent Group Proof
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1">
                        <Receipt className="h-4 w-4 text-violet-600" />
                        <div className="font-bold text-slate-800">Receipt Photos</div>
                        <div className="text-[11px] text-slate-500">
                          Compressed offline storage
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1">
                        <FileSpreadsheet className="h-4 w-4 text-teal-600" />
                        <div className="font-bold text-slate-800">PDF &amp; CSV Export</div>
                        <div className="text-[11px] text-slate-500">
                          Ready to share in group chat
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Preview Footer Callout */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200/80 bg-white px-5 sm:px-7 py-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Wallet className="h-4 w-4 text-teal-600 shrink-0" />
              <span>
                Want to test every screen live? Sign in with the built-in Demo Testing
                Account on the Login page or create your own workspace.
              </span>
            </div>
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center gap-1.5 shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
            >
              {isAuthenticated ? 'Open My Workspace' : 'Try It Free'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
