import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Flame,
  HandCoins,
  PiggyBank,
  Radar,
  Split,
  Users,
  Zap,
} from 'lucide-react';
import {
  COLOR_THEMES,
  CURRENCY_OPTIONS,
  DEFAULT_TRACKER_MODULES,
  formatMoney,
  getCurrencySymbol,
  getTrackerPreset,
  isColorThemeDark,
  nextCycleDateKey,
  pesosToCents,
  toLocalDateKey,
  type AllowanceCycle,
  type ColorThemeId,
  type CurrencyCode,
  type RolloverMode,
  type TrackerModulesConfig,
  type TrackerPresetId,
} from '../../core';
import { completeOnboarding } from '../../db';
import {
  AllocatLogo,
  CustomDatePicker,
  CustomSelect,
  CustomSwitch,
  OptionalTag,
  RequiredMark,
} from '../../components';

const CYCLES: Array<{ value: AllowanceCycle; label: string }> = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'BIWEEKLY', label: 'Every 2 weeks' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'IRREGULAR', label: 'Irregular' },
];

const QUICK_SETUPS: Array<{ id: TrackerPresetId; label: string }> = [
  { id: 'GENERAL', label: 'Everyday' },
  { id: 'PROFESSIONAL', label: 'Salaried' },
  { id: 'FREELANCER', label: 'Freelancer' },
  { id: 'STUDENT', label: 'Student' },
  { id: 'MINIMAL', label: 'Minimal' },
];

const FEATURE_CATALOG: Array<{
  key: keyof TrackerModulesConfig;
  title: string;
  hint: string;
  icon: typeof Zap;
}> = [
  { key: 'showQuickLog', title: 'Quick shortcuts', hint: '1-tap usual expenses', icon: Zap },
  { key: 'showStreaks', title: 'Daily streaks', hint: 'Under-budget day counter', icon: Flame },
  { key: 'showPocketSweep', title: 'Pocket sweep', hint: 'Save daily leftover cash', icon: PiggyBank },
  { key: 'showSharedPots', title: 'Shared pots', hint: 'Group funds & receipts', icon: Users },
  { key: 'showDebtLedger', title: 'Debt tracker', hint: 'Money borrowed or lent', icon: HandCoins },
  { key: 'showSpendingRadar', title: 'Spending radar', hint: 'Weekly spike heads-up', icon: Radar },
  { key: 'showAnalytics', title: 'Analytics', hint: 'Charts & savings pace', icon: BarChart3 },
  { key: 'showPlan', title: 'Bills & splits', hint: 'Fixed bills & auto-save', icon: Split },
];

const PRESET_MODULES: Record<TrackerPresetId, TrackerModulesConfig> = {
  GENERAL: { ...DEFAULT_TRACKER_MODULES },
  PROFESSIONAL: {
    ...DEFAULT_TRACKER_MODULES,
    showStreaks: false,
  },
  FREELANCER: {
    ...DEFAULT_TRACKER_MODULES,
    showStreaks: false,
  },
  STUDENT: { ...DEFAULT_TRACKER_MODULES },
  MINIMAL: {
    showQuickLog: true,
    showStreaks: false,
    showPocketSweep: false,
    showSharedPots: false,
    showDebtLedger: false,
    showSpendingRadar: false,
    showAnalytics: false,
    showPlan: false,
  },
};

const STEP_LABELS = [
  { num: 1 as const, label: 'Features' },
  { num: 2 as const, label: 'Color theme' },
  { num: 3 as const, label: 'Budget setup' },
];

export function OnboardingPage({ defaultName = '' }: { defaultName?: string }) {
  const navigate = useNavigate();
  const todayKey = toLocalDateKey();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [preset, setPreset] = useState<TrackerPresetId>('GENERAL');
  const [modules, setModules] = useState<TrackerModulesConfig>({
    ...DEFAULT_TRACKER_MODULES,
  });
  const [colorTheme, setColorTheme] = useState<ColorThemeId>('charcoal-emerald');

  const [displayName, setDisplayName] = useState(defaultName);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('PHP');
  const [cycle, setCycle] = useState<AllowanceCycle>('BIWEEKLY');
  const [nextDate, setNextDate] = useState(nextCycleDateKey(todayKey, 'BIWEEKLY'));
  const [rolloverMode, setRolloverMode] = useState<RolloverMode>('SPREAD_REMAINING');

  const [simpleWalletMode, setSimpleWalletMode] = useState(false);
  const [cashInput, setCashInput] = useState('');
  const [ewalletInput, setEwalletInput] = useState('');
  const [bankInput, setBankInput] = useState('');
  const [emergencyInput, setEmergencyInput] = useState('');

  const [savingsTargetPct, setSavingsTargetPct] = useState('20');
  const [enableSplit, setEnableSplit] = useState(false);
  const [splitInput, setSplitInput] = useState('');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [busy, setBusy] = useState(false);

  const sym = getCurrencySymbol(currencyCode);
  const activeFeatureCount = Object.values(modules).filter(Boolean).length;
  const activeThemeObj = COLOR_THEMES.find((t) => t.id === colorTheme) ?? COLOR_THEMES[0];
  const isDarkTheme = isColorThemeDark(colorTheme);
  const lightThemes = COLOR_THEMES.filter((t) => !t.isDark);
  const darkThemes = COLOR_THEMES.filter((t) => Boolean(t.isDark));

  const handlePresetSelect = (nextPreset: TrackerPresetId) => {
    setPreset(nextPreset);
    const def = getTrackerPreset(nextPreset);
    setCycle(def.defaultCycle);
    setNextDate(nextCycleDateKey(todayKey, def.defaultCycle));
    setModules({ ...PRESET_MODULES[nextPreset] });
  };

  const handleCycleSelect = (next: AllowanceCycle) => {
    setCycle(next);
    setNextDate(nextCycleDateKey(todayKey, next));
  };

  const toggleModule = (key: keyof TrackerModulesConfig) => {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyDefaultIfNoneSelected = () => {
    if (activeFeatureCount === 0) {
      handlePresetSelect('GENERAL');
    }
  };

  const goToStep = (target: 1 | 2 | 3) => {
    if (step === 1 && target > 1) {
      applyDefaultIfNoneSelected();
    }
    setStep(target);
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
        colorTheme,
        savingsTargetPercent: Math.max(
          5,
          Math.min(80, parseInt(savingsTargetPct || '20', 10) || 20)
        ),
        enabledModules: modules,
        allowanceCycle: cycle,
        nextAllowanceDate: nextDate,
        rolloverMode,
        simpleWalletMode,
        startingCashCents: Math.max(0, pesosToCents(cashInput)),
        startingGcashCents: Math.max(0, pesosToCents(ewalletInput)),
        startingMayaCents: Math.max(0, pesosToCents(bankInput)),
        initialEmergencyFundCents: Math.max(0, pesosToCents(emergencyInput)),
        enableStarterSplitRule: enableSplit && modules.showPlan,
        starterSplitAmountCents: Math.max(0, pesosToCents(splitInput)),
      });
      navigate('/dashboard');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-theme={colorTheme}
      data-theme-mode={isDarkTheme ? 'dark' : 'light'}
      className="allocat-workspace min-h-dvh grid grid-cols-1 lg:grid-cols-12"
    >
      {/* Left Theme-Aware Editorial Brand & Live Summary Panel */}
      <aside
        style={{
          backgroundColor: 'var(--ws-primary)',
          color: 'var(--ws-primary-fg)',
        }}
        className="lg:col-span-4 relative overflow-hidden px-8 xl:px-11 py-7 lg:py-8 flex flex-col justify-between gap-6 transition-colors duration-300"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-6 -left-3 overflow-hidden"
        >
          <span className="text-[clamp(5.5rem,12vw,9.5rem)] font-normal tracking-[-0.04em] leading-none text-white/[0.045] whitespace-nowrap">
            Allocat
          </span>
        </div>

        <div className="relative z-10 space-y-6">
          <Link to="/" className="inline-flex items-center gap-3 w-fit">
            <AllocatLogo size="md" variant="inverted" />
            <span className="text-xl font-normal tracking-tight text-white">Allocat</span>
          </Link>

          <div className="space-y-3">
            <div
              aria-hidden="true"
              style={{ backgroundColor: 'var(--ws-accent)' }}
              className="h-px w-12 opacity-90"
            />
            <h1 className="text-3xl xl:text-[2.25rem] font-normal tracking-[-0.025em] leading-[1.12] text-white">
              Make Allocat fit <em className="italic" style={{ color: 'var(--ws-accent)' }}>your</em> routine.
            </h1>
            <p className="text-sm text-white/70 leading-relaxed max-w-xs">
              Pick what you need and choose a theme. Saved per account.
            </p>
          </div>

          {/* Quiet Step Cadence */}
          <ol className="space-y-1.5 pt-3 border-t border-white/12">
            {STEP_LABELS.map((item) => {
              const isCurrent = step === item.num;
              const isDone = step > item.num;
              return (
                <li key={item.num}>
                  <button
                    type="button"
                    onClick={() => goToStep(item.num)}
                    className={`w-full flex items-center justify-between py-1 text-left text-sm transition cursor-pointer ${
                      isCurrent ? 'text-white' : isDone ? 'text-white/80' : 'text-white/45'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <span
                        style={isCurrent ? { color: 'var(--ws-accent)' } : undefined}
                        className="text-xs tabular-nums"
                      >
                        0{item.num}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {isDone && (
                      <Check className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Compact Live Summary */}
          <dl className="space-y-1.5 border-t border-white/12 pt-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-white/55">Features</dt>
              <dd className="text-white tabular-nums">
                {activeFeatureCount} of {FEATURE_CATALOG.length}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-white/55">Theme</dt>
              <dd className="text-white">{activeThemeObj.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-white/55">Budget</dt>
              <dd className="text-white">
                {currencyCode} · {CYCLES.find((c) => c.value === cycle)?.label}
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative z-10 pt-3 border-t border-white/12 flex items-center justify-between gap-3 text-xs">
          <span className="text-white/45">© {new Date().getFullYear()} Allocat</span>
        </div>
      </aside>

      {/* Right Interactive Preference Canvas */}
      <main
        style={{
          backgroundColor: 'var(--ws-surface)',
          color: 'var(--ws-text)',
        }}
        className="lg:col-span-8 flex flex-col min-h-dvh transition-colors duration-300"
      >
        <div
          className="flex items-center justify-between px-6 sm:px-10 lg:px-12 py-4 border-b"
          style={{ borderColor: 'var(--ws-border)' }}
        >
          <Link
            to="/"
            style={{ color: 'var(--ws-text-muted)' }}
            className="inline-flex items-center gap-1.5 text-sm hover:opacity-100 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to homepage
          </Link>
          <span className="text-xs tabular-nums" style={{ color: 'var(--ws-text-muted)' }}>
            Step {step} of 3
          </span>
        </div>

        <div
          className={`flex-1 flex flex-col justify-between px-6 sm:px-8 lg:px-10 py-5 w-full mx-auto ${
            step === 2 ? 'max-w-5xl' : 'max-w-3xl'
          }`}
        >
          {/* STEP 1: COMPACT, 3-SECOND SCANNABLE FEATURE PICKER */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-3xl font-normal tracking-[-0.02em] leading-tight">
                  What would you like to use?
                </h2>
                <p className="mt-1 text-sm" style={{ color: 'var(--ws-text-muted)' }}>
                  Tap a starter preset or toggle individual features on and off.
                </p>
              </div>

              {/* 1-Click Starter Presets */}
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_SETUPS.map((p) => {
                  const active = preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handlePresetSelect(p.id)}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--ws-primary)',
                              color: 'var(--ws-primary-fg)',
                              borderColor: 'var(--ws-primary)',
                            }
                          : {
                              backgroundColor: 'transparent',
                              color: 'var(--ws-text)',
                              borderColor: 'var(--ws-border)',
                            }
                      }
                      className="rounded-full border px-3.5 py-1.5 text-xs transition cursor-pointer"
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {/* Scannable 2-Column Feature Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FEATURE_CATALOG.map(({ key, title, hint, icon: Icon }) => {
                  const enabled = modules[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleModule(key)}
                      aria-pressed={enabled}
                      style={{
                        borderColor: enabled ? 'var(--ws-primary)' : 'var(--ws-border)',
                        backgroundColor: enabled ? 'var(--ws-surface)' : 'var(--ws-surface-muted)',
                      }}
                      className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition cursor-pointer hover:opacity-95"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          style={{
                            backgroundColor: enabled
                              ? 'var(--ws-accent-soft)'
                              : 'transparent',
                            color: enabled ? 'var(--ws-accent)' : 'var(--ws-text-muted)',
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div
                            className="text-sm font-semibold leading-tight"
                            style={{ color: enabled ? 'var(--ws-text)' : 'var(--ws-text-muted)' }}
                          >
                            {title}
                          </div>
                          <div
                            className="text-xs truncate mt-0.5"
                            style={{ color: 'var(--ws-text-muted)' }}
                          >
                            {hint}
                          </div>
                        </div>
                      </div>

                      <span
                        style={
                          enabled
                            ? {
                                backgroundColor: 'var(--ws-accent)',
                                borderColor: 'var(--ws-accent)',
                                color: isDarkTheme ? '#09090B' : '#FFFFFF',
                              }
                            : {
                                borderColor: 'var(--ws-border)',
                                backgroundColor: 'transparent',
                              }
                        }
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition"
                      >
                        {enabled && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: PER-ACCOUNT COLOR THEME (ALL 14 VISIBLE IN ONE GLANCE) */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-3xl font-normal tracking-[-0.02em] leading-tight">
                    Pick your color theme
                  </h2>
                  <p className="mt-1 text-sm" style={{ color: 'var(--ws-text-muted)' }}>
                    Click any palette to preview it live across your workspace.
                  </p>
                </div>

                {/* Active Theme Live Badge */}
                <div
                  className="inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs"
                  style={{
                    borderColor: 'var(--ws-border)',
                    backgroundColor: 'var(--ws-surface-muted)',
                  }}
                >
                  <span className="inline-flex items-center -space-x-1">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/80"
                      style={{ backgroundColor: activeThemeObj.primary }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/80"
                      style={{ backgroundColor: activeThemeObj.accent }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: activeThemeObj.canvas }}
                    />
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--ws-text)' }}>
                    {activeThemeObj.name}
                  </span>
                  <span style={{ color: 'var(--ws-text-muted)' }}>
                    · {activeThemeObj.isDark ? 'Dark' : 'Light'}
                  </span>
                </div>
              </div>

              {/* Light Themes — 5x2 grid (all 10 visible immediately) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ws-text-muted)' }}
                  >
                    Light palettes ({lightThemes.length})
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {lightThemes.map((theme) => {
                    const active = colorTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setColorTheme(theme.id)}
                        title={theme.description}
                        style={{
                          borderColor: active ? theme.accent : 'var(--ws-border)',
                          backgroundColor: active
                            ? 'var(--ws-accent-soft)'
                            : 'var(--ws-surface)',
                          boxShadow: active ? `0 0 0 2px ${theme.accent}` : undefined,
                        }}
                        className="group relative overflow-hidden rounded-xl border text-left transition cursor-pointer hover:-translate-y-0.5 hover:shadow-sm"
                      >
                        <div className="relative h-11 w-full flex">
                          <div
                            className="flex-[5]"
                            style={{ backgroundColor: theme.primary }}
                          />
                          <div
                            className="flex-[2.5]"
                            style={{ backgroundColor: theme.accent }}
                          />
                          <div
                            className="flex-[2.5] border-l border-black/10"
                            style={{ backgroundColor: theme.canvas }}
                          />
                          {active && (
                            <span
                              style={{
                                backgroundColor: theme.accent,
                                color: '#FFFFFF',
                              }}
                              className="absolute top-1.5 right-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full shadow-xs ring-2 ring-white"
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="px-2.5 py-2">
                          <div
                            className="text-xs font-semibold leading-tight truncate"
                            style={{ color: 'var(--ws-text)' }}
                          >
                            {theme.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dark Themes — 4x1 row (all 4 visible immediately) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ws-text-muted)' }}
                  >
                    Dark palettes ({darkThemes.length})
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {darkThemes.map((theme) => {
                    const active = colorTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setColorTheme(theme.id)}
                        title={theme.description}
                        style={{
                          borderColor: active ? theme.accent : 'var(--ws-border)',
                          backgroundColor: active
                            ? 'var(--ws-accent-soft)'
                            : 'var(--ws-surface)',
                          boxShadow: active ? `0 0 0 2px ${theme.accent}` : undefined,
                        }}
                        className="group relative overflow-hidden rounded-xl border text-left transition cursor-pointer hover:-translate-y-0.5 hover:shadow-sm"
                      >
                        <div className="relative h-11 w-full flex">
                          <div
                            className="flex-[4.5]"
                            style={{ backgroundColor: theme.canvas }}
                          />
                          <div
                            className="flex-[3] border-l border-white/10"
                            style={{ backgroundColor: theme.primary }}
                          />
                          <div
                            className="flex-[2.5]"
                            style={{ backgroundColor: theme.accent }}
                          />
                          {active && (
                            <span
                              style={{
                                backgroundColor: theme.accent,
                                color: '#09090B',
                              }}
                              className="absolute top-1.5 right-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full shadow-xs ring-2 ring-black/60"
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                          <div
                            className="text-xs font-semibold leading-tight truncate"
                            style={{ color: 'var(--ws-text)' }}
                          >
                            {theme.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: SIMPLE BUDGET SETUP */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-3xl font-normal tracking-[-0.02em] leading-tight">
                  Set up your budget
                </h2>
                <p className="mt-1 text-sm" style={{ color: 'var(--ws-text-muted)' }}>
                  Enter what you have now and when your next money arrives.
                </p>
              </div>

              {/* Row 1: Currency & Next Payday */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm mb-1.5" style={{ color: 'var(--ws-text)' }}>
                    Currency
                    <RequiredMark />
                  </label>
                  <CustomSelect
                    value={currencyCode}
                    onChange={(v) => setCurrencyCode(v as CurrencyCode)}
                    options={CURRENCY_OPTIONS.map((c) => ({
                      value: c.code,
                      label: c.label,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-sm mb-1.5" style={{ color: 'var(--ws-text)' }}>
                    Next payday or allowance
                    <RequiredMark />
                  </label>
                  <CustomDatePicker
                    value={nextDate}
                    onChange={setNextDate}
                    quickPresets={[
                      { label: 'In 7 days', daysFromToday: 7 },
                      { label: 'In 14 days', daysFromToday: 14 },
                      { label: 'In 30 days', daysFromToday: 30 },
                    ]}
                  />
                </div>
              </div>

              {/* Row 2: How often do you get money? */}
              <div>
                <label className="block text-sm mb-1.5" style={{ color: 'var(--ws-text)' }}>
                  How often do you get money?
                  <RequiredMark />
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {CYCLES.map((c) => {
                    const active = cycle === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => handleCycleSelect(c.value)}
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--ws-primary)',
                                color: 'var(--ws-primary-fg)',
                                borderColor: 'var(--ws-primary)',
                              }
                            : {
                                borderColor: 'var(--ws-border)',
                                color: 'var(--ws-text)',
                                backgroundColor: 'var(--ws-surface)',
                              }
                        }
                        className="rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer"
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Starting Money */}
              <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--ws-border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">How much do you have right now?</span>
                  <span
                    className="text-xs font-semibold tabular-nums rounded-full px-2.5 py-0.5"
                    style={{
                      backgroundColor: 'var(--ws-accent-soft)',
                      color: 'var(--ws-accent)',
                    }}
                  >
                    Total: {formatMoney(totalStartingCents, currencyCode)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className={simpleWalletMode ? 'sm:col-span-3' : ''}>
                    <label className="block text-xs mb-1" style={{ color: 'var(--ws-text)' }}>
                      {simpleWalletMode ? `Total money (${sym})` : `Cash on hand (${sym})`}
                      <OptionalTag />
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={cashInput}
                      onChange={(e) => setCashInput(e.target.value)}
                      style={{
                        backgroundColor: 'var(--ws-surface)',
                        borderColor: 'var(--ws-border)',
                        color: 'var(--ws-text)',
                      }}
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular-nums focus:outline-none"
                    />
                  </div>
                  {!simpleWalletMode && (
                    <>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                          E-Wallet ({sym})
                          <OptionalTag />
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={ewalletInput}
                          onChange={(e) => setEwalletInput(e.target.value)}
                          style={{
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }}
                          className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular-nums focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                          Bank ({sym})
                          <OptionalTag />
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={bankInput}
                          onChange={(e) => setBankInput(e.target.value)}
                          style={{
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }}
                          className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular-nums focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Optional Fine-Tuning (Collapsed by default so setup stays effortless) */}
              <div
                className="rounded-xl border transition"
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowMoreOptions((prev) => !prev)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-semibold cursor-pointer"
                  style={{ color: 'var(--ws-text)' }}
                >
                  <span>More options (savings goal, wallet mode, display name)</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-150 ${
                      showMoreOptions ? 'rotate-180' : ''
                    }`}
                    style={{ color: 'var(--ws-text-muted)' }}
                  />
                </button>

                {showMoreOptions && (
                  <div
                    className="px-4 pb-4 pt-2 space-y-3.5 border-t"
                    style={{ borderColor: 'var(--ws-border)' }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                          Display name
                          <OptionalTag />
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Alex"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          style={{
                            backgroundColor: 'var(--ws-surface)',
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }}
                          className="w-full rounded-xl border px-3 py-2 text-xs font-medium focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                          If I have leftover daily budget
                        </label>
                        <CustomSelect
                          size="sm"
                          value={rolloverMode}
                          onChange={(v) => setRolloverMode(v as RolloverMode)}
                          options={[
                            { value: 'SPREAD_REMAINING', label: 'Spread evenly over remaining days' },
                            { value: 'CARRY_TOMORROW', label: "Add to tomorrow's budget" },
                          ]}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                          Set aside for emergencies ({sym})
                          <OptionalTag />
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={emergencyInput}
                          onChange={(e) => setEmergencyInput(e.target.value)}
                          style={{
                            backgroundColor: 'var(--ws-surface)',
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }}
                          className="w-full rounded-xl border px-3 py-2 text-xs font-bold tabular-nums focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2" style={{ borderColor: 'var(--ws-border)', backgroundColor: 'var(--ws-surface)' }}>
                        <div>
                          <div className="text-xs font-semibold">Single balance mode</div>
                          <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                            Track one total instead of separate wallets
                          </div>
                        </div>
                        <CustomSwitch
                          checked={simpleWalletMode}
                          onChange={setSimpleWalletMode}
                          ariaLabel="Single balance mode"
                        />
                      </div>
                    </div>

                    {modules.showPlan && (
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
                        style={{ borderColor: 'var(--ws-border)', backgroundColor: 'var(--ws-surface)' }}
                      >
                        <div className="flex items-center gap-2.5">
                          <CustomSwitch
                            checked={enableSplit}
                            onChange={setEnableSplit}
                            ariaLabel="Auto-save on payday"
                          />
                          <div>
                            <div className="text-xs font-semibold">Auto-save on payday</div>
                            <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                              Automatically set aside savings when income arrives
                            </div>
                          </div>
                        </div>
                        {enableSplit && (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              value={splitInput}
                              onChange={(e) => setSplitInput(e.target.value)}
                              style={{
                                backgroundColor: 'var(--ws-surface-muted)',
                                borderColor: 'var(--ws-border)',
                                color: 'var(--ws-text)',
                              }}
                              className="w-24 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums"
                            />
                            <span className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                              Goal
                            </span>
                            <input
                              type="number"
                              min="5"
                              max="80"
                              value={savingsTargetPct}
                              onChange={(e) => setSavingsTargetPct(e.target.value)}
                              style={{
                                backgroundColor: 'var(--ws-surface-muted)',
                                borderColor: 'var(--ws-border)',
                                color: 'var(--ws-text)',
                              }}
                              className="w-12 rounded-lg border px-1.5 py-1 text-center text-xs font-bold tabular-nums"
                            />
                            <span className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                              %
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div
            className="mt-6 pt-4 border-t flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--ws-border)' }}
          >
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
                className="rounded-full border px-5 py-2.5 text-sm transition hover:opacity-80 cursor-pointer"
              >
                Back
              </button>
            ) : (
              <span className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                {activeFeatureCount === 0
                  ? 'None selected — Continue applies Everyday defaults'
                  : 'Changeable anytime in Settings'}
              </span>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => goToStep(step === 1 ? 2 : 3)}
                style={{
                  backgroundColor: 'var(--ws-primary)',
                  color: 'var(--ws-primary-fg)',
                }}
                className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm transition hover:opacity-90 cursor-pointer"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleFinish}
                style={{
                  backgroundColor: 'var(--ws-primary)',
                  color: 'var(--ws-primary-fg)',
                }}
                className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm transition hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {busy ? 'Setting up...' : 'Open my workspace'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
