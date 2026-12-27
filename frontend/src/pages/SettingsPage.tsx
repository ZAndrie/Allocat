import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CloudOff,
  Download,
  FileSpreadsheet,
  LogOut,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  centsToInputString,
  formatPHP,
  pesosToCents,
  type AllowanceCycle,
  type CategoryDomain,
  type FinancialNature,
  type RolloverMode,
} from '../core';
import {
  createCategory,
  createQuickLogPreset,
  deleteQuickLogPreset,
  exportBackupJson,
  exportTransactionsCsv,
  importBackupJson,
  logoutAccount,
  resetAllLocalData,
  seedFullDemoData,
  updateUserProfile,
  type AllocatState,
} from '../db';
import { AppIcon, PICKABLE_ICONS } from '../components/Icon';
import { useToast } from '../components/ToastContext';

interface SettingsPageProps {
  state: AllocatState;
}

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

  if (!profile || !state.personalBucket) return null;

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile({
      display_name: displayName.trim() || 'Student',
      allowance_cycle: cycle,
      next_allowance_date: nextDate,
      rollover_mode: rolloverMode,
      essential_daily_floor_cents: Math.max(0, pesosToCents(floorPesos)),
      simple_wallet_mode: simpleWallet,
    });
    showToast({ message: 'Settings saved locally', tone: 'success' });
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
    showToast({ message: `Added chip "${chipLabel}"`, tone: 'success' });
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

  const handleReset = async () => {
    if (
      window.confirm(
        'Clear all local Allocat data on this browser? Export a JSON backup first if you want to keep it.'
      )
    ) {
      await resetAllLocalData();
      window.location.reload();
    }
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
            Settings & Backup
          </h1>
          <p className="text-sm text-slate-500">
            Allowance cycle, quick-log presets, campus categories, and local backup tools
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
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
                  Demo Testing Account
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

      {/* Allowance & Safe-to-Spend Settings */}
      <form
        onSubmit={handleSavePreferences}
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
      >
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Allowance & Safe-to-Spend Engine
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Cycle Type
            </label>
            <select
              value={cycle}
              onChange={(e) => setCycle(e.target.value as AllowanceCycle)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="BIWEEKLY">Bi-Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="IRREGULAR">Irregular</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Next Allowance Date
            </label>
            <input
              type="date"
              value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Essential Daily Floor (₱)
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={floorPesos}
              onChange={(e) => setFloorPesos(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">
            Surplus Rollover Mode
          </label>
          <select
            value={rolloverMode}
            onChange={(e) => setRolloverMode(e.target.value as RolloverMode)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
          >
            <option value="SPREAD_REMAINING">
              Spread Remaining (re-average across days left)
            </option>
            <option value="CARRY_TOMORROW">
              Carry to Tomorrow (add unspent today to tomorrow’s cap)
            </option>
          </select>
        </div>

        <label className="flex items-center justify-between text-xs font-semibold text-slate-700 pt-1 cursor-pointer">
          <span>Simple Single-Wallet UI (hide Cash/GCash picker)</span>
          <input
            type="checkbox"
            checked={simpleWallet}
            onChange={(e) => setSimpleWallet(e.target.checked)}
            className="h-4 w-4 accent-teal-600"
          />
        </label>

        <button
          type="submit"
          className="w-full rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
        >
          Save Engine Settings
        </button>
      </form>

      {/* Local Backup & Future Sync Status */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Offline Data & Cloud Sync Status
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            <CloudOff className="h-3 w-3" />
            {state.pendingSyncCount} local changes
          </span>
        </div>

        <p className="text-xs text-slate-500">
          Your data is stored locally in IndexedDB and queued for future Laravel + Neon cloud
          sync. Export a JSON backup anytime to transfer devices safely.
        </p>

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
          onClick={async () => {
            if (
              window.confirm(
                'Replace current local data with the 2-week Filipino student demo dataset?'
              )
            ) {
              await resetAllLocalData();
              await seedFullDemoData(state.authAccount?.id);
              showToast({ message: 'Demo dataset loaded!', tone: 'success' });
              navigate('/dashboard');
            }
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 py-2.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Full 2-Week Demo Data
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Local Data
        </button>
      </section>
      </div>
      <div className="space-y-6">
      {/* Quick-Log Chip Manager */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          1-Tap Quick-Log Chips ({state.quickLogPresets.length})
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
                  {formatPHP(p.amount_cents, { omitDecimalsIfZero: true })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => deleteQuickLogPreset(p.id)}
                className="p-1 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddChip} className="space-y-2 border-t border-slate-100 pt-3">
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              required
              placeholder="Chip label"
              value={chipLabel}
              onChange={(e) => setChipLabel(e.target.value)}
              className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              type="number"
              inputMode="decimal"
              required
              placeholder="₱"
              value={chipAmount}
              onChange={(e) => setChipAmount(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={chipCatId}
              onChange={(e) => setChipCatId(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            >
              {state.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={chipIcon}
              onChange={(e) => setChipIcon(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            >
              {PICKABLE_ICONS.map((ic) => (
                <option key={ic} value={ic}>
                  Icon: {ic}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Quick-Log Chip
          </button>
        </form>
      </section>

      {/* Custom Campus Category */}
      <form
        onSubmit={handleAddCategory}
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
      >
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Add Custom Campus Category ({state.categories.length} active)
        </h2>
        <input
          type="text"
          required
          placeholder="Category name (e.g., Laundry, Dorm Water)"
          value={catName}
          onChange={(e) => setCatName(e.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            value={catDomain}
            onChange={(e) => setCatDomain(e.target.value as CategoryDomain)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
          >
            <option value="CAMPUS_ESSENTIALS">Daily Essentials</option>
            <option value="ACADEMIC_COSTS">Academic Costs</option>
            <option value="PERSONAL_DISCRETIONARY">Personal / Discretionary</option>
          </select>
          <select
            value={catNature}
            onChange={(e) => setCatNature(e.target.value as FinancialNature)}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
          >
            <option value="ESSENTIAL">Essential</option>
            <option value="DISCRETIONARY">Discretionary</option>
            <option value="ACADEMIC">Academic</option>
            <option value="OBLIGATION">Obligation</option>
          </select>
        </div>
        <button
          type="submit"
          className="w-full rounded-xl border border-slate-300 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
        >
          Add Category
        </button>
      </form>
      </div>
      </div>
    </div>
  );
}
