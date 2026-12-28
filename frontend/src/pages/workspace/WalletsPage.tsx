import { useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronRight,
  Coffee,
  Lock,
  Plus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  GOAL_TEMPLATES,
  computeGoalEta,
  formatShortDate,
  pesosToCents,
  simulateBoostEtaDaysSaved,
  type AccountType,
  type Bucket,
  type BucketType,
} from '../../core';
import {
  createAccount,
  createBucket,
  deleteTransaction,
  transferBetweenAccounts,
  transferBetweenBuckets,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { AppIcon, FieldHint, OptionalTag, RequiredMark, SharedPotDetailSheet } from '../../components';

interface WalletsPageProps {
  state: AllocatState;
}

export function WalletsPage({ state }: WalletsPageProps) {
  const { showToast } = useToast();
  const [sectionTab, setSectionTab] = useState<'GOALS' | 'SHARED'>('GOALS');
  const [activePot, setActivePot] = useState<Bucket | null>(null);
  const [modal, setModal] = useState<
    null | 'NEW_ACCOUNT' | 'NEW_BUCKET' | 'TRANSFER_BUCKET' | 'TRANSFER_ACCOUNT'
  >(null);

  // Account form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('EWALLET');
  const [accBalance, setAccBalance] = useState('0');

  // Bucket form
  const [bktName, setBktName] = useState('');
  const [bktType, setBktType] = useState<BucketType>('SAVINGS_GOAL');
  const [bktTarget, setBktTarget] = useState('');
  const [bktIcon, setBktIcon] = useState('ShieldCheck');

  // Transfer form
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const { safeToSpend, profile, defaultAccount, personalBucket, fmt, modules } = state;
  if (!safeToSpend || !profile || !defaultAccount || !personalBucket) return null;

  const personalAndGoals = state.buckets.filter((b) => b.bucket_type !== 'SHARED_POT');
  const sharedPots = state.buckets.filter((b) => b.bucket_type === 'SHARED_POT');
  const liveActivePot = activePot
    ? state.buckets.find((b) => b.id === activePot.id) ?? null
    : null;

  const openBucketTransfer = () => {
    setFromId(personalBucket.id);
    setToId(
      state.buckets.find((b) => b.bucket_type === 'SAVINGS_GOAL')?.id ??
        state.buckets[1]?.id ??
        ''
    );
    setTransferAmount('');
    setTransferNote('');
    setModal('TRANSFER_BUCKET');
  };

  const openAccountTransfer = () => {
    setFromId(state.accounts[0]?.id ?? '');
    setToId(state.accounts[1]?.id ?? '');
    setTransferAmount('');
    setTransferNote('');
    setModal('TRANSFER_ACCOUNT');
  };

  const handleSkipCoffeeBoost = async (goal: Bucket) => {
    const boostCents = 8000; // ₱80 iced coffee
    const tx = await transferBetweenBuckets({
      fromBucketId: personalBucket.id,
      toBucketId: goal.id,
      amountCents: boostCents,
      note: `Skipped ₱80 coffee → ${goal.name}`,
    });
    showToast({
      message: `Boosted ${goal.name} (+₱80.00)!`,
      tone: 'success',
      undoLabel: 'Undo',
      onUndo: async () => {
        await deleteTransaction(tx.id);
        showToast({ message: 'Goal boost undone', tone: 'info' });
      },
    });
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    await createAccount({
      name: accName,
      accountType: accType,
      initialBalanceCents: Math.max(0, pesosToCents(accBalance)),
    });
    showToast({ message: `Added wallet "${accName}"`, tone: 'success' });
    setAccName('');
    setAccBalance('0');
    setModal(null);
  };

  const handleCreateBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bktName.trim()) return;
    const targetCents = pesosToCents(bktTarget);
    const created = await createBucket({
      name: bktName,
      bucketType: bktType,
      targetAmountCents: targetCents > 0 ? targetCents : null,
      targetDate: null,
      icon: bktType === 'SHARED_POT' ? 'Users' : bktIcon,
      color: bktType === 'SHARED_POT' ? '#7C3AED' : '#4F46E5',
    });
    showToast({ message: `Created "${bktName}"`, tone: 'success' });
    setBktName('');
    setBktTarget('');
    setModal(null);
    if (bktType === 'SHARED_POT') {
      setSectionTab('SHARED');
      setActivePot(created);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = pesosToCents(transferAmount);
    if (amountCents <= 0) return;

    try {
      if (modal === 'TRANSFER_BUCKET') {
        await transferBetweenBuckets({
          fromBucketId: fromId,
          toBucketId: toId,
          amountCents,
          note: transferNote,
        });
        showToast({
          message: `Moved ${fmt(amountCents)} between buckets`,
          tone: 'success',
        });
      } else if (modal === 'TRANSFER_ACCOUNT') {
        await transferBetweenAccounts({
          fromAccountId: fromId,
          toAccountId: toId,
          amountCents,
          note: transferNote,
        });
        showToast({
          message: `Moved ${fmt(amountCents)} between wallets`,
          tone: 'success',
        });
      }
      setModal(null);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Transfer failed.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-5 pb-4">
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Wallets & Pots</h1>
          <p className="text-xs text-slate-500">
            Milestone jars, wallets & isolated group funds
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            safeToSpend.ledgerDiscrepancyCents === 0
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-amber-50 text-amber-800'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {safeToSpend.ledgerDiscrepancyCents === 0 ? 'Balanced' : 'Check diff'}
        </span>
      </header>

      {/* Segmented Switcher (hides Shared Pots tab if disabled in customizer) */}
      {modules.showSharedPots && (
      <div className="inline-grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 w-full sm:w-auto sm:min-w-[340px]">
        <button
          type="button"
          onClick={() => setSectionTab('GOALS')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            sectionTab === 'GOALS'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600'
          }`}
        >
          Wallets & Goals ({personalAndGoals.length})
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('SHARED')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            sectionTab === 'SHARED'
              ? 'bg-violet-600 text-white shadow-2xs'
              : 'text-slate-600'
          }`}
        >
          Shared Pots ({sharedPots.length})
        </button>
      </div>
      )}

      {!modules.showSharedPots || sectionTab === 'GOALS' ? (
        <>
          {/* Physical Accounts Section */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-teal-600" />
                Physical Wallets · {fmt(safeToSpend.liquidCashCents)}
              </h2>
              <div className="flex items-center gap-1.5">
                {state.accounts.length >= 2 && (
                  <button
                    type="button"
                    onClick={openAccountTransfer}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Cash-In/Out
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModal('NEW_ACCOUNT')}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-700 hover:bg-teal-100"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {state.accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {acc.account_type}
                    </span>
                    {acc.is_default && (
                      <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-800 truncate">{acc.name}</div>
                  <div className="mt-1 text-base font-extrabold text-slate-900 tabular-nums">
                    {fmt(acc.current_balance_cents)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Segmented Milestone Jars & Personal Buckets */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Lock className="h-3.5 w-3.5 text-indigo-600" />
                Milestone Buckets & Goals
              </h2>
              <div className="flex items-center gap-1.5">
                {state.buckets.length >= 2 && (
                  <button
                    type="button"
                    onClick={openBucketTransfer}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Move
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setBktType('SAVINGS_GOAL');
                    setModal('NEW_BUCKET');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3 w-3" />
                  New Goal
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {personalAndGoals.map((bkt) => {
                const isGoal =
                  bkt.bucket_type === 'SAVINGS_GOAL' &&
                  (bkt.target_amount_cents ?? 0) > 0;
                const eta = isGoal
                  ? computeGoalEta({
                      bucket: bkt,
                      transactions: state.transactions,
                      todayDateKey: state.todayDateKey,
                      splitRules: state.splitRules,
                      allowanceCycle: profile.allowance_cycle,
                    })
                  : null;
                const coffeeDaysSaved = eta
                  ? simulateBoostEtaDaysSaved(eta, 8000)
                  : 0;

                return (
                  <div
                    key={bkt.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            bkt.bucket_type === 'PERSONAL_SPENDING'
                              ? 'bg-teal-50 text-teal-700'
                              : bkt.bucket_type === 'DEBT_PAYOFF'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          <AppIcon name={bkt.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-slate-900">
                              {bkt.name}
                            </span>
                            {bkt.is_locked && (
                              <Lock className="h-3 w-3 shrink-0 text-indigo-400" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bkt.bucket_type === 'PERSONAL_SPENDING'
                              ? 'Feeds your Daily Safe-to-Spend'
                              : bkt.target_amount_cents
                                ? `Target: ${fmt(bkt.target_amount_cents, { omitDecimalsIfZero: true })}`
                                : 'Locked reserve'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-slate-900 tabular-nums">
                          {fmt(bkt.current_balance_cents)}
                        </div>
                        {eta && (
                          <div className="text-[11px] font-semibold text-indigo-600">
                            {eta.etaSource === 'REACHED'
                              ? 'Goal reached!'
                              : eta.etaDays !== null && eta.etaDateKey
                                ? `~${eta.etaDays}d · ${formatShortDate(eta.etaDateKey)}`
                                : `${eta.progressPercent}% funded`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Feature C: 4-Segment Milestone Progress Track (25/50/75/100%) */}
                    {eta && bkt.target_amount_cents && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-4 gap-1">
                          {[25, 50, 75, 100].map((mark, i) => {
                            const segStart = i * 25;
                            const fill = Math.max(
                              0,
                              Math.min(100, ((eta.progressPercent - segStart) / 25) * 100)
                            );
                            return (
                              <div key={mark} className="space-y-0.5">
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                                    style={{ width: `${fill}%` }}
                                  />
                                </div>
                                <div className="text-right text-[9px] font-semibold text-slate-400">
                                  {mark}%
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Live Impact Coffee-Skip Action */}
                        {eta.etaSource !== 'REACHED' && (
                          <div className="flex items-center justify-between gap-2 rounded-xl bg-indigo-50/70 px-3 py-2">
                            <span className="text-[11px] text-indigo-900">
                              {coffeeDaysSaved > 0
                                ? `Skip ₱80 coffee → finish ${coffeeDaysSaved}d faster`
                                : `Channel ₱80 directly to ${bkt.name}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSkipCoffeeBoost(bkt)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 active:scale-95"
                            >
                              <Coffee className="h-3 w-3" />
                              +₱80
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        /* Shared Group Pots Tab */
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-700">
              <Users className="h-3.5 w-3.5" />
              Isolated Shared Pots · {fmt(safeToSpend.sharedPotsCents)}
            </h2>
            <button
              type="button"
              onClick={() => {
                setBktType('SHARED_POT');
                setModal('NEW_BUCKET');
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-violet-700"
            >
              <Plus className="h-3 w-3" />
              New Group Pot
            </button>
          </div>

          <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-3.5 text-xs text-violet-900">
            <strong>Strict Co-Mingling Protection:</strong> Group collections and shared
            expenses inside Shared Pots never affect your personal Daily Safe-to-Spend or
            burn-rate charts. Click any pot to manage members, attach receipt photos, and
            export PDF/CSV proof.
          </div>

          {sharedPots.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-violet-200 bg-white p-6 text-center text-xs text-slate-500">
              No Shared Group Pots yet. Create one for group trips, roommate utilities, events,
              or collaborative projects.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {sharedPots.map((pot) => {
                const members = state.sharedPotContributors.filter(
                  (c) => c.bucket_id === pot.id
                );
                const paidCount = members.filter((m) => m.status === 'PAID').length;
                return (
                  <button
                    key={pot.id}
                    type="button"
                    onClick={() => setActivePot(pot)}
                    className="w-full rounded-2xl border border-violet-200 bg-white p-4 text-left shadow-2xs transition hover:border-violet-400 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
                        <Users className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-slate-900">
                          {pot.name}
                        </div>
                        <div className="text-[11px] text-violet-700 font-medium">
                          {members.length > 0
                            ? `${paidCount}/${members.length} members paid`
                            : 'Click to add members & receipts'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-base font-extrabold text-violet-950 tabular-nums">
                          {fmt(pot.current_balance_cents)}
                        </div>
                        {pot.target_amount_cents && (
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            of {fmt(pot.target_amount_cents, { omitDecimalsIfZero: true })}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="h-4 w-4 text-violet-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Shared Pot Detail Drawer */}
      {liveActivePot && (
        <SharedPotDetailSheet
          pot={liveActivePot}
          onClose={() => setActivePot(null)}
          custodianName={profile.display_name}
          accounts={state.accounts}
          categories={state.categories}
          contributors={state.sharedPotContributors}
          transactions={state.transactions}
          defaultAccountId={defaultAccount.id}
        />
      )}

      {/* Existing Modals */}
      {modal === 'NEW_ACCOUNT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateAccount}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Physical Wallet</h3>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Wallet Name
                  <RequiredMark />
                </label>
                <FieldHint>Where your money is held</FieldHint>
              </div>
              <input
                type="text"
                required
                placeholder="e.g., GCash, Maya, Landbank"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Wallet Type
                  <RequiredMark />
                </label>
                <select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as AccountType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="EWALLET">E-Wallet</option>
                  <option value="CASH">Physical Cash</option>
                  <option value="BANK">Bank / ATM</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Starting Balance (₱)
                  <OptionalTag />
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-bold tabular-nums focus:bg-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-600 py-3 text-sm font-bold text-white"
            >
              Add Wallet
            </button>
          </form>
        </div>
      )}

      {modal === 'NEW_BUCKET' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateBucket}
            className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Create Bucket</h3>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { v: 'SAVINGS_GOAL', l: 'Savings Goal' },
                  { v: 'DEBT_PAYOFF', l: 'Debt Payoff' },
                  { v: 'SHARED_POT', l: 'Shared Pot' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setBktType(opt.v)}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    bktType === opt.v
                      ? opt.v === 'SHARED_POT'
                        ? 'border-violet-600 bg-violet-50 text-violet-900'
                        : 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>

            {bktType === 'SAVINGS_GOAL' && (
              <div className="flex flex-wrap gap-1.5">
                {GOAL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      setBktName(tpl.name);
                      setBktTarget(String(tpl.target_amount_cents / 100));
                      setBktIcon(tpl.icon);
                    }}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    + {tpl.name} ({fmt(tpl.target_amount_cents, { omitDecimalsIfZero: true })})
                  </button>
                ))}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Bucket Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder={
                  bktType === 'SHARED_POT'
                    ? 'e.g., Weekend Trip Pot, Roommate Utilities, Event Fund'
                    : 'e.g., Emergency Fund, Travel Goal, Tech Upgrade'
                }
                value={bktName}
                onChange={(e) => setBktName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-[11px] font-bold text-slate-500">
                  Target Amount (₱)
                  <OptionalTag />
                </label>
                <FieldHint>Tracks progress & goal ETA</FieldHint>
              </div>
              <input
                type="number"
                inputMode="decimal"
                placeholder="e.g., 5000"
                value={bktTarget}
                onChange={(e) => setBktTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-bold tabular-nums focus:bg-white"
              />
            </div>
            <button
              type="submit"
              className={`w-full rounded-2xl py-3 text-sm font-bold text-white ${
                bktType === 'SHARED_POT' ? 'bg-violet-600' : 'bg-indigo-600'
              }`}
            >
              Create Bucket
            </button>
          </form>
        </div>
      )}

      {(modal === 'TRANSFER_BUCKET' || modal === 'TRANSFER_ACCOUNT') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleTransferSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {modal === 'TRANSFER_BUCKET'
                  ? 'Move Between Buckets'
                  : 'Cash-In / Move Between Wallets'}
              </h3>
              <button type="button" onClick={() => setModal(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  From
                  <RequiredMark />
                </label>
                <select
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  {(modal === 'TRANSFER_BUCKET' ? state.buckets : state.accounts).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} ({fmt(x.current_balance_cents, { omitDecimalsIfZero: true })})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  To
                  <RequiredMark />
                </label>
                <select
                  value={toId}
                  onChange={(e) => setToId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  {(modal === 'TRANSFER_BUCKET' ? state.buckets : state.accounts).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} ({fmt(x.current_balance_cents, { omitDecimalsIfZero: true })})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Amount (₱)
                  <RequiredMark />
                </label>
                <FieldHint>Does not count as daily spend</FieldHint>
              </div>
              <input
                type="number"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-lg font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Note
                <OptionalTag />
              </label>
              <input
                type="text"
                placeholder="Add a short note"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs focus:bg-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white"
            >
              Confirm Transfer
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
