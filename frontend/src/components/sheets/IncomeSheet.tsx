import { useMemo, useState } from 'react';
import { AlertTriangle, ShieldCheck, Split, Users, X } from 'lucide-react';
import {
  evaluateSplitRules,
  formatPHP,
  nextCycleDateKey,
  pesosToCents,
  toLocalDateKey,
  type Account,
  type Bucket,
  type Category,
  type InflowType,
  type SplitRule,
  type UserProfile,
} from '../../core';
import { logIncomeWithSplit } from '../../db';
import { CustomDatePicker } from '../ui/CustomDatePicker';
import { CustomSelect } from '../ui/CustomSelect';
import { CustomSwitch } from '../ui/CustomToggle';
import { OptionalTag, RequiredMark } from '../ui/FieldLabel';
import { useToast } from '../../context/ToastContext';

interface IncomeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  accounts: Account[];
  buckets: Bucket[];
  categories?: Category[];
  splitRules: SplitRule[];
  defaultAccountId: string;
}

const INFLOW_OPTIONS: Array<{ value: InflowType; label: string; hint: string }> = [
  { value: 'ALLOWANCE', label: 'Primary Income', hint: 'Runs auto-split rules' },
  { value: 'EXTRA_INCOME', label: 'Extra Cash', hint: 'Bonus, side gig, gift' },
  { value: 'DEBT_RECEIVED', label: 'Loan Repaid', hint: 'Someone paid you back' },
  { value: 'SHARED_COLLECTION', label: 'Group Pot', hint: 'Trip / event / shared funds' },
];

export function IncomeSheet({
  isOpen,
  onClose,
  profile,
  accounts,
  buckets,
  categories = [],
  splitRules,
  defaultAccountId,
}: IncomeSheetProps) {
  const { showToast } = useToast();
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.domain === 'INCOME'),
    [categories]
  );
  const [amount, setAmount] = useState('');
  const [inflowType, setInflowType] = useState<InflowType>('ALLOWANCE');
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [incomeCategoryId, setIncomeCategoryId] = useState(incomeCategories[0]?.id ?? '');
  const sharedPots = buckets.filter((b) => b.bucket_type === 'SHARED_POT');
  const [sharedBucketId, setSharedBucketId] = useState(sharedPots[0]?.id ?? '');
  const [applySplits, setApplySplits] = useState(true);
  const [advanceCycle, setAdvanceCycle] = useState(true);
  const [nextDate, setNextDate] = useState(
    nextCycleDateKey(toLocalDateKey(), profile.allowance_cycle)
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const amountCents = Math.max(0, pesosToCents(amount));
  const bucketNameById = useMemo(
    () => new Map(buckets.map((b) => [b.id, b.name])),
    [buckets]
  );

  const splitPreview = useMemo(() => {
    const shouldRun =
      inflowType === 'ALLOWANCE' ? applySplits : inflowType !== 'SHARED_COLLECTION' && applySplits;
    return evaluateSplitRules({
      inflowAmountCents: amountCents,
      inflowType,
      rules: shouldRun ? splitRules : [],
      applySplitsToNonAllowance: shouldRun,
      allowanceCycle: profile.allowance_cycle,
      essentialDailyFloorCents: profile.essential_daily_floor_cents,
    });
  }, [amountCents, inflowType, applySplits, splitRules, profile]);

  if (!isOpen) return null;

  const handleInflowChange = (next: InflowType) => {
    setInflowType(next);
    if (next === 'ALLOWANCE') setApplySplits(true);
    else setApplySplits(false);
    if (next === 'SHARED_COLLECTION' && !sharedBucketId && sharedPots[0]) {
      setSharedBucketId(sharedPots[0].id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amountCents <= 0) {
      showToast({ message: 'Enter an amount greater than ₱0.', tone: 'error' });
      return;
    }
    if (inflowType === 'SHARED_COLLECTION' && !sharedBucketId) {
      showToast({
        message: 'Create a Shared Group Pot in Wallets first.',
        tone: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await logIncomeWithSplit({
        amountCents,
        inflowType,
        accountId: accountId || defaultAccountId,
        categoryId:
          inflowType !== 'SHARED_COLLECTION' ? incomeCategoryId || null : null,
        targetBucketId:
          inflowType === 'SHARED_COLLECTION' ? sharedBucketId : undefined,
        applySplitRules: inflowType !== 'SHARED_COLLECTION' && applySplits,
        updateNextAllowanceDate: inflowType === 'ALLOWANCE' && advanceCycle,
        customNextAllowanceDate: nextDate,
        note,
      });

      const splitMsg =
        res.totalSplitCents > 0
          ? ` (${formatPHP(res.totalSplitCents)} auto-split)`
          : '';
      showToast({
        message: `Logged ${formatPHP(amountCents)}${splitMsg}`,
        tone: 'success',
      });
      setAmount('');
      setNote('');
      onClose();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not log inflow.',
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
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-normal tracking-tight" style={{ color: 'var(--ws-text)' }}>
              Add Money
            </h2>
            <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
              Log income, extra cash, loan repayments, or shared group collections
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ color: 'var(--ws-text-muted)' }}
            className="rounded-lg p-1.5 hover:opacity-80 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Inflow type selector */}
          <div className="grid grid-cols-2 gap-2">
            {INFLOW_OPTIONS.map((opt) => {
              const active = inflowType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleInflowChange(opt.value)}
                  style={
                    active
                      ? {
                          borderColor: 'var(--ws-accent)',
                          backgroundColor: 'var(--ws-accent-soft)',
                          color: 'var(--ws-text)',
                        }
                      : {
                          borderColor: 'var(--ws-border)',
                          backgroundColor: 'var(--ws-surface)',
                          color: 'var(--ws-text-muted)',
                        }
                  }
                  className="rounded-xl border p-2.5 text-left transition cursor-pointer"
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] opacity-75">{opt.hint}</div>
                </button>
              );
            })}
          </div>

          {/* Amount input */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Amount
              <RequiredMark />
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-slate-400">
                ₱
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                placeholder="0.00"
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 bg-white py-3.5 pl-10 pr-4 text-2xl font-extrabold text-slate-900 tabular-nums focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Receiving account */}
          {!profile.simple_wallet_mode && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Received Into Wallet
                <RequiredMark />
              </label>
              <CustomSelect
                size="sm"
                value={accountId}
                onChange={setAccountId}
                options={accounts.map((a) => ({
                  value: a.id,
                  label: `${a.name} (${formatPHP(a.current_balance_cents)})`,
                }))}
              />
            </div>
          )}

          {/* Optional Income Category */}
          {inflowType !== 'SHARED_COLLECTION' && incomeCategories.length > 0 && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Income Category
                <OptionalTag />
              </label>
              <CustomSelect
                size="sm"
                value={incomeCategoryId}
                onChange={setIncomeCategoryId}
                options={[
                  { value: '', label: 'None (General Income)' },
                  ...incomeCategories.map((c) => ({
                    value: c.id,
                    label: c.name,
                  })),
                ]}
              />
            </div>
          )}

          {/* Shared pot picker OR Auto-split preview */}
          {inflowType === 'SHARED_COLLECTION' ? (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/80 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
                <Users className="h-4 w-4 text-violet-600" />
                Co-Mingling Protected Collection
              </div>
              {sharedPots.length === 0 ? (
                <p className="text-xs text-violet-800">
                  No Shared Group Pot yet. Go to <strong>Wallets → + New Bucket</strong> and
                  create a <em>Shared Group Pot</em> first.
                </p>
              ) : (
                <>
                  <CustomSelect
                    size="sm"
                    value={sharedBucketId}
                    onChange={setSharedBucketId}
                    options={sharedPots.map((b) => ({
                      value: b.id,
                      label: `${b.name} (Current: ${formatPHP(b.current_balance_cents)})`,
                    }))}
                  />
                  <p className="text-[11px] text-violet-700">
                    100% routed directly into this isolated pot. Personal auto-split rules are
                    skipped and your Safe-to-Spend stays untouched.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Split className="h-4 w-4 text-teal-600" />
                  Pay-Yourself-First Auto-Split
                </span>
                <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span>Auto-split</span>
                  <CustomSwitch
                    checked={applySplits}
                    onChange={setApplySplits}
                    ariaLabel="Apply auto-split rules"
                  />
                </div>
              </div>

              {amountCents > 0 && splitPreview.allocations.length > 0 ? (
                <div className="space-y-1.5 border-t border-slate-200/80 pt-2 text-xs">
                  {splitPreview.allocations.map((a) => (
                    <div key={a.ruleId} className="flex items-center justify-between">
                      <span className="text-slate-600">
                        {a.ruleName}{' '}
                        <span className="text-[10px] text-slate-400">
                          → {bucketNameById.get(a.destinationBucketId) ?? 'Bucket'}
                        </span>
                      </span>
                      <span className="font-bold text-indigo-700 tabular-nums">
                        {formatPHP(a.allocatedCents)}
                        {a.wasCapped && ' (capped)'}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-slate-200/80 pt-1.5 font-bold text-teal-800">
                    <span>Remaining for Daily Spend</span>
                    <span className="tabular-nums">
                      {formatPHP(splitPreview.remainingPersonalCents)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  {splitRules.filter((r) => r.is_active).length === 0
                    ? 'No active split rules yet. Add rules in the Plan tab to save automatically.'
                    : 'Enter an amount above to preview your automated split.'}
                </p>
              )}

              {splitPreview.guardrailWarning && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>{splitPreview.guardrailWarning}</span>
                </div>
              )}
            </div>
          )}

          {/* Next allowance cycle refresh */}
          {inflowType === 'ALLOWANCE' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  Set next payday date
                </span>
                <CustomSwitch
                  checked={advanceCycle}
                  onChange={setAdvanceCycle}
                  ariaLabel="Set next payday date"
                />
              </div>
              {advanceCycle && (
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
              )}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Note
              <OptionalTag />
            </label>
            <input
              type="text"
              placeholder="e.g., Payday deposit, Weekend trip share - Alex"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-700 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={
              submitting ||
              amountCents <= 0 ||
              (inflowType === 'SHARED_COLLECTION' && sharedPots.length === 0)
            }
            style={{
              backgroundColor: 'var(--ws-accent)',
              color: '#FFFFFF',
            }}
            className="w-full rounded-full py-3 text-sm font-semibold shadow-2xs transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Saving...'
              : inflowType === 'SHARED_COLLECTION'
                ? `Add to Group Pot · ${formatPHP(amountCents)}`
                : `Add Money · ${formatPHP(amountCents)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
