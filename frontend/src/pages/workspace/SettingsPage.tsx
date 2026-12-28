import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  Download,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import {
  CATEGORY_DOMAIN_LABELS,
  COLOR_THEMES,
  CURRENCY_OPTIONS,
  centsToInputString,
  getCurrencySymbol,
  pesosToCents,
  type AllowanceCycle,
  type CategoryDomain,
  type ColorThemeId,
  type CurrencyCode,
  type FinancialNature,
  type RolloverMode,
  type TrackerModulesConfig,
} from '../../core';
import {
  changeAccountPassword,
  createCategory,
  createQuickLogPreset,
  deleteCategory,
  deleteCurrentAccount,
  deleteQuickLogPreset,
  exportBackupJson,
  exportTransactionsCsv,
  importBackupJson,
  logoutAccount,
  resetAllLocalData,
  seedFullDemoData,
  syncNow,
  updateAccountDetails,
  updateUserProfile,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import {
  AppIcon,
  ConfirmDialog,
  CustomDatePicker,
  CustomSelect,
  CustomSwitch,
  OptionalTag,
  PICKABLE_ICONS,
  RequiredMark,
} from '../../components';

interface SettingsPageProps {
  state: AllocatState;
}

const MODULE_TOGGLES: Array<{
  key: keyof TrackerModulesConfig;
  label: string;
  desc: string;
}> = [
  { key: 'showQuickLog', label: 'One-Tap Quick Shortcuts', desc: 'Show quick expense buttons on Dashboard' },
  { key: 'showStreaks', label: 'Daily Spending Streaks', desc: 'Track under-budget & no-spend streaks' },
  { key: 'showPocketSweep', label: 'End-of-Day Pocket Sweep', desc: 'Prompt to sweep unused daily cash to savings' },
  { key: 'showSharedPots', label: 'Shared Group Pots', desc: 'Manage shared trips, roommate or event funds' },
  { key: 'showDebtLedger', label: 'Debt & Borrowing Tracker', desc: 'Track money you borrowed or lent' },
  { key: 'showSpendingRadar', label: 'Weekly Spending Radar', desc: 'Highlight weekly category spikes' },
  { key: 'showAnalytics', label: 'Analytics & Charts', desc: 'Show the Analytics trends & health page in navigation' },
  { key: 'showPlan', label: 'Auto-Split Rules & Fixed Bills', desc: 'Show automated savings splits & upcoming bills' },
];

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsPage({ state }: SettingsPageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const profile = state.profile;

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(state.currencyCode);
  const [savingsTarget, setSavingsTarget] = useState(String(state.savingsTargetPercent));
  const [cycle, setCycle] = useState<AllowanceCycle>(profile?.allowance_cycle ?? 'WEEKLY');
  const [nextDate, setNextDate] = useState(profile?.next_allowance_date ?? '');
  const [rolloverMode, setRolloverMode] = useState<RolloverMode>(
    profile?.rollover_mode ?? 'SPREAD_REMAINING'
  );
  const [floorPesos, setFloorPesos] = useState(
    centsToInputString(profile?.essential_daily_floor_cents ?? 10000)
  );
  const [simpleWallet, setSimpleWallet] = useState(profile?.simple_wallet_mode ?? false);

  // New Quick-Log chip
  const [chipLabel, setChipLabel] = useState('');
  const [chipAmount, setChipAmount] = useState('');
  const [chipCatId, setChipCatId] = useState(state.categories[0]?.id ?? '');
  const [chipIcon, setChipIcon] = useState('Coffee');

  // New Custom Category
  const [catName, setCatName] = useState('');
  const [catDomain, setCatDomain] = useState<CategoryDomain>('PERSONAL_DISCRETIONARY');
  const [catNature, setCatNature] = useState<FinancialNature>('DISCRETIONARY');

  // Cloud sync, account identity, password & deletion
  const [syncing, setSyncing] = useState(false);
  const [firstName, setFirstName] = useState(state.authAccount?.first_name ?? '');
  const [middleInitial, setMiddleInitial] = useState(state.authAccount?.middle_initial ?? '');
  const [lastName, setLastName] = useState(state.authAccount?.last_name ?? '');
  const [contactNumber, setContactNumber] = useState(state.authAccount?.contact_number ?? '');
  const [identityBusy, setIdentityBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    null | 'DELETE_ACCOUNT' | 'LOAD_DEMO' | 'RESET_DATA'
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  if (!profile || !state.personalBucket) return null;

  const sym = getCurrencySymbol(currencyCode);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await syncNow();
      if (res.status === 'synced') {
        showToast({
          message: `Synced (${res.pushedCount} sent, ${res.pulledCount} updated)`,
          tone: 'success',
        });
      } else if (res.status === 'offline') {
        showToast({
          message: 'Backend is offline — your changes remain safely saved on this device.',
          tone: 'info',
        });
      } else {
        showToast({
          message: res.message || 'Sign in while online to sync with the cloud.',
          tone: 'info',
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleUpdateIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setIdentityBusy(true);
    try {
      const updated = await updateAccountDetails({
        firstName,
        middleInitial,
        lastName,
        contactNumber,
      });
      setDisplayName(updated.display_name);
      showToast({ message: 'Personal account details updated.', tone: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not update account details.',
        tone: 'error',
      });
    } finally {
      setIdentityBusy(false);
    }
  };

  const handleDeleteAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmAction('DELETE_ACCOUNT');
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction === 'DELETE_ACCOUNT') {
        setDeleteBusy(true);
        try {
          await deleteCurrentAccount({ password: deletePassword });
          showToast({ message: 'Your account has been permanently deleted.', tone: 'info' });
          navigate('/', { replace: true });
        } catch (err) {
          showToast({
            message: err instanceof Error ? err.message : 'Could not delete account.',
            tone: 'error',
          });
        } finally {
          setDeleteBusy(false);
        }
      } else if (confirmAction === 'LOAD_DEMO') {
        await resetAllLocalData();
        await seedFullDemoData(state.authAccount?.id);
        showToast({ message: 'Sample dataset loaded!', tone: 'success' });
        navigate('/dashboard');
      } else if (confirmAction === 'RESET_DATA') {
        await resetAllLocalData();
        navigate('/dashboard');
      }
    } finally {
      setConfirmBusy(false);
      setConfirmAction(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      showToast({ message: 'New passwords do not match.', tone: 'error' });
      return;
    }
    setPwBusy(true);
    try {
      await changeAccountPassword({
        currentPassword,
        password: newPassword,
        passwordConfirmation: confirmNewPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast({ message: 'Password updated successfully.', tone: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not update password.',
        tone: 'error',
      });
    } finally {
      setPwBusy(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile({
      display_name: displayName.trim() || 'User',
      currency_code: currencyCode,
      savings_target_percent: Math.max(
        5,
        Math.min(80, parseInt(savingsTarget || '20', 10) || 20)
      ),
      allowance_cycle: cycle,
      next_allowance_date: nextDate,
      rollover_mode: rolloverMode,
      essential_daily_floor_cents: Math.max(0, pesosToCents(floorPesos)),
      simple_wallet_mode: simpleWallet,
    });
    showToast({ message: 'Tracker preferences saved', tone: 'success' });
  };

  const handleSelectTheme = async (themeId: ColorThemeId) => {
    await updateUserProfile({ color_theme: themeId });
    const label = COLOR_THEMES.find((t) => t.id === themeId)?.name ?? themeId;
    showToast({ message: `Theme switched to ${label}`, tone: 'success' });
  };

  const handleToggleModule = async (key: keyof TrackerModulesConfig) => {
    const next: TrackerModulesConfig = {
      ...state.modules,
      [key]: !state.modules[key],
    };
    await updateUserProfile({ enabled_modules: next });
    showToast({ message: 'Updated active tracker modules', tone: 'info' });
  };

  const handleAddChip = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = pesosToCents(chipAmount);
    if (!chipLabel.trim() || cents <= 0) return;
    await createQuickLogPreset({
      label: chipLabel,
      amountCents: cents,
      categoryId: chipCatId || state.categories[0].id,
      defaultAccountId: state.defaultAccount?.id ?? null,
      defaultBucketId: state.personalBucket!.id,
      icon: chipIcon,
    });
    showToast({ message: `Added preset "${chipLabel}"`, tone: 'success' });
    setChipLabel('');
    setChipAmount('');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await createCategory({
      name: catName,
      domain: catDomain,
      financialNature: catNature,
      icon: 'Tag',
      color: '#0D9488',
    });
    showToast({ message: `Added category "${catName}"`, tone: 'success' });
    setCatName('');
  };

  const handleExportJson = async () => {
    const json = await exportBackupJson();
    triggerDownload(
      json,
      `allocat-backup-${state.todayDateKey}.json`,
      'application/json'
    );
    showToast({ message: 'JSON backup downloaded', tone: 'success' });
  };

  const handleExportCsv = async () => {
    const csv = await exportTransactionsCsv();
    triggerDownload(csv, `allocat-ledger-${state.todayDateKey}.csv`, 'text/csv');
    showToast({ message: 'CSV ledger exported', tone: 'success' });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackupJson(text);
      showToast({ message: 'Backup restored successfully!', tone: 'success' });
    } catch {
      showToast({ message: 'Invalid backup file format.', tone: 'error' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleReset = () => {
    setConfirmAction('RESET_DATA');
  };

  return (
    <div className="space-y-6 pb-6">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="md:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Tracker Customizer & Settings
          </h1>
          <p className="text-sm text-slate-500">
            Customize currency, modules, budget cycle, categories, quick-log presets & backups
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Signed-in Account Card */}
          {state.authAccount && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900 truncate">
                    {state.authAccount.display_name}
                  </span>
                  {state.authAccount.is_demo && (
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold uppercase text-teal-800">
                      Demo Account
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 truncate">{state.authAccount.email}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logoutAccount();
                  showToast({ message: 'Signed out', tone: 'info' });
                  navigate('/login', { replace: true });
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </section>
          )}

          {/* Budget Engine & Currency Preferences */}
          <form
            onSubmit={handleSavePreferences}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3.5"
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Budget Cycle, Currency & Benchmarks
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Display Name
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Currency
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={currencyCode}
                  onChange={(v) => setCurrencyCode(v as CurrencyCode)}
                  options={CURRENCY_OPTIONS.map((c) => ({
                    value: c.code,
                    label: `${c.code} (${c.symbol})`,
                  }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Income / Budget Cycle
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={cycle}
                  onChange={(v) => setCycle(v as AllowanceCycle)}
                  options={[
                    { value: 'DAILY', label: 'Daily' },
                    { value: 'WEEKLY', label: 'Weekly' },
                    { value: 'BIWEEKLY', label: 'Every 2 weeks' },
                    { value: 'MONTHLY', label: 'Monthly' },
                    { value: 'IRREGULAR', label: 'Irregular' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Next Income Date
                  <RequiredMark />
                </label>
                <CustomDatePicker
                  size="sm"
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

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Essential Daily Floor ({sym})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={floorPesos}
                  onChange={(e) => setFloorPesos(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Savings Rate Goal (%)
                </label>
                <input
                  type="number"
                  min="5"
                  max="80"
                  value={savingsTarget}
                  onChange={(e) => setSavingsTarget(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Leftover Daily Budget Rule
              </label>
              <CustomSelect
                size="sm"
                value={rolloverMode}
                onChange={(v) => setRolloverMode(v as RolloverMode)}
                options={[
                  {
                    value: 'SPREAD_REMAINING',
                    label: 'Spread evenly over remaining days',
                  },
                  {
                    value: 'CARRY_TOMORROW',
                    label: "Add to tomorrow's budget",
                  },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-700 pt-1">
              <span>Simple Single-Wallet UI (hide wallet selector)</span>
              <CustomSwitch
                checked={simpleWallet}
                onChange={setSimpleWallet}
                ariaLabel="Simple Single-Wallet UI"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Save Tracker Preferences
            </button>
          </form>

          {/* Per-Account Color Theme Preference */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Palette className="h-3.5 w-3.5 text-emerald-600" />
              Account Color Theme
            </h2>
            <p className="text-xs text-slate-500">
              Applies only to your account and syncs across your devices.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COLOR_THEMES.map((theme) => {
                const active = state.colorTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectTheme(theme.id)}
                    style={
                      active
                        ? {
                            borderColor: theme.accent,
                            boxShadow: `0 0 0 1.5px ${theme.accent}`,
                          }
                        : undefined
                    }
                    className={`overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-emerald-50/30'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="h-7 w-full flex">
                      <span
                        className="flex-[5]"
                        style={{ backgroundColor: theme.isDark ? theme.canvas : theme.primary }}
                      />
                      <span
                        className="flex-[2.5]"
                        style={{ backgroundColor: theme.accent }}
                      />
                      <span
                        className="flex-[2.5] border-l border-black/10"
                        style={{ backgroundColor: theme.isDark ? theme.primary : theme.canvas }}
                      />
                    </div>
                    <div className="px-2.5 py-1.5">
                      <div className="text-[11px] font-bold text-slate-900 truncate">
                        {theme.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Tracker Modules Customizer */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sliders className="h-3.5 w-3.5 text-teal-600" />
              Customize Visible Modules
            </h2>
            <p className="text-xs text-slate-500">
              Show only the finance tools you actually use—changes apply immediately.
            </p>
            <div className="space-y-2">
              {MODULE_TOGGLES.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-800">{item.label}</div>
                    <div className="text-[11px] text-slate-500">{item.desc}</div>
                  </div>
                  <CustomSwitch
                    checked={state.modules[item.key]}
                    onChange={() => handleToggleModule(item.key)}
                    ariaLabel={item.label}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Local Backup & Future Sync Status */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Cloud Sync &amp; Offline Backup
                </h2>
                {state.lastSyncedAt && (
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Last synced{' '}
                    {new Date(state.lastSyncedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {state.hasRemoteSession && state.pendingSyncCount === 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Synced
                  </span>
                ) : state.pendingSyncCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    <RefreshCw className="h-3 w-3" />
                    {state.pendingSyncCount} pending
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    <CloudOff className="h-3 w-3" />
                    Local only
                  </span>
                )}
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSyncNow}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing...' : 'Sync now'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-50 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Restore JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Export Ledger as CSV
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction('LOAD_DEMO')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 py-2.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load 2-Week Sample Finance Data
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset My Budget Data
            </button>
          </section>

          {/* Account Identity, Password & Deletion (hidden for built-in Demo Account) */}
          {!state.authAccount?.is_demo && (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
                <div className="flex items-center gap-1.5">
                  <UserRound className="h-3.5 w-3.5 text-slate-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Personal Account Details
                  </h2>
                </div>

                <form onSubmit={handleUpdateIdentity} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        First name
                        <RequiredMark />
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Juan"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        M.I.
                        <OptionalTag />
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        placeholder="e.g., M"
                        value={middleInitial}
                        onChange={(e) => setMiddleInitial(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Last name
                        <RequiredMark />
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Dela Cruz"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Contact number
                      <RequiredMark />
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="0917 123 4567"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={identityBusy}
                    className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                  >
                    {identityBusy ? 'Saving details...' : 'Save Account Details'}
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
                <div className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Change Account Password
                  </h2>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Current password
                      <RequiredMark />
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Enter current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        New password
                        <RequiredMark />
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        placeholder="Min. 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Confirm new password
                        <RequiredMark />
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        placeholder="Repeat new password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={pwBusy}
                    className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                  >
                    {pwBusy ? 'Updating password...' : 'Update Password'}
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 space-y-3">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-rose-700">
                    Delete Account Permanently
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Removes your login, synced cloud ledger, and local device records permanently.
                </p>
                <form onSubmit={handleDeleteAccount} className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-rose-700 mb-1">
                      Confirm password
                      <RequiredMark />
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password to confirm"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={deleteBusy}
                    className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700 transition cursor-pointer disabled:opacity-50"
                  >
                    {deleteBusy ? 'Deleting account...' : 'Delete My Account'}
                  </button>
                </form>
              </section>
            </>
          )}
        </div>

        {/* Right Column: Quick-Log Chips & Full Category Customizer */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1-Click Quick-Log Presets ({state.quickLogPresets.length})
            </h2>

            <div className="space-y-1.5">
              {state.quickLogPresets.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <AppIcon name={p.icon} className="h-3.5 w-3.5 text-teal-600" />
                    <span>{p.label}</span>
                    <span className="text-teal-700 tabular-nums">
                      {state.fmt(p.amount_cents, { omitDecimalsIfZero: true })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteQuickLogPreset(p.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddChip} className="space-y-2 border-t border-slate-100 pt-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">
                    Preset Label
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Morning Coffee"
                    value={chipLabel}
                    onChange={(e) => setChipLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">
                    Amount ({sym})
                    <RequiredMark />
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    placeholder="0"
                    value={chipAmount}
                    onChange={(e) => setChipAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <CustomSelect
                  size="sm"
                  value={chipCatId}
                  onChange={setChipCatId}
                  options={state.categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                />
                <CustomSelect
                  size="sm"
                  value={chipIcon}
                  onChange={setChipIcon}
                  options={PICKABLE_ICONS.map((ic) => ({
                    value: ic,
                    label: `Icon: ${ic}`,
                  }))}
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white cursor-pointer hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Quick-Log Preset
              </button>
            </form>
          </section>

          {/* Full Expense Category Customizer */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Customize Expense Categories ({state.categories.length})
            </h2>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {state.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon name={cat.icon} className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-800">
                        {cat.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {CATEGORY_DOMAIN_LABELS[cat.domain]} · {cat.financial_nature.toLowerCase()}
                      </div>
                    </div>
                  </div>
                  {state.categories.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCategory(cat.id);
                        showToast({ message: `Removed "${cat.name}"`, tone: 'info' });
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddCategory}
              className="space-y-2.5 border-t border-slate-100 pt-3"
            >
              <div className="text-xs font-bold text-slate-700">
                Add Custom Category
                <RequiredMark />
              </div>
              <input
                type="text"
                required
                placeholder="e.g., Pet Care, Gym, Freelance Tools, Laundry"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <CustomSelect
                  size="sm"
                  value={catDomain}
                  onChange={(v) => setCatDomain(v as CategoryDomain)}
                  options={[
                    { value: 'CAMPUS_ESSENTIALS', label: 'Core Essentials' },
                    { value: 'ACADEMIC_COSTS', label: 'Work, Study & Projects' },
                    { value: 'PERSONAL_DISCRETIONARY', label: 'Lifestyle & Discretionary' },
                  ]}
                />
                <CustomSelect
                  size="sm"
                  value={catNature}
                  onChange={(v) => setCatNature(v as FinancialNature)}
                  options={[
                    { value: 'ESSENTIAL', label: 'Essential' },
                    { value: 'DISCRETIONARY', label: 'Discretionary' },
                    { value: 'ACADEMIC', label: 'Work / Study' },
                    { value: 'OBLIGATION', label: 'Fixed Bill' },
                    { value: 'CONTINGENCY', label: 'Buffer / Misc' },
                  ]}
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl border border-slate-300 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                + Add Custom Category
              </button>
            </form>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        busy={confirmBusy}
        tone={confirmAction === 'LOAD_DEMO' ? 'default' : 'danger'}
        title={
          confirmAction === 'DELETE_ACCOUNT'
            ? 'Delete your account permanently?'
            : confirmAction === 'LOAD_DEMO'
            ? 'Load 2-week sample data?'
            : 'Reset your budget data?'
        }
        description={
          confirmAction === 'DELETE_ACCOUNT'
            ? 'This permanently removes your Allocat account along with all synced budgets, wallets, and transactions. This cannot be undone.'
            : confirmAction === 'LOAD_DEMO'
            ? 'This replaces your current budget entries with sample data so you can explore every screen right away.'
            : 'This clears your budget data for this account and returns you to setup. Your login and other accounts stay untouched.'
        }
        confirmLabel={
          confirmAction === 'DELETE_ACCOUNT'
            ? 'Delete account'
            : confirmAction === 'LOAD_DEMO'
            ? 'Load sample data'
            : 'Reset budget data'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
      />
    </div>
  );
}
