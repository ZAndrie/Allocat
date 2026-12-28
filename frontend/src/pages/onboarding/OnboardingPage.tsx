import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Radar,
  ShieldCheck,
  Sliders,
  Sparkles,
  Split,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CURRENCY_OPTIONS,
  DEFAULT_TRACKER_MODULES,
  TRACKER_PRESETS,
  formatMoney,
  getCurrencySymbol,
  getTrackerPreset,
  nextCycleDateKey,
  pesosToCents,
  toLocalDateKey,
  type AllowanceCycle,
  type CurrencyCode,
  type RolloverMode,
  type TrackerModulesConfig,
  type TrackerPresetId,
} from '../../core';
import { completeOnboarding, seedFullDemoData } from '../../db';
import { AllocatLogo, FieldHint, OptionalTag, RequiredMark } from '../../components';

const CYCLES: Array<{ value: AllowanceCycle; label: string; sub: string }> = [
  { value: 'DAILY', label: 'Daily', sub: 'Daily cashflow' },
  { value: 'WEEKLY', label: 'Weekly', sub: 'Every 7 days' },
  { value: 'BIWEEKLY', label: 'Bi-Weekly', sub: 'Every 14 days' },
  { value: 'MONTHLY', label: 'Monthly', sub: 'Once a month' },
  { value: 'IRREGULAR', label: 'Irregular', sub: 'Custom target date' },
];

const MODULE_ITEMS: Array<{
  key: keyof TrackerModulesConfig;
  label: string;
  desc: string;
}> = [
  { key: 'showQuickLog', label: '1-Click Quick-Log Presets', desc: 'Fast recurring spend chips' },
  { key: 'showStreaks', label: 'Streaks & Habits', desc: 'Under-budget & no-spend counters' },
  { key: 'showPocketSweep', label: 'End-of-Day Pocket Sweep', desc: 'Move daily surplus to savings' },
  { key: 'showSharedPots', label: 'Shared Group Pots', desc: 'Walled-off trip, roommate & event funds' },
  { key: 'showDebtLedger', label: 'Debt & Borrowing Ledger', desc: 'Track loans owed & receivables' },
  { key: 'showSpendingRadar', label: 'Spending Leakage Radar', desc: 'Spot weekly spending spikes' },
];

export function OnboardingPage({ defaultName = '' }: { defaultName?: string }) {
  const navigate = useNavigate();
  const todayKey = toLocalDateKey();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(defaultName);
  const [preset, setPreset] = useState<TrackerPresetId>('GENERAL');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('PHP');
  const [cycle, setCycle] = useState<AllowanceCycle>('BIWEEKLY');
  const [nextDate, setNextDate] = useState(nextCycleDateKey(todayKey, 'BIWEEKLY'));
  const [rolloverMode, setRolloverMode] = useState<RolloverMode>('SPREAD_REMAINING');

  const [simpleWalletMode, setSimpleWalletMode] = useState(false);
  const [cashInput, setCashInput] = useState('1500');
  const [ewalletInput, setEwalletInput] = useState('3500');
  const [bankInput, setBankInput] = useState('0');
  const [emergencyInput, setEmergencyInput] = useState('1000');

  const [savingsTargetPct, setSavingsTargetPct] = useState('20');
  const [enableSplit, setEnableSplit] = useState(true);
  const [splitInput, setSplitInput] = useState('300');
  const [modules, setModules] = useState<TrackerModulesConfig>({
    ...DEFAULT_TRACKER_MODULES,
  });
  const [busy, setBusy] = useState(false);

  const sym = getCurrencySymbol(currencyCode);

  const handlePresetSelect = (nextPreset: TrackerPresetId) => {
    setPreset(nextPreset);
    const def = getTrackerPreset(nextPreset);
    setCycle(def.defaultCycle);
    setNextDate(nextCycleDateKey(todayKey, def.defaultCycle));
  };

  const handleCycleSelect = (next: AllowanceCycle) => {
    setCycle(next);
    setNextDate(nextCycleDateKey(todayKey, next));
  };

  const toggleModule = (key: keyof TrackerModulesConfig) => {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalStartingCents =
    Math.max(0, pesosToCents(cashInput)) +
    (simpleWalletMode
      ? 0
      : Math.max(0, pesosToCents(ewalletInput)) + Math.max(0, pesosToCents(bankInput)));

  const handleFinish = async () => {
    setBusy(true);
    try {
      await completeOnboarding({
        displayName: displayName || 'User',
        currencyCode,
        trackerPreset: preset,
        savingsTargetPercent: Math.max(5, Math.min(80, parseInt(savingsTargetPct || '20', 10) || 20)),
        enabledModules: modules,
        allowanceCycle: cycle,
        nextAllowanceDate: nextDate,
        rolloverMode,
        simpleWalletMode,
        startingCashCents: Math.max(0, pesosToCents(cashInput)),
        startingGcashCents: Math.max(0, pesosToCents(ewalletInput)),
        startingMayaCents: Math.max(0, pesosToCents(bankInput)),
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
              <AllocatLogo size="lg" variant="inverted" />
              <div>
                <h1 className="text-xl font-normal tracking-tight">Allocat</h1>
                <p className="text-xs text-teal-200/80">
                  Give your money a clear place
                </p>
              </div>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
                Tailor your finance tracker to fit your life.
              </h2>
              <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                Whether you manage a monthly salary, freelance payouts, household bills, or a
                weekly budget—Allocat adapts its categories, currency, and modules to you.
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
                    Turns remaining cash into a calm daily cap with rollover & pocket sweeps.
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
                    Automatically route savings and debt repayments whenever income lands.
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
                    Keep trip, roommate, event, or project collections separate with PDF proof.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                  <Radar className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Modular & Customizable</div>
                  <p className="text-xs text-slate-400">
                    Choose your currency, categories, savings target, and visible widgets.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 p-4 space-y-2.5">
            <div className="text-xs font-semibold text-teal-200">
              Want to populate this account with sample data first?
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleLoadDemo}
              className="w-full rounded-xl bg-white py-2.5 px-4 text-xs font-extrabold text-slate-900 hover:bg-teal-50 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Loading Sample...' : 'Load 2-Week Sample Finance Data →'}
            </button>
          </div>
        </div>

        {/* Right Interactive Setup Form */}
        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between">
          <div>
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

            <div className="grid grid-cols-3 gap-2 mb-6">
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
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Choose Your Tracker Style & Rhythm
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Pick a starter preset (fully editable later in Settings).
                  </p>
                </div>

                {/* Preset Picker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TRACKER_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handlePresetSelect(p.id)}
                      className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        preset === p.id
                          ? 'border-teal-600 bg-teal-50 text-teal-950 ring-1 ring-teal-600/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.title}</div>
                      <div className="text-[11px] opacity-75">{p.subtitle}</div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-1 mb-1">
                      <label className="block text-xs font-bold text-slate-800">
                        Display Name
                        <OptionalTag />
                      </label>
                      <FieldHint>Shown on dashboard</FieldHint>
                    </div>
                    <input
                      type="text"
                      placeholder="e.g., Alex"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Preferred Currency
                      <RequiredMark />
                    </label>
                    <select
                      value={currencyCode}
                      onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none"
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Income / Budget Cycle
                    <RequiredMark />
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {CYCLES.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => handleCycleSelect(c.value)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                          cycle === c.value
                            ? 'border-teal-600 bg-teal-50 text-teal-950'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <div className="text-xs font-bold">{c.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-1 mb-1">
                      <label className="block text-xs font-bold text-slate-800">
                        Next Income Date
                        <RequiredMark />
                      </label>
                      <FieldHint>Sets daily limit</FieldHint>
                    </div>
                    <input
                      type="date"
                      required
                      value={nextDate}
                      min={todayKey}
                      onChange={(e) => setNextDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Daily Surplus Rollover
                      <RequiredMark />
                    </label>
                    <select
                      value={rolloverMode}
                      onChange={(e) => setRolloverMode(e.target.value as RolloverMode)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                    >
                      <option value="SPREAD_REMAINING">Spread across remaining days</option>
                      <option value="CARRY_TOMORROW">Carry unspent into tomorrow</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Starting Wallets & Balances ({currencyCode})
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Track multiple wallets separately or combine everything into one simple pool.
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
                    <div className="text-xs font-bold">Multi-Wallet Tracking</div>
                    <div className="text-[11px] opacity-75">Cash, E-Wallets & Bank</div>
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
                    <div className="text-xs font-bold">Single Pool Mode</div>
                    <div className="text-[11px] opacity-75">One combined cash balance</div>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className={simpleWalletMode ? 'sm:col-span-3' : ''}>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      {simpleWalletMode ? `Total Available (${sym})` : `Cash on Hand (${sym})`}
                      <RequiredMark />
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={cashInput}
                      onChange={(e) => setCashInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  {!simpleWalletMode && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          Primary E-Wallet ({sym})
                          <OptionalTag />
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={ewalletInput}
                          onChange={(e) => setEwalletInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          Secondary / Bank ({sym})
                          <OptionalTag />
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={bankInput}
                          onChange={(e) => setBankInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
                  <label className="block text-xs font-bold text-indigo-800 mb-1.5">
                    Already Set Aside for Emergency Savings ({sym})
                    <OptionalTag />
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={emergencyInput}
                    onChange={(e) => setEmergencyInput(e.target.value)}
                    className="w-full sm:w-56 rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-base font-bold text-indigo-950 tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-slate-600">
                    Locked inside your liquid total of{' '}
                    <strong className="tabular-nums text-slate-900">
                      {formatMoney(totalStartingCents, currencyCode)}
                    </strong>{' '}
                    so it stays protected from daily spending.
                  </p>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Customize Your Tracker Modules & Auto-Save
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Turn on only the tools you want—you can toggle any module anytime in
                    Settings.
                  </p>
                </div>

                {/* Module toggles */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                    <Sliders className="h-3.5 w-3.5 text-teal-600" />
                    Active Modules
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MODULE_ITEMS.map((m) => (
                      <label
                        key={m.key}
                        className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800">{m.label}</div>
                          <div className="text-[10px] text-slate-500">{m.desc}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={modules[m.key]}
                          onChange={() => toggleModule(m.key)}
                          className="mt-0.5 h-4 w-4 accent-teal-600 shrink-0"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Starter split + Savings target */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enableSplit}
                        onChange={(e) => setEnableSplit(e.target.checked)}
                        className="h-4 w-4 accent-teal-600"
                      />
                      <ShieldCheck className="h-4 w-4 text-teal-600" />
                      Auto-save on every income drop
                    </label>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-semibold text-slate-500">Savings Target:</span>
                      <input
                        type="number"
                        min="5"
                        max="80"
                        value={savingsTargetPct}
                        onChange={(e) => setSavingsTargetPct(e.target.value)}
                        className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-center font-bold tabular-nums"
                      />
                      <span className="font-bold text-slate-600">%</span>
                    </div>
                  </div>

                  {enableSplit && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Amount auto-routed to Emergency Fund per income ({sym})
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={splitInput}
                        onChange={(e) => setSplitInput(e.target.value)}
                        className="w-full sm:w-48 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-extrabold text-teal-800 tabular-nums"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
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
                100% customizable anytime in Settings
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
