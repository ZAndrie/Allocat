import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  HandCoins,
  Plus,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import {
  evaluateSplitRules,
  formatShortDate,
  pesosToCents,
  toLocalDateKey,
  type Debt,
  type DebtDirection,
  type ObligationRecurrence,
  type SplitType,
} from '../../core';
import {
  createDebt,
  createFixedObligation,
  createSplitRule,
  deleteDebt,
  deleteFixedObligation,
  deleteSplitRule,
  markFixedObligationPaid,
  recordDebtRepayment,
  toggleSplitRule,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { FieldHint, OptionalTag, RequiredMark } from '../../components';

interface PlanPageProps {
  state: AllocatState;
}

export function PlanPage({ state }: PlanPageProps) {
  const { showToast } = useToast();
  const { fmt, modules } = state;
  const [sectionTab, setSectionTab] = useState<'SPLITS' | 'DEBTS'>('SPLITS');
  const [modal, setModal] = useState<
    null | 'NEW_RULE' | 'NEW_OBLIGATION' | 'NEW_DEBT' | 'REPAY_DEBT'
  >(null);
  const [simInput, setSimInput] = useState('1000');

  // Split Rule form
  const targetBuckets = state.buckets.filter(
    (b) => b.bucket_type === 'SAVINGS_GOAL' || b.bucket_type === 'DEBT_PAYOFF'
  );
  const [ruleName, setRuleName] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('FIXED_AMOUNT');
  const [splitValue, setSplitValue] = useState('');
  const [destBucketId, setDestBucketId] = useState(targetBuckets[0]?.id ?? '');

  // Fixed Obligation form
  const [obTitle, setObTitle] = useState('');
  const [obAmount, setObAmount] = useState('');
  const [obDueDate, setObDueDate] = useState(
    state.profile?.next_allowance_date ?? toLocalDateKey()
  );
  const [obRecurrence, setObRecurrence] = useState<ObligationRecurrence>('MONTHLY');

  // Debt form
  const [debtDirection, setDebtDirection] = useState<DebtDirection>('OWED_BY_ME');
  const [counterparty, setCounterparty] = useState('');
  const [debtPrincipal, setDebtPrincipal] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [debtNote, setDebtNote] = useState('');
  const [linkPayoffBucket, setLinkPayoffBucket] = useState(true);

  // Repayment modal
  const [activeDebt, setActiveDebt] = useState<Debt | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayBucketId, setRepayBucketId] = useState('');
  const [repayAccountId, setRepayAccountId] = useState(state.defaultAccount?.id ?? '');

  const bucketMap = useMemo(
    () => new Map(state.buckets.map((b) => [b.id, b])),
    [state.buckets]
  );

  const simEval = useMemo(() => {
    if (!state.profile) return null;
    return evaluateSplitRules({
      inflowAmountCents: Math.max(0, pesosToCents(simInput)),
      inflowType: 'ALLOWANCE',
      rules: state.splitRules,
      allowanceCycle: state.profile.allowance_cycle,
      essentialDailyFloorCents: state.profile.essential_daily_floor_cents,
    });
  }, [simInput, state.splitRules, state.profile]);

  if (!state.profile || !state.defaultAccount || !state.personalBucket) return null;

  const unpaidObligations = state.fixedObligations.filter((o) => !o.is_paid);
  const paidObligations = state.fixedObligations.filter((o) => o.is_paid);

  const activeDebts = state.debts.filter((d) => d.status === 'ACTIVE');
  const settledDebts = state.debts.filter((d) => d.status === 'SETTLED');
  const totalOwedByMe = activeDebts
    .filter((d) => d.direction === 'OWED_BY_ME')
    .reduce((s, d) => s + d.remaining_cents, 0);
  const totalOwedToMe = activeDebts
    .filter((d) => d.direction === 'OWED_TO_ME')
    .reduce((s, d) => s + d.remaining_cents, 0);

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const bucketTarget = destBucketId || targetBuckets[0]?.id;
    if (!ruleName.trim() || !bucketTarget) {
      showToast({
        message: 'Create a Savings Goal or Debt Payoff bucket first.',
        tone: 'error',
      });
      return;
    }

    const numericVal =
      splitType === 'FIXED_AMOUNT'
        ? pesosToCents(splitValue)
        : Math.round(parseFloat(splitValue || '0') * 100);

    if (numericVal <= 0 || (splitType === 'PERCENTAGE' && numericVal > 10000)) {
      showToast({
        message:
          splitType === 'PERCENTAGE'
            ? 'Enter a percentage between 1 and 100.'
            : 'Enter an amount greater than ₱0.',
        tone: 'error',
      });
      return;
    }

    const matchingDebt = state.debts.find(
      (d) => d.linked_bucket_id === bucketTarget && d.status === 'ACTIVE'
    );

    await createSplitRule({
      ruleName,
      splitType,
      allocationValue: numericVal,
      destinationBucketId: bucketTarget,
      linkedDebtId: matchingDebt?.id ?? null,
    });
    showToast({ message: `Added split rule "${ruleName}"`, tone: 'success' });
    setRuleName('');
    setSplitValue('');
    setModal(null);
  };

  const handleAddObligation = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = pesosToCents(obAmount);
    if (!obTitle.trim() || amountCents <= 0) return;

    await createFixedObligation({
      title: obTitle,
      amountCents,
      dueDate: obDueDate,
      recurrence: obRecurrence,
      categoryId:
        state.categories.find((c) => c.financial_nature === 'OBLIGATION')?.id ?? null,
    });
    showToast({
      message: `Reserved "${obTitle}" (${fmt(amountCents)})`,
      tone: 'success',
    });
    setObTitle('');
    setObAmount('');
    setModal(null);
  };

  const handleAddDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = pesosToCents(debtPrincipal);
    if (!counterparty.trim() || cents <= 0) return;

    await createDebt({
      direction: debtDirection,
      counterpartyName: counterparty,
      principalCents: cents,
      targetDueDate: debtDueDate || null,
      note: debtNote,
      createLinkedPayoffBucket: debtDirection === 'OWED_BY_ME' && linkPayoffBucket,
    });
    showToast({
      message:
        debtDirection === 'OWED_BY_ME'
          ? `Recorded debt to ${counterparty}`
          : `Recorded receivable from ${counterparty}`,
      tone: 'success',
    });
    setCounterparty('');
    setDebtPrincipal('');
    setDebtDueDate('');
    setDebtNote('');
    setModal(null);
  };

  const openRepay = (debt: Debt) => {
    setActiveDebt(debt);
    setRepayAmount(String(debt.remaining_cents / 100));
    setRepayAccountId(state.defaultAccount!.id);
    setRepayBucketId(
      debt.direction === 'OWED_BY_ME' && debt.linked_bucket_id
        ? debt.linked_bucket_id
        : state.personalBucket!.id
    );
    setModal('REPAY_DEBT');
  };

  const handleRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDebt) return;
    const cents = pesosToCents(repayAmount);
    if (cents <= 0) return;

    await recordDebtRepayment({
      debtId: activeDebt.id,
      amountCents: cents,
      accountId: repayAccountId || state.defaultAccount!.id,
      bucketId: repayBucketId || state.personalBucket!.id,
      fallbackCategoryId: state.categories[0]?.id ?? '',
    });
    showToast({
      message: `Recorded ${fmt(Math.min(cents, activeDebt.remaining_cents))} repayment`,
      tone: 'success',
    });
    setModal(null);
    setActiveDebt(null);
  };

  return (
    <div className="space-y-5 pb-4">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold text-slate-900">Plan & Debt Ledger</h1>
        <p className="text-xs text-slate-500">
          Auto-split rules, fixed bills & interpersonal micro-loans
        </p>
      </header>

      {/* Segmented Switcher (hides Debt tab if disabled in customizer) */}
      {modules.showDebtLedger && (
      <div className="inline-grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 w-full sm:w-auto sm:min-w-[340px]">
        <button
          type="button"
          onClick={() => setSectionTab('SPLITS')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            sectionTab === 'SPLITS'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600'
          }`}
        >
          Auto-Split & Bills
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('DEBTS')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            sectionTab === 'DEBTS'
              ? 'bg-slate-900 text-white shadow-2xs'
              : 'text-slate-600'
          }`}
        >
          Debt Ledger ({activeDebts.length})
        </button>
      </div>
      )}

      {!modules.showDebtLedger || sectionTab === 'SPLITS' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Auto-Split Rules Section */}
          <section className="lg:col-span-7 space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Split className="h-3.5 w-3.5 text-teal-600" />
                Pay-Yourself-First Rules
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDestBucketId(targetBuckets[0]?.id ?? '');
                  setModal('NEW_RULE');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700 hover:bg-teal-100"
              >
                <Plus className="h-3 w-3" />
                Add Rule
              </button>
            </div>

            {state.splitRules.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
                No auto-split rules yet. Add a fixed ₱ or % rule to automatically fund your
                Emergency Fund or Debt Payoff whenever you log an allowance.
              </div>
            ) : (
              <div className="space-y-2">
                {state.splitRules.map((rule) => {
                  const dest = bucketMap.get(rule.destination_bucket_id);
                  const valLabel =
                    rule.split_type === 'FIXED_AMOUNT'
                      ? fmt(rule.allocation_value, { omitDecimalsIfZero: true })
                      : `${(rule.allocation_value / 100).toFixed(0)}%`;

                  return (
                    <div
                      key={rule.id}
                      className={`rounded-2xl border bg-white p-3.5 flex items-center justify-between gap-3 ${
                        rule.is_active ? 'border-slate-200' : 'border-slate-200/60 opacity-60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                            #{rule.priority_order}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-900">
                            {rule.rule_name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Auto-route <strong className="text-indigo-700">{valLabel}</strong> →{' '}
                          {dest?.name ?? 'Bucket'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="checkbox"
                          aria-label={`Toggle ${rule.rule_name}`}
                          checked={rule.is_active}
                          onChange={(e) => toggleSplitRule(rule.id, e.target.checked)}
                          className="h-4 w-4 accent-teal-600 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => deleteSplitRule(rule.id)}
                          className="rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Split Simulator */}
            {state.splitRules.some((r) => r.is_active) && simEval && (
              <div className="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-900">
                    Test Split on Allowance (₱)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={simInput}
                    onChange={(e) => setSimInput(e.target.value)}
                    className="w-24 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-right text-xs font-extrabold tabular-nums text-slate-900"
                  />
                </div>
                <div className="flex justify-between text-xs text-teal-900">
                  <span>Auto-saved / routed:</span>
                  <strong className="tabular-nums">
                    {fmt(simEval.totalAllocatedCents)}
                  </strong>
                </div>
                <div className="flex justify-between text-xs text-teal-900">
                  <span>Left for spending ({state.profile.allowance_cycle.toLowerCase()}):</span>
                  <strong className="tabular-nums">
                    {fmt(simEval.remainingPersonalCents)} (≈{' '}
                    {fmt(simEval.projectedDailyPersonalCents)}/day)
                  </strong>
                </div>
                {simEval.guardrailWarning && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    <span>{simEval.guardrailWarning}</span>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Fixed Obligations (O_fixed) Section */}
          <section className="lg:col-span-5 space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <CalendarClock className="h-3.5 w-3.5 text-amber-600" />
                Fixed Obligations (O_fixed)
              </h2>
              <button
                type="button"
                onClick={() => setModal('NEW_OBLIGATION')}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
              >
                <Plus className="h-3 w-3" />
                Add Bill / Due
              </button>
            </div>

            {unpaidObligations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
                No upcoming unpaid bills. Add rent, utilities, subscriptions, or scheduled
                dues before your next income date so Allocat reserves them automatically.
              </div>
            ) : (
              <div className="space-y-2">
                {unpaidObligations.map((ob) => {
                  const affectsCurrentCycle =
                    ob.due_date <= state.profile!.next_allowance_date;
                  return (
                    <div
                      key={ob.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-slate-900">
                            {ob.title}
                          </span>
                          {affectsCurrentCycle && (
                            <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Reserved
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Due {formatShortDate(ob.due_date)} · {ob.recurrence.toLowerCase()}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                          {fmt(ob.amount_cents)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await markFixedObligationPaid({
                              obligationId: ob.id,
                              accountId: state.defaultAccount!.id,
                              bucketId: state.personalBucket!.id,
                              fallbackCategoryId: state.categories[0]?.id ?? '',
                            });
                            showToast({
                              message: `Marked "${ob.title}" paid & logged expense`,
                              tone: 'success',
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3 w-3" />
                          Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFixedObligation(ob.id)}
                          className="rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {paidObligations.length > 0 && (
              <div className="pt-1">
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                  Paid ({paidObligations.length})
                </div>
                <div className="space-y-1.5">
                  {paidObligations.slice(0, 5).map((ob) => (
                    <div
                      key={ob.id}
                      className="rounded-xl bg-slate-100/80 px-3 py-2 flex items-center justify-between text-xs text-slate-500"
                    >
                      <span className="line-through">{ob.title}</span>
                      <span className="tabular-nums font-semibold">
                        {fmt(ob.amount_cents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Bi-Directional Debt & Borrowing Ledger (Module 2) */
        <section className="space-y-4">
          {/* Summary pair */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Money I Owe
              </div>
              <div className="mt-1 text-lg font-extrabold text-rose-950 tabular-nums">
                {fmt(totalOwedByMe)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                <ArrowDownLeft className="h-3.5 w-3.5" />
                Owed to Me
              </div>
              <div className="mt-1 text-lg font-extrabold text-emerald-950 tabular-nums">
                {fmt(totalOwedToMe)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <HandCoins className="h-3.5 w-3.5 text-slate-600" />
              Active Debts & Loans
            </h2>
            <button
              type="button"
              onClick={() => setModal('NEW_DEBT')}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              <Plus className="h-3 w-3" />
              Log Debt
            </button>
          </div>

          {activeDebts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              No active debts or receivables. Track personal loans, shared balances, or money
              people owe you here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeDebts.map((debt) => {
                const isOwedByMe = debt.direction === 'OWED_BY_ME';
                const paid = debt.principal_cents - debt.remaining_cents;
                const pct =
                  debt.principal_cents > 0
                    ? Math.round((paid / debt.principal_cents) * 100)
                    : 0;
                const linkedBucket = debt.linked_bucket_id
                  ? bucketMap.get(debt.linked_bucket_id)
                  : null;

                return (
                  <div
                    key={debt.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              isOwedByMe
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {isOwedByMe ? 'I OWE' : 'OWES ME'}
                          </span>
                          <span className="truncate text-sm font-extrabold text-slate-900">
                            {debt.counterparty_name}
                          </span>
                        </div>
                        {debt.note && (
                          <p className="mt-0.5 text-[11px] text-slate-500">{debt.note}</p>
                        )}
                        {debt.target_due_date && (
                          <p className="text-[11px] font-medium text-amber-700">
                            Target date: {formatShortDate(debt.target_due_date)}
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-slate-900 tabular-nums">
                          {fmt(debt.remaining_cents)}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          of {fmt(debt.principal_cents, { omitDecimalsIfZero: true })}
                        </div>
                      </div>
                    </div>

                    {/* Repayment progress bar */}
                    <div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isOwedByMe ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                        <span>{pct}% repaid</span>
                        {linkedBucket && (
                          <span className="font-semibold text-indigo-700 tabular-nums">
                            Auto-split jar: {fmt(linkedBucket.current_balance_cents)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openRepay(debt)}
                        className={`flex-1 rounded-xl py-2 text-xs font-bold text-white ${
                          isOwedByMe
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isOwedByMe ? 'Record Repayment' : 'Record Received'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDebt(debt.id)}
                        className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {settledDebts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                Settled ({settledDebts.length})
              </div>
              {settledDebts.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-500"
                >
                  <span className="line-through">
                    {d.counterparty_name} ({d.direction === 'OWED_BY_ME' ? 'Paid' : 'Collected'})
                  </span>
                  <span className="font-bold tabular-nums">
                    {fmt(d.principal_cents)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      {modal === 'NEW_RULE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddRule}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">New Auto-Split Rule</h3>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Rule Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Emergency Fund, Peer Loan"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSplitType('FIXED_AMOUNT')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  splitType === 'FIXED_AMOUNT'
                    ? 'border-teal-600 bg-teal-50 text-teal-900'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Fixed ₱ Amount
              </button>
              <button
                type="button"
                onClick={() => setSplitType('PERCENTAGE')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  splitType === 'PERCENTAGE'
                    ? 'border-teal-600 bg-teal-50 text-teal-900'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Percentage (%)
              </button>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  {splitType === 'FIXED_AMOUNT' ? 'Fixed Amount (₱)' : 'Percentage (%)'}
                  <RequiredMark />
                </label>
                <FieldHint>Auto-routed on every income</FieldHint>
              </div>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder={
                  splitType === 'FIXED_AMOUNT' ? 'e.g., 50' : 'e.g., 20'
                }
                value={splitValue}
                onChange={(e) => setSplitValue(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Destination Bucket (Goal or Debt Payoff)
                <RequiredMark />
              </label>
              <select
                value={destBucketId}
                onChange={(e) => setDestBucketId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold"
              >
                {targetBuckets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-600 py-3 text-sm font-bold text-white"
            >
              Save Split Rule
            </button>
          </form>
        </div>
      )}

      {modal === 'NEW_OBLIGATION' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddObligation}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Fixed Obligation</h3>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Bill / Obligation Title
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Rent, Fiber Internet, Insurance, Membership"
                value={obTitle}
                onChange={(e) => setObTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Amount (₱)
                  <RequiredMark />
                </label>
                <FieldHint>Reserved before your next payday</FieldHint>
              </div>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={obAmount}
                onChange={(e) => setObAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-bold tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Due Date
                  <RequiredMark />
                </label>
                <input
                  type="date"
                  required
                  value={obDueDate}
                  onChange={(e) => setObDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Recurrence
                  <RequiredMark />
                </label>
                <select
                  value={obRecurrence}
                  onChange={(e) =>
                    setObRecurrence(e.target.value as ObligationRecurrence)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  <option value="ONCE">One-time</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-amber-600 py-3 text-sm font-bold text-white"
            >
              Reserve Obligation
            </button>
          </form>
        </div>
      )}

      {modal === 'NEW_DEBT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddDebt}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Record Debt / Borrowing</h3>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDebtDirection('OWED_BY_ME')}
                className={`rounded-xl border py-2.5 text-xs font-bold ${
                  debtDirection === 'OWED_BY_ME'
                    ? 'border-rose-600 bg-rose-50 text-rose-900'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                I Owe Someone
              </button>
              <button
                type="button"
                onClick={() => setDebtDirection('OWED_TO_ME')}
                className={`rounded-xl border py-2.5 text-xs font-bold ${
                  debtDirection === 'OWED_TO_ME'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Someone Owes Me
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Person / Lender Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Marco, Landlady"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Amount (₱)
                  <RequiredMark />
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={debtPrincipal}
                  onChange={(e) => setDebtPrincipal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Target Due Date
                  <OptionalTag />
                </label>
                <input
                  type="date"
                  value={debtDueDate}
                  onChange={(e) => setDebtDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold focus:bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Note
                <OptionalTag />
              </label>
              <input
                type="text"
                placeholder="e.g., Shared lab materials"
                value={debtNote}
                onChange={(e) => setDebtNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs focus:bg-white"
              />
            </div>

            {debtDirection === 'OWED_BY_ME' && (
              <label className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <span>Create linked Debt Payoff jar (for auto-splits)</span>
                <input
                  type="checkbox"
                  checked={linkPayoffBucket}
                  onChange={(e) => setLinkPayoffBucket(e.target.checked)}
                  className="h-4 w-4 accent-rose-600"
                />
              </label>
            )}

            <button
              type="submit"
              className={`w-full rounded-2xl py-3 text-sm font-bold text-white ${
                debtDirection === 'OWED_BY_ME' ? 'bg-rose-600' : 'bg-emerald-600'
              }`}
            >
              Save to Debt Ledger
            </button>
          </form>
        </div>
      )}

      {modal === 'REPAY_DEBT' && activeDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleRepaySubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeDebt.direction === 'OWED_BY_ME'
                    ? `Repay ${activeDebt.counterparty_name}`
                    : `Collect from ${activeDebt.counterparty_name}`}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  Remaining balance: {fmt(activeDebt.remaining_cents)}
                </p>
              </div>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Repayment Amount (₱)
                <RequiredMark />
              </label>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-lg font-extrabold tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Wallet
                  <RequiredMark />
                </label>
                <select
                  value={repayAccountId}
                  onChange={(e) => setRepayAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Bucket
                  <RequiredMark />
                </label>
                <select
                  value={repayBucketId}
                  onChange={(e) => setRepayBucketId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold"
                >
                  {state.buckets
                    .filter((b) => b.bucket_type !== 'SHARED_POT')
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white"
            >
              Confirm Repayment
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
