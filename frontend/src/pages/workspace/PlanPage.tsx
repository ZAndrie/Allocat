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
  getCurrencySymbol,
  isColorThemeDark,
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
import {
  CustomDatePicker,
  CustomSelect,
  CustomSwitch,
  OptionalTag,
  RequiredMark,
} from '../../components';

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

  const targetBuckets = state.buckets.filter(
    (b) => b.bucket_type === 'SAVINGS_GOAL' || b.bucket_type === 'DEBT_PAYOFF'
  );
  const [ruleName, setRuleName] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('FIXED_AMOUNT');
  const [splitValue, setSplitValue] = useState('');
  const [destBucketId, setDestBucketId] = useState(targetBuckets[0]?.id ?? '');

  const [obTitle, setObTitle] = useState('');
  const [obAmount, setObAmount] = useState('');
  const [obDueDate, setObDueDate] = useState(
    state.profile?.next_allowance_date ?? toLocalDateKey()
  );
  const [obRecurrence, setObRecurrence] = useState<ObligationRecurrence>('MONTHLY');

  const [debtDirection, setDebtDirection] = useState<DebtDirection>('OWED_BY_ME');
  const [counterparty, setCounterparty] = useState('');
  const [debtPrincipal, setDebtPrincipal] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [debtNote, setDebtNote] = useState('');
  const [linkPayoffBucket, setLinkPayoffBucket] = useState(true);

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

  const isDarkTheme = isColorThemeDark(state.colorTheme);
  const sym = getCurrencySymbol(state.currencyCode);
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
  const totalUpcomingBills = unpaidObligations.reduce((s, o) => s + o.amount_cents, 0);

  const modalInputStyle = {
    backgroundColor: 'var(--ws-surface)',
    borderColor: 'var(--ws-border)',
    color: 'var(--ws-text)',
  };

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
            : `Enter an amount greater than ${sym}0.`,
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
      message: `Added bill "${obTitle}" (${fmt(amountCents)})`,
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
          : `Recorded money owed by ${counterparty}`,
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
      fallbackCategoryId:
        state.categories.find((c) => c.domain !== 'INCOME')?.id ?? state.categories[0]?.id ?? '',
    });
    showToast({
      message: `Recorded ${fmt(Math.min(cents, activeDebt.remaining_cents))} repayment`,
      tone: 'success',
    });
    setModal(null);
    setActiveDebt(null);
  };

  return (
    <div className="space-y-4">
      {/* Editorial Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            Plan &amp; Debts
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Automatic savings splits, upcoming bills, and money borrowed or lent
          </p>
        </div>

        <div
          className={`w-full sm:w-auto grid ${
            modules.showPlan && modules.showDebtLedger
              ? 'grid-cols-3'
              : modules.showPlan
                ? 'grid-cols-2'
                : 'grid-cols-1'
          } sm:flex sm:items-center gap-2`}
        >
          {modules.showPlan && (
            <>
              <button
                type="button"
                onClick={() => setModal('NEW_OBLIGATION')}
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface)',
                  color: 'var(--ws-text)',
                }}
                className="inline-flex items-center justify-center gap-1 rounded-full border px-2.5 sm:px-3.5 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold hover:opacity-85 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
                <span className="sm:hidden">Bill</span>
                <span className="hidden sm:inline">Add Bill</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDestBucketId(targetBuckets[0]?.id ?? '');
                  setModal('NEW_RULE');
                }}
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                }}
                className="inline-flex items-center justify-center gap-1 rounded-full px-2.5 sm:px-4 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Auto-Split</span>
                <span className="hidden sm:inline">Add Auto-Split</span>
              </button>
            </>
          )}
          {modules.showDebtLedger && (
            <button
              type="button"
              onClick={() => setModal('NEW_DEBT')}
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="inline-flex items-center justify-center gap-1 rounded-full px-2.5 sm:px-4 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Debt</span>
              <span className="hidden sm:inline">Log Debt</span>
            </button>
          )}
        </div>
      </div>

      {/* Top 3-Card Bento Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="col-span-2 sm:col-span-1 rounded-2xl border p-4 shadow-2xs flex items-center justify-between sm:block gap-3"
        >
          <div>
            <div className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
              Upcoming Bills
            </div>
            <div className="mt-0.5 text-[11px] sm:hidden" style={{ color: 'var(--ws-text-muted)' }}>
              {unpaidObligations.length} unpaid {unpaidObligations.length === 1 ? 'bill' : 'bills'}
            </div>
          </div>
          <div
            className="sm:mt-1 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: 'var(--ws-text)' }}
          >
            {fmt(totalUpcomingBills, { omitDecimalsIfZero: true })}
          </div>
          <div className="hidden sm:block mt-0.5 text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
            {unpaidObligations.length} unpaid {unpaidObligations.length === 1 ? 'bill' : 'bills'}
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-4 shadow-2xs"
        >
          <div className="inline-flex items-center gap-1 text-xs" style={{ color: 'var(--ws-text-muted)' }}>
            <ArrowUpRight className="h-3.5 w-3.5 text-rose-500 shrink-0" />
            Money I Owe
          </div>
          <div
            className="mt-1 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: 'var(--ws-text)' }}
          >
            {fmt(totalOwedByMe, { omitDecimalsIfZero: true })}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
            {activeDebts.filter((d) => d.direction === 'OWED_BY_ME').length} active
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-4 shadow-2xs"
        >
          <div className="inline-flex items-center gap-1 text-xs" style={{ color: 'var(--ws-text-muted)' }}>
            <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
            Owed to Me
          </div>
          <div
            className="mt-1 text-2xl font-normal tracking-tight tabular-nums"
            style={{ color: 'var(--ws-text)' }}
          >
            {fmt(totalOwedToMe, { omitDecimalsIfZero: true })}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
            {activeDebts.filter((d) => d.direction === 'OWED_TO_ME').length} active
          </div>
        </div>
      </div>

      {/* Clean Pill Section Switcher */}
      {modules.showPlan && modules.showDebtLedger && (
        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
          }}
          className="w-full grid grid-cols-2 sm:w-auto sm:inline-flex rounded-full border p-1 gap-1"
        >
          <button
            type="button"
            onClick={() => setSectionTab('SPLITS')}
            style={
              sectionTab === 'SPLITS'
                ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                : { color: 'var(--ws-text-muted)' }
            }
            className="rounded-full px-3 sm:px-4 py-1.5 text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer"
          >
            Bills &amp; Auto-Splits
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('DEBTS')}
            style={
              sectionTab === 'DEBTS'
                ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                : { color: 'var(--ws-text-muted)' }
            }
            className="rounded-full px-3 sm:px-4 py-1.5 text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer"
          >
            Debt Ledger ({activeDebts.length})
          </button>
        </div>
      )}

      {modules.showPlan && (!modules.showDebtLedger || sectionTab === 'SPLITS') ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Auto-Split Rules Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                className="inline-flex items-center gap-2 text-sm font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <Split className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Auto-Save Split Rules
              </h2>
              <button
                type="button"
                onClick={() => {
                  setDestBucketId(targetBuckets[0]?.id ?? '');
                  setModal('NEW_RULE');
                }}
                style={{ color: 'var(--ws-accent)' }}
                className="text-xs font-semibold hover:underline cursor-pointer"
              >
                + Add rule
              </button>
            </div>

            {state.splitRules.length === 0 ? (
              <div
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="rounded-xl border border-dashed p-6 text-center text-xs leading-relaxed"
              >
                No auto-split rules yet. Add a fixed amount or percentage rule to automatically move money into savings whenever you log income.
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
                      style={{
                        backgroundColor: 'var(--ws-surface-muted)',
                        borderColor: 'var(--ws-border)',
                      }}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                        rule.is_active ? '' : 'opacity-60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            style={{
                              backgroundColor: 'var(--ws-surface)',
                              color: 'var(--ws-text-muted)',
                            }}
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                          >
                            #{rule.priority_order}
                          </span>
                          <span
                            className="truncate text-sm font-medium"
                            style={{ color: 'var(--ws-text)' }}
                          >
                            {rule.rule_name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                          Route <strong style={{ color: 'var(--ws-accent)' }}>{valLabel}</strong> →{' '}
                          {dest?.name ?? 'Goal'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <CustomSwitch
                          ariaLabel={`Toggle ${rule.rule_name}`}
                          checked={rule.is_active}
                          onChange={(checked) => toggleSplitRule(rule.id, checked)}
                        />
                        <button
                          type="button"
                          onClick={() => deleteSplitRule(rule.id)}
                          style={{ color: 'var(--ws-text-muted)' }}
                          className="rounded-lg p-1.5 opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Split Simulator */}
            {state.splitRules.some((r) => r.is_active) && simEval && (
              <div
                style={{
                  backgroundColor: 'var(--ws-accent-soft)',
                  borderColor: 'var(--ws-accent-border)',
                }}
                className="rounded-xl border p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--ws-text)' }}>
                    Preview split on income ({sym})
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={simInput}
                    onChange={(e) => setSimInput(e.target.value)}
                    style={modalInputStyle}
                    className="w-24 rounded-lg border px-2.5 py-1 text-right text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="flex justify-between text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  <span>Auto-saved:</span>
                  <strong className="tabular-nums" style={{ color: 'var(--ws-accent)' }}>
                    {fmt(simEval.totalAllocatedCents)}
                  </strong>
                </div>
                <div className="flex justify-between text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  <span>Remaining for spending:</span>
                  <strong className="tabular-nums" style={{ color: 'var(--ws-text)' }}>
                    {fmt(simEval.remainingPersonalCents)}
                  </strong>
                </div>
                {simEval.guardrailWarning && (
                  <div className="flex items-start gap-2 rounded-lg bg-amber-500/15 px-2.5 py-2 text-[11px] text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{simEval.guardrailWarning}</span>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Upcoming Bills Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                className="inline-flex items-center gap-2 text-sm font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <CalendarClock className="h-4 w-4 text-[#F59E0B]" />
                Upcoming Bills
              </h2>
              <button
                type="button"
                onClick={() => setModal('NEW_OBLIGATION')}
                style={{ color: 'var(--ws-accent)' }}
                className="text-xs font-semibold hover:underline cursor-pointer"
              >
                + Add bill
              </button>
            </div>

            {unpaidObligations.length === 0 ? (
              <div
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="rounded-xl border border-dashed p-6 text-center text-xs leading-relaxed"
              >
                No upcoming bills yet. Add rent, utilities, or subscriptions so Allocat automatically reserves them from your available balance.
              </div>
            ) : (
              <div className="space-y-2">
                {unpaidObligations.map((ob) => {
                  const cutoff = state.profile?.next_allowance_date;
                  const affectsCurrentCycle = cutoff ? ob.due_date <= cutoff : true;
                  return (
                    <div
                      key={ob.id}
                      style={{
                        backgroundColor: 'var(--ws-surface-muted)',
                        borderColor: 'var(--ws-border)',
                      }}
                      className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="truncate text-sm font-medium"
                            style={{ color: 'var(--ws-text)' }}
                          >
                            {ob.title}
                          </span>
                          {affectsCurrentCycle && (
                            <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
                              Reserved
                            </span>
                          )}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                          Due {formatShortDate(ob.due_date)} · {ob.recurrence.toLowerCase()}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="text-xs font-bold tabular-nums"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {fmt(ob.amount_cents)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await markFixedObligationPaid({
                              obligationId: ob.id,
                              accountId: state.defaultAccount!.id,
                              bucketId: state.personalBucket!.id,
                              fallbackCategoryId:
        state.categories.find((c) => c.domain !== 'INCOME')?.id ?? state.categories[0]?.id ?? '',
                            });
                            showToast({
                              message: `Marked "${ob.title}" paid & logged expense`,
                              tone: 'success',
                            });
                          }}
                          style={{
                            backgroundColor: 'var(--ws-accent)',
                            color: isDarkTheme ? '#09090B' : '#FFFFFF',
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFixedObligation(ob.id)}
                          style={{ color: 'var(--ws-text-muted)' }}
                          className="rounded-lg p-1 opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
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
              <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--ws-border)' }}>
                <div className="text-[11px] font-medium" style={{ color: 'var(--ws-text-muted)' }}>
                  Paid ({paidObligations.length})
                </div>
                {paidObligations.slice(0, 5).map((ob) => (
                  <div
                    key={ob.id}
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      color: 'var(--ws-text-muted)',
                    }}
                    className="rounded-lg px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="line-through">{ob.title}</span>
                    <span className="tabular-nums font-semibold">{fmt(ob.amount_cents)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Debt Ledger Bento Card */
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--ws-text)' }}
            >
              <HandCoins className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
              Active Debts &amp; Loans
            </h2>
            <button
              type="button"
              onClick={() => setModal('NEW_DEBT')}
              style={{ color: 'var(--ws-accent)' }}
              className="text-xs font-semibold hover:underline cursor-pointer"
            >
              + Log debt
            </button>
          </div>

          {activeDebts.length === 0 ? (
            <div
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
                color: 'var(--ws-text-muted)',
              }}
              className="rounded-xl border border-dashed p-8 text-center text-xs leading-relaxed"
            >
              No active debts or loans. Track money you borrowed or money friends owe you right here.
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
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isOwedByMe
                                ? 'bg-rose-500/15 text-rose-600'
                                : 'bg-emerald-500/15 text-emerald-600'
                            }`}
                          >
                            {isOwedByMe ? 'I owe' : 'Owes me'}
                          </span>
                          <span
                            className="truncate text-sm font-semibold"
                            style={{ color: 'var(--ws-text)' }}
                          >
                            {debt.counterparty_name}
                          </span>
                        </div>
                        {debt.note && (
                          <p className="mt-1 text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                            {debt.note}
                          </p>
                        )}
                        {debt.target_due_date && (
                          <p className="text-[11px] font-medium text-amber-600 mt-0.5">
                            Due {formatShortDate(debt.target_due_date)}
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className="text-base font-bold tabular-nums"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {fmt(debt.remaining_cents)}
                        </div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--ws-text-muted)' }}>
                          of {fmt(debt.principal_cents, { omitDecimalsIfZero: true })}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--ws-surface)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isOwedByMe ? '#E11D48' : 'var(--ws-accent)',
                          }}
                        />
                      </div>
                      <div
                        className="mt-1 flex items-center justify-between text-[11px]"
                        style={{ color: 'var(--ws-text-muted)' }}
                      >
                        <span>{pct}% repaid</span>
                        {linkedBucket && (
                          <span className="font-semibold tabular-nums" style={{ color: 'var(--ws-accent)' }}>
                            Payoff jar: {fmt(linkedBucket.current_balance_cents)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openRepay(debt)}
                        style={{
                          backgroundColor: isOwedByMe ? 'var(--ws-primary)' : 'var(--ws-accent)',
                          color: isOwedByMe
                            ? 'var(--ws-primary-fg)'
                            : isDarkTheme
                              ? '#09090B'
                              : '#FFFFFF',
                        }}
                        className="flex-1 rounded-full py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                      >
                        {isOwedByMe ? 'Record Repayment' : 'Record Received'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDebt(debt.id)}
                        style={{
                          borderColor: 'var(--ws-border)',
                          color: 'var(--ws-text-muted)',
                        }}
                        className="rounded-full border p-2 hover:text-rose-500 transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {settledDebts.length > 0 && (
            <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--ws-border)' }}>
              <div className="text-[11px] font-medium" style={{ color: 'var(--ws-text-muted)' }}>
                Settled ({settledDebts.length})
              </div>
              {settledDebts.map((d) => (
                <div
                  key={d.id}
                  style={{
                    backgroundColor: 'var(--ws-surface-muted)',
                    color: 'var(--ws-text-muted)',
                  }}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                >
                  <span className="line-through">
                    {d.counterparty_name} ({d.direction === 'OWED_BY_ME' ? 'Paid' : 'Collected'})
                  </span>
                  <span className="font-semibold tabular-nums">{fmt(d.principal_cents)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      {modal === 'NEW_RULE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleAddRule}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-normal tracking-tight">New Auto-Split Rule</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Rule Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Emergency Fund, Debt Payoff"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { v: 'FIXED_AMOUNT', l: `Fixed (${sym})` },
                  { v: 'PERCENTAGE', l: 'Percentage (%)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setSplitType(opt.v)}
                  style={
                    splitType === opt.v
                      ? {
                          backgroundColor: 'var(--ws-accent)',
                          borderColor: 'var(--ws-accent)',
                          color: isDarkTheme ? '#09090B' : '#FFFFFF',
                        }
                      : { borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }
                  }
                  className="rounded-xl border py-2 text-xs font-semibold cursor-pointer"
                >
                  {opt.l}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                {splitType === 'FIXED_AMOUNT' ? `Amount (${sym})` : 'Percentage (%)'}
                <RequiredMark />
              </label>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder={splitType === 'FIXED_AMOUNT' ? '0.00' : '20'}
                value={splitValue}
                onChange={(e) => setSplitValue(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-base font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Destination Goal
                <RequiredMark />
              </label>
              <CustomSelect
                size="sm"
                value={destBucketId}
                onChange={setDestBucketId}
                options={targetBuckets.map((b) => ({
                  value: b.id,
                  label: b.name,
                }))}
              />
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              Save Split Rule
            </button>
          </form>
        </div>
      )}

      {modal === 'NEW_OBLIGATION' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleAddObligation}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-normal tracking-tight">Add Upcoming Bill</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Bill Title
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Rent, Internet, Electricity"
                value={obTitle}
                onChange={(e) => setObTitle(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Amount ({sym})
                <RequiredMark />
              </label>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={obAmount}
                onChange={(e) => setObAmount(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-base font-bold tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Due Date
                  <RequiredMark />
                </label>
                <CustomDatePicker
                  size="sm"
                  value={obDueDate}
                  onChange={setObDueDate}
                  quickPresets={[
                    { label: 'In 7 days', daysFromToday: 7 },
                    { label: 'In 14 days', daysFromToday: 14 },
                    { label: 'In 30 days', daysFromToday: 30 },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Repeats
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={obRecurrence}
                  onChange={(v) => setObRecurrence(v as ObligationRecurrence)}
                  options={[
                    { value: 'ONCE', label: 'One-time' },
                    { value: 'WEEKLY', label: 'Weekly' },
                    { value: 'MONTHLY', label: 'Monthly' },
                  ]}
                />
              </div>
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              Save Bill
            </button>
          </form>
        </div>
      )}

      {modal === 'NEW_DEBT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleAddDebt}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-normal tracking-tight">Record Debt or Loan</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDebtDirection('OWED_BY_ME')}
                style={
                  debtDirection === 'OWED_BY_ME'
                    ? { backgroundColor: '#E11D48', borderColor: '#E11D48', color: '#FFFFFF' }
                    : { borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }
                }
                className="rounded-xl border py-2 text-xs font-semibold cursor-pointer"
              >
                I Owe Someone
              </button>
              <button
                type="button"
                onClick={() => setDebtDirection('OWED_TO_ME')}
                style={
                  debtDirection === 'OWED_TO_ME'
                    ? {
                        backgroundColor: 'var(--ws-accent)',
                        borderColor: 'var(--ws-accent)',
                        color: isDarkTheme ? '#09090B' : '#FFFFFF',
                      }
                    : { borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }
                }
                className="rounded-xl border py-2 text-xs font-semibold cursor-pointer"
              >
                Someone Owes Me
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Person / Lender Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Marco, Landlady"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Amount ({sym})
                  <RequiredMark />
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={debtPrincipal}
                  onChange={(e) => setDebtPrincipal(e.target.value)}
                  style={modalInputStyle}
                  className="w-full rounded-xl border px-3.5 py-2 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                  Target Due Date
                  <OptionalTag />
                </label>
                <CustomDatePicker
                  size="sm"
                  value={debtDueDate}
                  onChange={setDebtDueDate}
                  clearable
                  placeholder="Optional"
                  quickPresets={[
                    { label: 'In 7 days', daysFromToday: 7 },
                    { label: 'In 14 days', daysFromToday: 14 },
                    { label: 'In 30 days', daysFromToday: 30 },
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                Note
                <OptionalTag />
              </label>
              <input
                type="text"
                placeholder="e.g., Shared dinner, supplies"
                value={debtNote}
                onChange={(e) => setDebtNote(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2 text-xs"
              />
            </div>

            {debtDirection === 'OWED_BY_ME' && (
              <div
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                }}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              >
                <span>Create linked Debt Payoff jar</span>
                <CustomSwitch
                  checked={linkPayoffBucket}
                  onChange={setLinkPayoffBucket}
                  ariaLabel="Create linked Debt Payoff jar"
                />
              </div>
            )}

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              Save to Debt Ledger
            </button>
          </form>
        </div>
      )}

      {modal === 'REPAY_DEBT' && activeDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleRepaySubmit}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-normal tracking-tight">
                  {activeDebt.direction === 'OWED_BY_ME'
                    ? `Repay ${activeDebt.counterparty_name}`
                    : `Collect from ${activeDebt.counterparty_name}`}
                </h3>
                <p className="text-xs tabular-nums" style={{ color: 'var(--ws-text-muted)' }}>
                  Remaining: {fmt(activeDebt.remaining_cents)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Amount ({sym})
                <RequiredMark />
              </label>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-lg font-bold tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Wallet
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={repayAccountId}
                  onChange={setRepayAccountId}
                  options={state.accounts.map((a) => ({
                    value: a.id,
                    label: a.name,
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Bucket
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={repayBucketId}
                  onChange={setRepayBucketId}
                  options={state.buckets
                    .filter((b) => b.bucket_type !== 'SHARED_POT')
                    .map((b) => ({
                      value: b.id,
                      label: b.name,
                    }))}
                />
              </div>
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              Confirm Repayment
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
