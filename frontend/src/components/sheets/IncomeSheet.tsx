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
  type InflowType,
  type SplitRule,
  type UserProfile,
} from '../../core';
import { logIncomeWithSplit } from '../../db';
import { FieldHint, OptionalTag, RequiredMark } from '../ui/FieldLabel';
import { useToast } from '../../context/ToastContext';

interface IncomeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  accounts: Account[];
  buckets: Bucket[];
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
  splitRules,
  defaultAccountId,
}: IncomeSheetProps) {
  const { showToast } = useToast();
  const [amount, setAmount] = useState('');
  const [inflowType, setInflowType] = useState<InflowType>('ALLOWANCE');
  const [accountId, setAccountId] = useState(defaultAccountId);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Log Cash Inflow</h2>
            <p className="text-xs text-slate-500">
              Allowance drops automatically split before spending
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Inflow type selector */}
          <div className="grid grid-cols-2 gap-2">
            {INFLOW_OPTIONS.map((opt) => {
              const active = inflowType === opt.value;
              const isGroup = opt.value === 'SHARED_COLLECTION';
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleInflowChange(opt.value)}
                  className={`rounded-2xl border p-2.5 text-left transition ${
                    active
                      ? isGroup
                        ? 'border-violet-600 bg-violet-50 text-violet-900'
                        : 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px] opacity-75">{opt.hint}</div>
                </button>
              );
            })}
          </div>

          {/* Amount input */}
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                Amount
                <RequiredMark />
              </label>
              <FieldHint>
                {inflowType === 'SHARED_COLLECTION'
                  ? 'Routed strictly to group pot'
                  : 'Added to wallet & split preview'}
              </FieldHint>
            </div>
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
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatPHP(a.current_balance_cents)})
                  </option>
                ))}
              </select>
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
                  <select
                    value={sharedBucketId}
                    onChange={(e) => setSharedBucketId(e.target.value)}
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-semibold text-violet-950"
                  >
                    {sharedPots.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (Current: {formatPHP(b.current_balance_cents)})
                      </option>
                    ))}
                  </select>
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
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applySplits}
                    onChange={(e) => setApplySplits(e.target.checked)}
                    className="h-4 w-4 rounded accent-teal-600"
                  />
                  Apply rules
                </label>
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
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  Set next expected allowance date
                </span>
                <input
                  type="checkbox"
                  checked={advanceCycle}
                  onChange={(e) => setAdvanceCycle(e.target.checked)}
                  className="h-4 w-4 rounded accent-teal-600"
                />
              </label>
              {advanceCycle && (
                <input
                  type="date"
                  value={nextDate}
                  min={toLocalDateKey()}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                />
              )}
            </div>
          )}

          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Note
                <OptionalTag />
              </label>
              <FieldHint>Source or short reminder</FieldHint>
            </div>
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
            className={`w-full rounded-2xl py-3.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50 ${
              inflowType === 'SHARED_COLLECTION'
                ? 'bg-violet-600 hover:bg-violet-700'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {submitting
              ? 'Recording...'
              : inflowType === 'SHARED_COLLECTION'
                ? `Add to Group Pot · ${formatPHP(amountCents)}`
                : `Log Inflow · ${formatPHP(amountCents)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
