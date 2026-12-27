import { useState } from 'react';
import { ArrowRight, Check, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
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

export function OnboardingPage() {
  const todayKey = toLocalDateKey();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState('');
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
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDemo = async () => {
    setBusy(true);
    try {
      await seedFullDemoData();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F7F9FB] px-5 py-8 flex flex-col justify-between max-w-[440px] mx-auto">
      <div>
        {/* Brand mark */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-lg font-extrabold text-white shadow-sm">
              ₱
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                PocketPace
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                Offline-first student cashflow
              </p>
            </div>
          </div>
          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
            Step {step}/3
          </span>
        </div>

        {/* Step progress bar */}
        <div className="grid grid-cols-3 gap-1.5 mb-6">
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
              <h2 className="text-2xl font-extrabold text-slate-900 leading-tight">
                Know what’s safe to spend before nightfall.
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Set your allowance rhythm. Everything stays 100% offline on your device.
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
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Allowance Cycle
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CYCLES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => handleCycleSelect(c.value)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      cycle === c.value
                        ? 'border-teal-600 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">{c.label}</div>
                    <div className="text-[11px] opacity-75">{c.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Next Allowance Date
                </label>
                <input
                  type="date"
                  value={nextDate}
                  min={todayKey}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Daily Surplus Mode
                </label>
                <select
                  value={rolloverMode}
                  onChange={(e) => setRolloverMode(e.target.value as RolloverMode)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800"
                >
                  <option value="SPREAD_REMAINING">Spread across days</option>
                  <option value="CARRY_TOMORROW">Carry into tomorrow</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Where is your money right now?
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                PocketPace separates physical wallets from savings/shared buckets so you never
                double-count.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSimpleWalletMode(false)}
                className={`rounded-2xl border p-3 text-left transition ${
                  !simpleWalletMode
                    ? 'border-teal-600 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <Wallet className="h-4 w-4 text-teal-600 mb-1" />
                <div className="text-xs font-bold">Cash + GCash + Maya</div>
                <div className="text-[11px] opacity-75">Track each wallet</div>
              </button>
              <button
                type="button"
                onClick={() => setSimpleWalletMode(true)}
                className={`rounded-2xl border p-3 text-left transition ${
                  simpleWalletMode
                    ? 'border-teal-600 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <Sparkles className="h-4 w-4 text-teal-600 mb-1" />
                <div className="text-xs font-bold">Single Pocket Mode</div>
                <div className="text-[11px] opacity-75">One combined pool</div>
              </button>
            </div>

            <div className="space-y-3 rounded-3xl bg-white p-4 border border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {simpleWalletMode ? 'Total Cash Available (₱)' : 'Cash on Hand (₱)'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={cashInput}
                  onChange={(e) => setCashInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-base font-bold tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="border-t border-slate-100 pt-3">
                <label className="block text-xs font-bold text-indigo-700 mb-1">
                  Already Set Aside for Emergency Fund (₱)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={emergencyInput}
                  onChange={(e) => setEmergencyInput(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-indigo-50/40 px-3 py-2.5 text-base font-bold text-indigo-950 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Locked inside your total liquid cash of{' '}
                  <strong className="tabular-nums">{formatPHP(totalStartingCents)}</strong> so
                  you won’t accidentally spend it.
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Pay Yourself First
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Automatically tuck away savings the moment you log an incoming allowance.
              </p>
            </div>

            <div className="rounded-3xl bg-white p-4 border border-slate-200 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldCheck className="h-5 w-5 text-teal-600" />
                  Auto-save on every allowance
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
                    Amount to auto-route to Emergency Fund (₱)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={splitInput}
                    onChange={(e) => setSplitInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-lg font-extrabold text-teal-800 tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    You can add percentage splits, debt repayment rules, and group pots anytime
                    later.
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-teal-50/80 border border-teal-200 p-3.5 text-xs text-teal-900 space-y-1">
              <div className="font-bold">Ready out of the box:</div>
              <div>• 4 one-tap campus chips (Fare ₱30, Lunch ₱75, Printing ₱20, Data ₱25)</div>
              <div>• 11 campus categories across 3 domains</div>
              <div>• 100% offline local database with JSON/CSV backup</div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom navigation buttons */}
      <div className="mt-8 space-y-2.5">
        <div className="flex gap-2.5">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700"
            >
              Back
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.99]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleFinish}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.99] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {busy ? 'Setting up...' : 'Launch PocketPace'}
            </button>
          )}
        </div>

        {step === 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={handleLoadDemo}
            className="w-full rounded-2xl py-2.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition"
          >
            Or load sample Filipino student demo data in 1 tap →
          </button>
        )}
      </div>
    </div>
  );
}
