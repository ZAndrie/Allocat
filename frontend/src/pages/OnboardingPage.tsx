import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Radar,
  ShieldCheck,
  Sparkles,
  Split,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatPHP,
  nextCycleDateKey,
  pesosToCents,
  toLocalDateKey,
  type AllowanceCycle,
  type RolloverMode,
} from '../core';
import { completeOnboarding, seedFullDemoData } from '../db';

const CYCLES: Array<{ value: AllowanceCycle; label: string; sub: string }> = [
  { value: 'DAILY', label: 'Daily', sub: 'Baon every school day' },
  { value: 'WEEKLY', label: 'Weekly', sub: 'Every 7 days' },
  { value: 'BIWEEKLY', label: 'Bi-Weekly', sub: 'Every 14 days' },
  { value: 'MONTHLY', label: 'Monthly', sub: 'Once a month' },
  { value: 'IRREGULAR', label: 'Irregular', sub: 'Custom target date' },
];

export function OnboardingPage({ defaultName = '' }: { defaultName?: string }) {
  const navigate = useNavigate();
  const todayKey = toLocalDateKey();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(defaultName);
  const [cycle, setCycle] = useState<AllowanceCycle>('WEEKLY');
  const [nextDate, setNextDate] = useState(nextCycleDateKey(todayKey, 'WEEKLY'));
  const [rolloverMode, setRolloverMode] = useState<RolloverMode>('SPREAD_REMAINING');
  const [simpleWalletMode, setSimpleWalletMode] = useState(false);
  const [cashInput, setCashInput] = useState('500');
  const [gcashInput, setGcashInput] = useState('1000');
  const [mayaInput, setMayaInput] = useState('0');
  const [emergencyInput, setEmergencyInput] = useState('300');
  const [enableSplit, setEnableSplit] = useState(true);
  const [splitInput, setSplitInput] = useState('100');
  const [busy, setBusy] = useState(false);

  const handleCycleSelect = (next: AllowanceCycle) => {
    setCycle(next);
    setNextDate(nextCycleDateKey(todayKey, next));
  };

  const totalStartingCents =
    Math.max(0, pesosToCents(cashInput)) +
    (simpleWalletMode
      ? 0
      : Math.max(0, pesosToCents(gcashInput)) + Math.max(0, pesosToCents(mayaInput)));

  const handleFinish = async () => {
    setBusy(true);
    try {
      await completeOnboarding({
        displayName: displayName || 'Student',
        allowanceCycle: cycle,
        nextAllowanceDate: nextDate,
        rolloverMode,
        simpleWalletMode,
        startingCashCents: Math.max(0, pesosToCents(cashInput)),
        startingGcashCents: Math.max(0, pesosToCents(gcashInput)),
        startingMayaCents: Math.max(0, pesosToCents(mayaInput)),
        initialEmergencyFundCents: Math.max(0, pesosToCents(emergencyInput)),
        enableStarterSplitRule: enableSplit,
        starterSplitAmountCents: Math.max(0, pesosToCents(splitInput)),
      });
      navigate('/dashboard');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDemo = async () => {
    setBusy(true);
    try {
      await seedFullDemoData();
      navigate('/dashboard');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F7F9FB] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200/90 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Feature Showcase Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-7 sm:p-9 text-white flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-500 text-xl font-extrabold text-white shadow-md">
                ₱
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">Allocat</h1>
                <p className="text-xs text-teal-200/80">
                  Student Money, Expenses & Savings Web App
                </p>
              </div>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
                Know what’s safe to spend before nightfall.
              </h2>
              <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                Built around real college cashflow cycles—daily and weekly allowances,
                GCash/Maya + cash custody, and zero-bloat campus tracking.
              </p>
            </div>

            <div className="space-y-3.5 pt-2">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Daily Safe-to-Spend Gauge</div>
                  <p className="text-xs text-slate-400">
                    Turns total cash into a clear daily cap with rollover & pocket sweeps.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                  <Split className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Pay-Yourself-First Auto-Splits</div>
                  <p className="text-xs text-slate-400">
                    Automatically routes savings and peer loan repayments on allowance drops.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Isolated Shared Group Pots</div>
                  <p className="text-xs text-slate-400">
                    Wall off thesis & org collections with receipt proof and PDF exports.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                  <Radar className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Burn-Rate & Leakage Radar</div>
                  <p className="text-xs text-slate-400">
                    Spots micro-expense spikes early and tracks your 20% savings benchmark.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Instant Demo CTA */}
          <div className="rounded-2xl bg-white/8 border border-white/10 p-4 space-y-2.5">
            <div className="text-xs font-semibold text-teal-200">
              Want to explore the full dashboard immediately?
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleLoadDemo}
              className="w-full rounded-xl bg-white py-2.5 px-4 text-xs font-extrabold text-slate-900 hover:bg-teal-50 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Loading Demo...' : 'Load 2-Week Filipino Student Demo Data →'}
            </button>
          </div>
        </div>

        {/* Right Interactive Setup Form */}
        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between">
          <div>
            {/* Step header & progress */}
            <div className="flex items-center justify-between mb-4">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-teal-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Homepage
              </Link>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
                Step {step} of 3
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-7">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`h-1.5 rounded-full transition-all ${
                    n <= step ? 'bg-teal-600' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Your Allowance Rhythm
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Tell Allocat when your next allowance arrives so it can compute today’s
                    safe spending cap.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    First Name or Nickname
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Alex"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Allowance Cycle
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {CYCLES.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => handleCycleSelect(c.value)}
                        className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                          cycle === c.value
                            ? 'border-teal-600 bg-teal-50 text-teal-950 ring-1 ring-teal-600/20'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold">{c.label}</div>
                        <div className="text-[11px] opacity-75">{c.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Next Allowance Date
                    </label>
                    <input
                      type="date"
                      value={nextDate}
                      min={todayKey}
                      onChange={(e) => setNextDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Daily Surplus Rollover Mode
                    </label>
                    <select
                      value={rolloverMode}
                      onChange={(e) => setRolloverMode(e.target.value as RolloverMode)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                    >
                      <option value="SPREAD_REMAINING">Spread across remaining days</option>
                      <option value="CARRY_TOMORROW">Carry unspent cash into tomorrow</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Starting Balances
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Allocat separates physical custody (Cash, GCash, Maya) from savings
                    buckets so balances never double-count.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSimpleWalletMode(false)}
                    className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      !simpleWalletMode
                        ? 'border-teal-600 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <Wallet className="h-4 w-4 text-teal-600 mb-1" />
                    <div className="text-xs font-bold">Cash + GCash + Maya</div>
                    <div className="text-[11px] opacity-75">Track each wallet separately</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimpleWalletMode(true)}
                    className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      simpleWalletMode
                        ? 'border-teal-600 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <Sparkles className="h-4 w-4 text-teal-600 mb-1" />
                    <div className="text-xs font-bold">Single Pocket Mode</div>
                    <div className="text-[11px] opacity-75">One combined cash pool</div>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className={simpleWalletMode ? 'sm:col-span-3' : ''}>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {simpleWalletMode ? 'Total Cash Available (₱)' : 'Cash on Hand (₱)'}
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={cashInput}
                      onChange={(e) => setCashInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  {!simpleWalletMode && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          GCash Balance (₱)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={gcashInput}
                          onChange={(e) => setGcashInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          Maya Balance (₱)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={mayaInput}
                          onChange={(e) => setMayaInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
                  <label className="block text-xs font-bold text-indigo-800 mb-1.5">
                    Already Set Aside for Emergency Fund (₱)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={emergencyInput}
                    onChange={(e) => setEmergencyInput(e.target.value)}
                    className="w-full sm:w-56 rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-base font-bold text-indigo-950 tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-slate-600">
                    Locked inside your total liquid cash of{' '}
                    <strong className="tabular-nums text-slate-900">
                      {formatPHP(totalStartingCents)}
                    </strong>{' '}
                    so it won’t show up in daily spendable money.
                  </p>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Pay Yourself First
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Automatically route savings the moment you record an incoming allowance.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                      <ShieldCheck className="h-5 w-5 text-teal-600" />
                      Auto-save on every allowance drop
                    </span>
                    <input
                      type="checkbox"
                      checked={enableSplit}
                      onChange={(e) => setEnableSplit(e.target.checked)}
                      className="h-5 w-5 accent-teal-600"
                    />
                  </label>

                  {enableSplit && (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Amount routed to Emergency Fund per allowance (₱)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={splitInput}
                        onChange={(e) => setSplitInput(e.target.value)}
                        className="w-full sm:w-56 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-lg font-extrabold text-teal-800 tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-teal-50/70 border border-teal-200 p-4 text-xs text-teal-950 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>✓ 4 one-tap campus presets (Fare, Lunch, Printing, Load)</div>
                  <div>✓ 11 campus categories across 3 domains</div>
                  <div>✓ Burn-Rate curve, 20% savings meter & Leakage Radar</div>
                  <div>✓ Isolated Shared Group Pots with PDF/CSV export</div>
                </div>
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Back
              </button>
            ) : (
              <span className="text-xs text-slate-400">
                No account required · Local IndexedDB
              </span>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {busy ? 'Setting up...' : 'Launch Allocat'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
