import { useMemo, useState } from 'react';
import { Layers, Plus, Trash2, Users, X } from 'lucide-react';
import {
  CATEGORY_DOMAIN_LABELS,
  formatPHP,
  pesosToCents,
  toLocalDateKey,
  type Account,
  type Bucket,
  type Category,
  type CategoryDomain,
} from '../../core';
import { logExpense, logMultiEntryExpenses } from '../../db';
import { CustomDatePicker } from '../ui/CustomDatePicker';
import { CustomSelect } from '../ui/CustomSelect';
import { OptionalTag, RequiredMark } from '../ui/FieldLabel';
import { AppIcon } from '../ui/Icon';
import { useToast } from '../../context/ToastContext';

interface ExpenseSheetProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  buckets: Bucket[];
  categories: Category[];
  defaultAccountId: string;
  defaultBucketId: string;
  simpleWalletMode: boolean;
}

interface DraftRow {
  key: string;
  amount: string;
  categoryId: string;
  note: string;
}

export function ExpenseSheet({
  isOpen,
  onClose,
  accounts,
  buckets,
  categories,
  defaultAccountId,
  defaultBucketId,
  simpleWalletMode,
}: ExpenseSheetProps) {
  const { showToast } = useToast();
  const [multiMode, setMultiMode] = useState(false);
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [bucketId, setBucketId] = useState(defaultBucketId);
  const [occurredDate, setOccurredDate] = useState(toLocalDateKey());
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.domain !== 'INCOME'),
    [categories]
  );

  const [rows, setRows] = useState<DraftRow[]>([
    { key: '1', amount: '', categoryId: expenseCategories[0]?.id ?? '', note: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const groupedCategories = useMemo(() => {
    const domains: CategoryDomain[] = [
      'CAMPUS_ESSENTIALS',
      'ACADEMIC_COSTS',
      'PERSONAL_DISCRETIONARY',
    ];
    return domains.map((d) => ({
      domain: d,
      label: CATEGORY_DOMAIN_LABELS[d],
      items: expenseCategories.filter((c) => c.domain === d),
    }));
  }, [expenseCategories]);

  if (!isOpen) return null;

  const selectedBucket = buckets.find((b) => b.id === bucketId) ?? buckets[0];
  const isShared = selectedBucket?.bucket_type === 'SHARED_POT';
  const totalCents = rows.reduce((s, r) => s + Math.max(0, pesosToCents(r.amount)), 0);

  const updateRow = (key: string, patch: Partial<DraftRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        key: String(Date.now() + Math.random()),
        amount: '',
        categoryId: expenseCategories[0]?.id ?? '',
        note: '',
      },
    ]);
  };

  const removeRow = (key: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const buildOccurredIso = (dateKey: string) => {
    const todayKey = toLocalDateKey();
    if (dateKey === todayKey) return new Date().toISOString();
    return new Date(`${dateKey}T12:00:00`).toISOString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (totalCents <= 0) {
      showToast({ message: 'Enter an amount greater than ₱0.', tone: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const occurredAt = buildOccurredIso(occurredDate);
      const effectiveAccount = accountId || defaultAccountId;
      const effectiveBucket = bucketId || defaultBucketId;

      if (!multiMode || rows.length === 1) {
        const first = rows[0];
        await logExpense({
          amountCents: pesosToCents(first.amount),
          categoryId: first.categoryId || expenseCategories[0]?.id || categories[0]?.id || '',
          accountId: effectiveAccount,
          bucketId: effectiveBucket,
          note: first.note,
          occurredAt,
        });
        showToast({
          message: `Logged expense (${formatPHP(pesosToCents(first.amount))})`,
          tone: 'success',
        });
      } else {
        const valid = rows
          .filter((r) => pesosToCents(r.amount) > 0)
          .map((r) => ({
            amountCents: pesosToCents(r.amount),
            categoryId: r.categoryId || expenseCategories[0]?.id || categories[0]?.id || '',
            accountId: effectiveAccount,
            bucketId: effectiveBucket,
            note: r.note,
            occurredAt,
          }));
        await logMultiEntryExpenses(valid);
        showToast({
          message: `Logged ${valid.length} items (${formatPHP(totalCents)})`,
          tone: 'success',
        });
      }

      setRows([{ key: '1', amount: '', categoryId: expenseCategories[0]?.id ?? '', note: '' }]);
      setOccurredDate(toLocalDateKey());
      onClose();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not log expense.',
        tone: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
          color: 'var(--ws-text)',
        }}
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-normal tracking-tight" style={{ color: 'var(--ws-text)' }}>
              Record Expense
            </h2>
            <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
              {multiMode ? 'Log multiple expenses at once' : 'Updates your available balance right away'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !multiMode;
                setMultiMode(next);
                if (next && rows.length === 1) addRow();
                if (!next && rows.length > 1) setRows([rows[0]]);
              }}
              style={
                multiMode
                  ? { backgroundColor: 'var(--ws-accent)', color: '#FFFFFF' }
                  : {
                      backgroundColor: 'var(--ws-surface-muted)',
                      color: 'var(--ws-text)',
                    }
              }
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
              Multi-Entry
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{ color: 'var(--ws-text-muted)' }}
              className="rounded-lg p-1.5 hover:opacity-80 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Bucket & Account selectors */}
          <div className={`grid gap-2.5 ${simpleWalletMode ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
                From Bucket
                <RequiredMark />
              </label>
              <CustomSelect
                size="sm"
                value={bucketId}
                onChange={setBucketId}
                options={buckets.map((b) => ({
                  value: b.id,
                  label: b.bucket_type === 'SHARED_POT' ? `[Shared] ${b.name}` : b.name,
                }))}
              />
            </div>

            {!simpleWalletMode && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
                  Wallet
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={accountId}
                  onChange={setAccountId}
                  options={accounts.map((a) => ({
                    value: a.id,
                    label: a.name,
                  }))}
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Date
                <RequiredMark />
              </label>
              <CustomDatePicker
                size="sm"
                value={occurredDate}
                onChange={setOccurredDate}
                quickPresets={[
                  { label: 'Today', daysFromToday: 0 },
                  { label: 'Yesterday', daysFromToday: -1 },
                ]}
              />
            </div>
          </div>

          {isShared && (
            <div className="flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-xs text-violet-800 border border-violet-200">
              <Users className="h-4 w-4 shrink-0 text-violet-600" />
              <span>
                Drawing from isolated <strong>{selectedBucket?.name}</strong> — your personal
                Daily Safe-to-Spend will not be affected.
              </span>
            </div>
          )}

          {/* Expense rows */}
          <div className="space-y-3">
            {rows.map((row, idx) => (
              <div
                key={row.key}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
              >
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
                    Amount
                    <RequiredMark />
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400">
                        ₱
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        required
                        placeholder="0.00"
                        autoFocus={idx === 0}
                        value={row.amount}
                        onChange={(e) => updateRow(row.key, { amount: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-8 pr-3 text-lg font-bold text-slate-900 tabular-nums focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    {multiMode && rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Single-mode visual category pills, Multi-mode compact select */}
                {!multiMode ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {groupedCategories.map((group) => (
                      <div key={group.domain}>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          {group.label}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((cat) => {
                            const active = row.categoryId === cat.id;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => updateRow(row.key, { categoryId: cat.id })}
                                style={
                                  active
                                    ? {
                                        borderColor: 'var(--ws-accent)',
                                        backgroundColor: 'var(--ws-accent)',
                                        color: '#FFFFFF',
                                      }
                                    : {
                                        borderColor: 'var(--ws-border)',
                                        backgroundColor: 'var(--ws-surface)',
                                        color: 'var(--ws-text)',
                                      }
                                }
                                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer"
                              >
                                <AppIcon name={cat.icon} className="h-3.5 w-3.5" />
                                {cat.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <CustomSelect
                    size="sm"
                    value={row.categoryId}
                    onChange={(v) => updateRow(row.key, { categoryId: v })}
                    options={groupedCategories.flatMap((g) =>
                      g.items.map((cat) => ({
                        value: cat.id,
                        label: cat.name,
                        hint: g.label,
                      }))
                    )}
                  />
                )}

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                    Note
                    <OptionalTag />
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Groceries, coffee, commute"
                    value={row.note}
                    onChange={(e) => updateRow(row.key, { note: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          {multiMode && (
            <button
              type="button"
              onClick={addRow}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:border-teal-500 hover:text-teal-700"
            >
              <Plus className="h-4 w-4" />
              Add another item
            </button>
          )}

          <button
            type="submit"
            disabled={submitting || totalCents <= 0}
            style={{
              backgroundColor: 'var(--ws-primary)',
              color: 'var(--ws-primary-fg)',
            }}
            className="w-full rounded-full py-3 text-sm font-semibold shadow-2xs transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Saving...'
              : multiMode
                ? `Save ${rows.filter((r) => pesosToCents(r.amount) > 0).length} Items · ${formatPHP(totalCents)}`
                : `Save Expense · ${formatPHP(totalCents)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
