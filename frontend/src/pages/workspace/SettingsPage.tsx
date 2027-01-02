import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Download,
  FileSpreadsheet,
  KeyRound,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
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
  isColorThemeDark,
  pesosToCents,
  type AllowanceCycle,
  type CategoryDomain,
  type ColorThemeId,
  type CurrencyCode,
  type FinancialNature,
  type RolloverMode,
  type TrackerModulesConfig,
} from '../../core';
import { apiSendVerificationEmail } from '../../api';
import {
  changeAccountPassword,
  createCategory,
  createQuickLogPreset,
  deleteCategory,
  deleteCurrentAccount,
  deleteQuickLogPreset,
  exportBackupJson,
  exportTransactionsCsv,
  getAuthToken,
  importBackupJson,
  resetAllLocalData,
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
  GoogleSyncPanel,
  OptionalTag,
  PICKABLE_ICONS,
  PasswordStrengthMeter,
  RequiredMark,
  SecurityCenterPanel,
  evaluatePasswordStrength,
} from '../../components';

interface SettingsPageProps {
  state: AllocatState;
}

type SettingsTab = 'GENERAL' | 'FEATURES' | 'ACCOUNT' | 'BACKUP';

const MODULE_TOGGLES: Array<{
  key: keyof TrackerModulesConfig;
  label: string;
  desc: string;
}> = [
  { key: 'showQuickLog', label: 'Quick shortcuts', desc: '1-tap usual expense chips on Overview' },
  { key: 'showStreaks', label: 'Daily streaks', desc: 'Track on-budget days and habits' },
  { key: 'showPocketSweep', label: 'Pocket sweep', desc: 'Move leftover daily budget to savings' },
  { key: 'showSharedPots', label: 'Shared pots', desc: 'Separate group funds & receipts' },
  { key: 'showDebtLedger', label: 'Debt tracker', desc: 'Track money borrowed or lent' },
  { key: 'showSpendingRadar', label: 'Spending radar', desc: 'Flag weekly category spikes' },
  { key: 'showAnalytics', label: 'Analytics', desc: 'Show charts and savings trends' },
  { key: 'showPlan', label: 'Bills & auto-splits', desc: 'Reserve upcoming bills & auto-save' },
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

  const [tab, setTab] = useState<SettingsTab>('GENERAL');
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(state.currencyCode);
  const [savingsTarget, setSavingsTarget] = useState(String(state.savingsTargetPercent));
  const [cycle, setCycle] = useState<AllowanceCycle>(profile?.allowance_cycle ?? 'IRREGULAR');
  const [nextDate, setNextDate] = useState(profile?.next_allowance_date ?? '');
  const [rolloverMode, setRolloverMode] = useState<RolloverMode>(
    profile?.rollover_mode ?? 'SPREAD_REMAINING'
  );
  const [floorPesos, setFloorPesos] = useState(
    centsToInputString(profile?.essential_daily_floor_cents ?? 10000)
  );
  const [simpleWallet, setSimpleWallet] = useState(profile?.simple_wallet_mode ?? false);

  const [chipLabel, setChipLabel] = useState('');
  const [chipAmount, setChipAmount] = useState('');
  const [chipCatId, setChipCatId] = useState(state.categories[0]?.id ?? '');
  const [chipIcon, setChipIcon] = useState('Coffee');

  const [catName, setCatName] = useState('');
  const [catDomain, setCatDomain] = useState<CategoryDomain>('PERSONAL_DISCRETIONARY');
  const [catNature, setCatNature] = useState<FinancialNature>('DISCRETIONARY');

  const [syncing, setSyncing] = useState(false);
  const [firstName, setFirstName] = useState(state.authAccount?.first_name ?? '');
  const [middleInitial, setMiddleInitial] = useState(state.authAccount?.middle_initial ?? '');
  const [lastName, setLastName] = useState(state.authAccount?.last_name ?? '');
  const [contactNumber, setContactNumber] = useState(state.authAccount?.contact_number ?? '');
  const [identityBusy, setIdentityBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const handleResendVerification = async () => {
    const token = await getAuthToken();
    if (!token) return;
    setVerifyBusy(true);
    try {
      const res = await apiSendVerificationEmail(token);
      showToast({ message: res.message, tone: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not send verification email.',
        tone: 'error',
      });
    } finally {
      setVerifyBusy(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<null | 'DELETE_ACCOUNT' | 'RESET_DATA'>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  if (!profile || !state.personalBucket) return null;

  const isDarkTheme = isColorThemeDark(state.colorTheme);
  const sym = getCurrencySymbol(currencyCode);

  const cardStyle = {
    backgroundColor: 'var(--ws-surface)',
    borderColor: 'var(--ws-border)',
  };

  const inputStyle = {
    backgroundColor: 'var(--ws-surface)',
    borderColor: 'var(--ws-border)',
    color: 'var(--ws-text)',
  };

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
          message: 'Offline — your changes remain safely saved on this device.',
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
      showToast({ message: 'Personal details updated.', tone: 'success' });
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
    if (!evaluatePasswordStrength(newPassword).isValid) {
      showToast({
        message: 'New password must be at least 8 characters and include both letters and numbers.',
        tone: 'error',
      });
      return;
    }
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
      showToast({ message: 'Password updated.', tone: 'success' });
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
      savings_target_percent: Math.max(5, Math.min(80, parseInt(savingsTarget || '20', 10) || 20)),
      allowance_cycle: cycle,
      next_allowance_date: nextDate.trim() || null,
      rollover_mode: rolloverMode,
      essential_daily_floor_cents: Math.max(0, pesosToCents(floorPesos)),
      simple_wallet_mode: simpleWallet,
    });
    showToast({ message: 'Budget preferences saved', tone: 'success' });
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
    showToast({ message: 'Updated active features', tone: 'info' });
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
    showToast({ message: `Added shortcut "${chipLabel}"`, tone: 'success' });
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
      color: '#10B981',
    });
    showToast({ message: `Added category "${catName}"`, tone: 'success' });
    setCatName('');
  };

  const handleExportJson = async () => {
    const json = await exportBackupJson();
    triggerDownload(json, `allocat-backup-${state.todayDateKey}.json`, 'application/json');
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
      showToast({ message: 'Backup restored!', tone: 'success' });
    } catch {
      showToast({ message: 'Invalid backup file format.', tone: 'error' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + 4 Clean Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            Settings
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Personalize your budget, color theme, active features, and account security
          </p>
        </div>

        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
          }}
          className="flex flex-nowrap overflow-x-auto no-scrollbar max-w-full w-full sm:w-auto sm:inline-flex rounded-full border p-1 gap-0.5"
        >
          {(
            [
              { id: 'GENERAL', label: 'Budget & Theme' },
              { id: 'FEATURES', label: 'Features & Shortcuts' },
              { id: 'ACCOUNT', label: 'Account' },
              { id: 'BACKUP', label: 'Sync & Backup' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={
                tab === t.id
                  ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                  : { color: 'var(--ws-text-muted)' }
              }
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === t.id ? 'shadow-2xs' : ''
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: BUDGET & COLOR THEME */}
      {tab === 'GENERAL' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <form
            onSubmit={handleSavePreferences}
            style={cardStyle}
            className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                Budget Preferences
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text)' }}>
                    Display Name
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text)' }}>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text)' }}>
                    Pay Frequency
                  </label>
                  <CustomSelect
                    size="sm"
                    value={cycle}
                    onChange={(v) => setCycle(v as AllowanceCycle)}
                    options={[
                      { value: 'IRREGULAR', label: 'Flexible (no fixed schedule)' },
                      { value: 'DAILY', label: 'Daily' },
                      { value: 'WEEKLY', label: 'Weekly' },
                      { value: 'BIWEEKLY', label: 'Every 2 weeks' },
                      { value: 'MONTHLY', label: 'Monthly' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text)' }}>
                    Next Payday
                    <OptionalTag />
                  </label>
                  <CustomDatePicker
                    size="sm"
                    value={nextDate}
                    onChange={setNextDate}
                    clearable
                    placeholder="Not set (flexible)"
                    quickPresets={[
                      { label: 'In 7 days', daysFromToday: 7 },
                      { label: 'In 14 days', daysFromToday: 14 },
                      { label: 'In 30 days', daysFromToday: 30 },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                    Daily Safety Floor ({sym})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={floorPesos}
                    onChange={(e) => setFloorPesos(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                    Savings Rate Goal (%)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="80"
                    value={savingsTarget}
                    onChange={(e) => setSavingsTarget(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                  Leftover Daily Budget Rule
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

              <div
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                }}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              >
                <span style={{ color: 'var(--ws-text)' }}>Simple single-wallet mode</span>
                <CustomSwitch
                  checked={simpleWallet}
                  onChange={setSimpleWallet}
                  ariaLabel="Simple single-wallet mode"
                />
              </div>
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full rounded-full py-2.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
            >
              Save Preferences
            </button>
          </form>

          {/* All 14 Color Themes Swatch Grid */}
          <section
            style={cardStyle}
            className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2
                    className="inline-flex items-center gap-2 text-sm font-semibold"
                    style={{ color: 'var(--ws-text)' }}
                  >
                    <Palette className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                    Account Color Theme ({COLOR_THEMES.length})
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                    Saved per account — click any palette to switch immediately.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {COLOR_THEMES.map((theme) => {
                  const active = state.colorTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => handleSelectTheme(theme.id)}
                      style={{
                        borderColor: active ? theme.accent : 'var(--ws-border)',
                        backgroundColor: active ? 'var(--ws-accent-soft)' : 'var(--ws-surface)',
                        boxShadow: active ? `0 0 0 2px ${theme.accent}` : undefined,
                      }}
                      className="overflow-hidden rounded-xl border text-left transition cursor-pointer hover:-translate-y-0.5"
                    >
                      <div className="h-9 w-full flex">
                        <span
                          className="flex-[5]"
                          style={{ backgroundColor: theme.isDark ? theme.canvas : theme.primary }}
                        />
                        <span className="flex-[2.5]" style={{ backgroundColor: theme.accent }} />
                        <span
                          className="flex-[2.5] border-l border-black/10"
                          style={{ backgroundColor: theme.isDark ? theme.primary : theme.canvas }}
                        />
                      </div>
                      <div className="px-2.5 py-2">
                        <div
                          className="text-[11px] font-semibold truncate"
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

            <div
              style={{
                backgroundColor: 'var(--ws-surface-muted)',
                borderColor: 'var(--ws-border)',
                color: 'var(--ws-text-muted)',
              }}
              className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
            >
              <span>Active palette</span>
              <span className="font-semibold" style={{ color: 'var(--ws-text)' }}>
                {COLOR_THEMES.find((t) => t.id === state.colorTheme)?.name ?? state.colorTheme}
              </span>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FEATURES, SHORTCUTS & CATEGORIES */}
      {tab === 'FEATURES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section
            style={cardStyle}
            className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs flex flex-col gap-3"
          >
            <div>
              <h2
                className="inline-flex items-center gap-2 text-sm font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <Sliders className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Active Features
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                Turn features on or off anytime — changes apply right away.
              </p>
            </div>
            <div className="space-y-2 flex-1">
              {MODULE_TOGGLES.map((item) => (
                <div
                  key={item.key}
                  style={{
                    backgroundColor: 'var(--ws-surface-muted)',
                    borderColor: 'var(--ws-border)',
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-xs font-semibold" style={{ color: 'var(--ws-text)' }}>
                      {item.label}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                      {item.desc}
                    </div>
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

          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Quick Shortcuts */}
            <section style={cardStyle} className="rounded-2xl border p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                Quick Shortcuts ({state.quickLogPresets.length})
              </h2>

              <div className="flex flex-wrap gap-2">
                {state.quickLogPresets.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="inline-flex items-center gap-2 rounded-full border pl-3 pr-2 py-1 text-xs"
                  >
                    <AppIcon name={p.icon} className="h-3.5 w-3.5 opacity-70" />
                    <span className="font-medium" style={{ color: 'var(--ws-text)' }}>
                      {p.label}
                    </span>
                    <span className="font-bold tabular-nums" style={{ color: 'var(--ws-accent)' }}>
                      {state.fmt(p.amount_cents, { omitDecimalsIfZero: true })}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteQuickLogPreset(p.id)}
                      style={{ color: 'var(--ws-text-muted)' }}
                      className="rounded-full p-0.5 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddChip}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t"
                style={{ borderColor: 'var(--ws-border)' }}
              >
                <input
                  type="text"
                  required
                  placeholder="Label (e.g., Coffee)"
                  value={chipLabel}
                  onChange={(e) => setChipLabel(e.target.value)}
                  style={inputStyle}
                  className="rounded-xl border px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  placeholder={`Amount (${sym})`}
                  value={chipAmount}
                  onChange={(e) => setChipAmount(e.target.value)}
                  style={inputStyle}
                  className="rounded-xl border px-3 py-2 text-xs font-bold tabular-nums"
                />
                <CustomSelect
                  size="sm"
                  value={chipCatId}
                  onChange={setChipCatId}
                  options={state.categories.map((c) => ({ value: c.id, label: c.name }))}
                />
                <CustomSelect
                  size="sm"
                  value={chipIcon}
                  onChange={setChipIcon}
                  options={PICKABLE_ICONS.map((ic) => ({ value: ic, label: ic }))}
                />
                <button
                  type="submit"
                  style={{
                    backgroundColor: 'var(--ws-primary)',
                    color: 'var(--ws-primary-fg)',
                  }}
                  className="col-span-2 sm:col-span-4 inline-flex items-center justify-center gap-1 rounded-full py-2 text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Shortcut
                </button>
              </form>
            </section>

            {/* Categories */}
            <section
              style={cardStyle}
              className="flex-1 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-3 flex-1 flex flex-col min-h-0">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                  Categories ({state.categories.length})
                </h2>

                <div className="flex-1 min-h-48 max-h-80 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1 content-start">
                {state.categories.map((cat) => (
                  <div
                    key={cat.id}
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AppIcon name={cat.icon} className="h-3.5 w-3.5 shrink-0 opacity-65" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold" style={{ color: 'var(--ws-text)' }}>
                          {cat.name}
                        </div>
                        <div className="text-[10px] truncate" style={{ color: 'var(--ws-text-muted)' }}>
                          {CATEGORY_DOMAIN_LABELS[cat.domain]}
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
                        style={{ color: 'var(--ws-text-muted)' }}
                        className="p-1 hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              </div>

              <form
                onSubmit={handleAddCategory}
                className="space-y-2.5 pt-3 border-t"
                style={{ borderColor: 'var(--ws-border)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="New category name"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    style={inputStyle}
                    className="rounded-xl border px-3 py-2 text-xs"
                  />
                  <CustomSelect
                    size="sm"
                    value={catDomain}
                    onChange={(v) => {
                      const next = v as CategoryDomain;
                      setCatDomain(next);
                      if (next === 'INCOME') setCatNature('INCOME');
                      else if (catNature === 'INCOME') setCatNature('DISCRETIONARY');
                    }}
                    options={[
                      { value: 'INCOME', label: 'Income' },
                      { value: 'CAMPUS_ESSENTIALS', label: 'Core Essentials' },
                      { value: 'ACADEMIC_COSTS', label: 'Work & Study' },
                      { value: 'PERSONAL_DISCRETIONARY', label: 'Lifestyle' },
                    ]}
                  />
                  <CustomSelect
                    size="sm"
                    value={catNature}
                    onChange={(v) => setCatNature(v as FinancialNature)}
                    options={[
                      { value: 'INCOME', label: 'Income' },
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
                  style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
                  className="w-full rounded-full border py-2 text-xs font-semibold hover:opacity-80 cursor-pointer"
                >
                  + Add Category
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: ACCOUNT & SECURITY */}
      {tab === 'ACCOUNT' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <form
            onSubmit={handleUpdateIdentity}
            style={cardStyle}
            className="lg:col-span-6 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="inline-flex items-center gap-2 text-sm font-semibold"
                  style={{ color: 'var(--ws-text)' }}
                >
                  <UserRound className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                  Personal Details
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                    {state.authAccount?.email}
                  </span>
                  {state.authAccount?.email_verified ? (
                    <span
                      style={{
                        backgroundColor: 'var(--ws-accent-soft)',
                        color: 'var(--ws-accent-text)',
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={verifyBusy}
                      onClick={() => void handleResendVerification()}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 hover:bg-amber-500/15 transition cursor-pointer disabled:opacity-50"
                    >
                      {verifyBusy ? 'Sending...' : 'Verify email'}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    First Name
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                    M.I.
                    <OptionalTag />
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={middleInitial}
                    onChange={(e) => setMiddleInitial(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Last Name
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Contact Number
                  <RequiredMark />
                </label>
                <input
                  type="tel"
                  required
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                />
              </div>

              {/* Account Status Summary */}
              <div
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                }}
                className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5 text-xs"
              >
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                    Sign-In Method
                  </p>
                  <p className="font-semibold mt-0.5" style={{ color: 'var(--ws-text)' }}>
                    {state.authAccount?.google_linked && state.authAccount?.has_password !== false
                      ? 'Email & Google'
                      : state.authAccount?.google_linked
                        ? 'Google Account'
                        : 'Email & Password'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                    Account Created
                  </p>
                  <p className="font-semibold mt-0.5" style={{ color: 'var(--ws-text)' }}>
                    {state.authAccount?.created_at
                      ? new Date(state.authAccount.created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : 'Active'}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={identityBusy}
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full rounded-full py-2.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {identityBusy ? 'Saving...' : 'Save Personal Details'}
            </button>
          </form>

          <div className="lg:col-span-6 flex flex-col gap-4">
            <form
              onSubmit={handleChangePassword}
              style={cardStyle}
              className="rounded-2xl border p-5 shadow-2xs space-y-3"
            >
              <h2
                className="inline-flex items-center gap-2 text-sm font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <KeyRound className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                {state.authAccount?.has_password === false ? 'Set Account Password' : 'Change Password'}
              </h2>
              {state.authAccount?.has_password !== false ? (
                <input
                  type="password"
                  required
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3.5 py-2 text-xs"
                />
              ) : (
                <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  You signed in with Google. Set a password here if you also want to sign in with
                  email and password.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="New password (8+ chars, letters & numbers)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3.5 py-2 text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Confirm new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3.5 py-2 text-xs"
                />
              </div>
              <PasswordStrengthMeter password={newPassword} variant="workspace" />
              <button
                type="submit"
                disabled={pwBusy}
                style={{
                  backgroundColor: 'var(--ws-primary)',
                  color: 'var(--ws-primary-fg)',
                }}
                className="w-full rounded-full py-2.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {pwBusy ? 'Updating...' : 'Update Password'}
              </button>
            </form>

            <form
              onSubmit={handleDeleteAccount}
              style={cardStyle}
              className="flex-1 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-rose-500">
                  <AlertTriangle className="h-4 w-4" />
                  Delete Account
                </h2>
                <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  Permanently remove your Allocat account and all synced budgets and transactions.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type={state.authAccount?.has_password === false ? 'text' : 'password'}
                  required
                  placeholder={
                    state.authAccount?.has_password === false
                      ? 'Type DELETE to confirm'
                      : 'Confirm password'
                  }
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  style={inputStyle}
                  className="flex-1 rounded-xl border px-3.5 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={deleteBusy}
                  className="rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  {deleteBusy ? 'Deleting...' : 'Delete Account'}
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-12">
            <SecurityCenterPanel />
          </div>
        </div>
      )}

      {/* TAB 4: SYNC & BACKUP */}
      {tab === 'BACKUP' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section
            style={cardStyle}
            className="lg:col-span-6 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                    Cloud Sync
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                    {state.lastSyncedAt
                      ? `Last synced at ${new Date(state.lastSyncedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : 'Automatically syncs whenever you are online'}
                  </p>
                </div>
                {state.hasRemoteSession && state.pendingSyncCount === 0 ? (
                  <span
                    style={{
                      backgroundColor: 'var(--ws-accent-soft)',
                      color: 'var(--ws-accent-text)',
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Synced
                  </span>
                ) : state.pendingSyncCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-600">
                    <RefreshCw className="h-3.5 w-3.5" />
                    {state.pendingSyncCount} pending
                  </span>
                ) : (
                  <span
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      color: 'var(--ws-text-muted)',
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
                  >
                    <CloudOff className="h-3.5 w-3.5" />
                    Local only
                  </span>
                )}
              </div>

              <div
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                }}
                className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5 text-xs"
              >
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                    Synced Records
                  </p>
                  <p className="font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--ws-text)' }}>
                    {state.accounts.length} wallets · {state.transactions.length} entries
                  </p>
                </div>
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                    Pending Changes
                  </p>
                  <p className="font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--ws-text)' }}>
                    {state.pendingSyncCount === 0
                      ? 'All caught up'
                      : `${state.pendingSyncCount} waiting`}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncNow}
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync Now'}
            </button>
          </section>

          <section
            style={cardStyle}
            className="lg:col-span-6 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3"
          >
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
              Export &amp; Reset
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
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
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
              Export Transactions as CSV
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction('RESET_DATA')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-500/35 py-2.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset My Budget Data
            </button>
          </section>

          <GoogleSyncPanel
            hasRemoteSession={state.hasRemoteSession}
            isDarkTheme={isDarkTheme}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmAction !== null}
        busy={confirmBusy}
        tone="danger"
        title={
          confirmAction === 'DELETE_ACCOUNT'
            ? 'Delete your account permanently?'
            : 'Reset your budget data?'
        }
        description={
          confirmAction === 'DELETE_ACCOUNT'
            ? 'This permanently removes your Allocat account along with all synced budgets, wallets, and transactions. This cannot be undone.'
            : 'This clears your budget data for this account and returns you to setup. Your login and other accounts stay untouched.'
        }
        confirmLabel={
          confirmAction === 'DELETE_ACCOUNT' ? 'Delete account' : 'Reset budget data'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
      />
    </div>
  );
}
