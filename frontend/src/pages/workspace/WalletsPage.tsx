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
  getCurrencySymbol,
  isColorThemeDark,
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
import {
  AppIcon,
  CustomSelect,
  OptionalTag,
  RequiredMark,
  SharedPotDetailSheet,
} from '../../components';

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
  const [accBalance, setAccBalance] = useState('');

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

  const isDarkTheme = isColorThemeDark(state.colorTheme);
  const sym = getCurrencySymbol(state.currencyCode);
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
    const boostCents = 8000;
    const tx = await transferBetweenBuckets({
      fromBucketId: personalBucket.id,
      toBucketId: goal.id,
      amountCents: boostCents,
      note: `Quick boost → ${goal.name}`,
    });
    showToast({
      message: `Boosted ${goal.name} (+${fmt(boostCents)})!`,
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
    setAccBalance('');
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
      color: bktType === 'SHARED_POT' ? '#F59E0B' : '#10B981',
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
          message: `Moved ${fmt(amountCents)} between goals`,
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

  const modalInputStyle = {
    backgroundColor: 'var(--ws-surface)',
    borderColor: 'var(--ws-border)',
    color: 'var(--ws-text)',
  };

  return (
    <div className="space-y-4">
      {/* Header Row matching Overview */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            {modules.showSharedPots ? 'Wallets & Pots' : 'Wallets & Goals'}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Manage your cash, e-wallets, savings goals{modules.showSharedPots ? ', and shared group pots' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            style={{
              backgroundColor: 'var(--ws-accent-soft)',
              color: 'var(--ws-accent-text)',
            }}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {safeToSpend.ledgerDiscrepancyCents === 0 ? 'Balanced' : 'Check balance'}
          </span>

          <button
            type="button"
            onClick={() => setModal('NEW_ACCOUNT')}
            style={{
              backgroundColor: 'var(--ws-accent)',
              color: isDarkTheme ? '#09090B' : '#FFFFFF',
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Wallet
          </button>

          <button
            type="button"
            onClick={() => {
              setBktType(sectionTab === 'SHARED' ? 'SHARED_POT' : 'SAVINGS_GOAL');
              setModal('NEW_BUCKET');
            }}
            style={{
              backgroundColor: 'var(--ws-primary)',
              color: 'var(--ws-primary-fg)',
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {sectionTab === 'SHARED' ? 'New Shared Pot' : 'New Goal'}
          </button>
        </div>
      </div>

      {/* Clean Pill Section Switcher */}
      {modules.showSharedPots && (
        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
          }}
          className="inline-flex rounded-full border p-1"
        >
          <button
            type="button"
            onClick={() => setSectionTab('GOALS')}
            style={
              sectionTab === 'GOALS'
                ? {
                    backgroundColor: 'var(--ws-surface)',
                    color: 'var(--ws-text)',
                  }
                : { color: 'var(--ws-text-muted)' }
            }
            className="rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer shadow-2xs"
          >
            Wallets &amp; Goals ({personalAndGoals.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('SHARED')}
            style={
              sectionTab === 'SHARED'
                ? {
                    backgroundColor: 'var(--ws-surface)',
                    color: 'var(--ws-text)',
                  }
                : { color: 'var(--ws-text-muted)' }
            }
            className="rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer"
          >
            Shared Pots ({sharedPots.length})
          </button>
        </div>
      )}

      {!modules.showSharedPots || sectionTab === 'GOALS' ? (
        <div className="space-y-4">
          {/* Wallets Bento Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="rounded-2xl border p-5 shadow-2xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                  Your Wallets
                </h2>
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--ws-text-muted)' }}
                >
                  · Total {fmt(safeToSpend.liquidCashCents)}
                </span>
              </div>

              {state.accounts.length >= 2 && (
                <button
                  type="button"
                  onClick={openAccountTransfer}
                  style={{
                    borderColor: 'var(--ws-border)',
                    color: 'var(--ws-text)',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold hover:opacity-80 transition cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                  Transfer between wallets
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {state.accounts.map((acc, idx) => {
                const isPrimary = idx === 0;
                return (
                  <div
                    key={acc.id}
                    style={
                      isPrimary
                        ? {
                            backgroundColor: 'var(--ws-primary)',
                            color: 'var(--ws-primary-fg)',
                          }
                        : {
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }
                    }
                    className={`rounded-xl p-4 flex flex-col justify-between gap-3 ${
                      isPrimary ? '' : 'border'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium opacity-75 truncate">{acc.name}</span>
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0"
                        style={
                          isPrimary
                            ? { backgroundColor: 'rgba(255,255,255,0.14)' }
                            : {
                                backgroundColor: 'var(--ws-surface)',
                                color: 'var(--ws-text-muted)',
                              }
                        }
                      >
                        {acc.account_type === 'EWALLET' ? 'E-Wallet' : acc.account_type}
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div className="text-2xl font-bold tabular-nums leading-none">
                        {fmt(acc.current_balance_cents)}
                      </div>
                      {acc.is_default && (
                        <span
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--ws-accent)' }}
                        >
                          Primary
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setModal('NEW_ACCOUNT')}
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="rounded-xl border border-dashed p-4 min-h-[104px] flex flex-col items-center justify-center gap-1.5 text-xs font-medium hover:opacity-85 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                <span>Add Cash, E-Wallet, or Bank</span>
              </button>
            </div>
          </section>

          {/* Goals & Buckets Bento Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="rounded-2xl border p-5 shadow-2xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                  Spending &amp; Savings Goals
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {state.buckets.length >= 2 && (
                  <button
                    type="button"
                    onClick={openBucketTransfer}
                    style={{
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text)',
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold hover:opacity-80 transition cursor-pointer"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                    Move money
                  </button>
                )}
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
                const coffeeDaysSaved = eta ? simulateBoostEtaDaysSaved(eta, 8000) : 0;

                return (
                  <div
                    key={bkt.id}
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          style={{
                            backgroundColor: 'var(--ws-accent-soft)',
                            color: 'var(--ws-accent)',
                          }}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        >
                          <AppIcon name={bkt.icon} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="truncate text-sm font-semibold"
                              style={{ color: 'var(--ws-text)' }}
                            >
                              {bkt.name}
                            </span>
                            {bkt.is_locked && (
                              <Lock
                                className="h-3 w-3 shrink-0"
                                style={{ color: 'var(--ws-text-muted)' }}
                              />
                            )}
                          </div>
                          <div className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                            {bkt.bucket_type === 'PERSONAL_SPENDING'
                              ? 'Available for everyday spending'
                              : bkt.target_amount_cents
                                ? `Target: ${fmt(bkt.target_amount_cents, { omitDecimalsIfZero: true })}`
                                : 'Protected savings reserve'}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className="text-base font-bold tabular-nums"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {fmt(bkt.current_balance_cents)}
                        </div>
                        {eta && (
                          <div
                            className="text-[11px] font-semibold"
                            style={{ color: 'var(--ws-accent)' }}
                          >
                            {eta.etaSource === 'REACHED'
                              ? 'Goal reached'
                              : eta.etaDays !== null && eta.etaDateKey
                                ? `~${eta.etaDays}d · ${formatShortDate(eta.etaDateKey)}`
                                : `${eta.progressPercent}% funded`}
                          </div>
                        )}
                      </div>
                    </div>

                    {eta && bkt.target_amount_cents && (
                      <div className="space-y-2.5">
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--ws-surface)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.min(100, eta.progressPercent)}%`,
                              backgroundColor: 'var(--ws-accent)',
                            }}
                          />
                        </div>

                        {eta.etaSource !== 'REACHED' && (
                          <div
                            style={{
                              backgroundColor: 'var(--ws-surface)',
                              borderColor: 'var(--ws-border)',
                            }}
                            className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                          >
                            <span className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                              {coffeeDaysSaved > 0
                                ? `Skip ${fmt(8000, { omitDecimalsIfZero: true })} treat → finish ${coffeeDaysSaved}d faster`
                                : `Quick-save ${fmt(8000, { omitDecimalsIfZero: true })} into ${bkt.name}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSkipCoffeeBoost(bkt)}
                              style={{
                                backgroundColor: 'var(--ws-accent-soft)',
                                color: 'var(--ws-accent-text)',
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold hover:opacity-85 transition cursor-pointer"
                            >
                              <Coffee className="h-3 w-3" />
                              +{sym}80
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
        </div>
      ) : (
        /* Shared Group Pots Bento Card */
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-5 shadow-2xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
                Shared Group Pots · {fmt(safeToSpend.sharedPotsCents)}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                Group funds stay completely separate from your personal balance. Click any pot to track members, receipts, and share links.
              </p>
            </div>
          </div>

          {sharedPots.length === 0 ? (
            <div
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
              }}
              className="rounded-xl border border-dashed py-10 px-4 text-center space-y-3"
            >
              <p className="text-sm font-medium" style={{ color: 'var(--ws-text)' }}>
                No Shared Group Pots yet
              </p>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--ws-text-muted)' }}>
                Create one for group trips, shared household bills, events, or class collections.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBktType('SHARED_POT');
                  setModal('NEW_BUCKET');
                }}
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Shared Pot
              </button>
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
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="w-full rounded-xl border p-4 text-left transition hover:opacity-90 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={{
                          backgroundColor: 'var(--ws-accent-soft)',
                          color: 'var(--ws-accent)',
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      >
                        <Users className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <div
                          className="truncate text-sm font-semibold"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {pot.name}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                          {members.length > 0
                            ? `${paidCount}/${members.length} members paid`
                            : 'Open to add members & receipts'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div
                          className="text-base font-bold tabular-nums"
                          style={{ color: 'var(--ws-text)' }}
                        >
                          {fmt(pot.current_balance_cents)}
                        </div>
                        {pot.target_amount_cents && (
                          <div
                            className="text-[11px] tabular-nums"
                            style={{ color: 'var(--ws-text-muted)' }}
                          >
                            of {fmt(pot.target_amount_cents, { omitDecimalsIfZero: true })}
                          </div>
                        )}
                      </div>
                      <ChevronRight
                        className="h-4 w-4"
                        style={{ color: 'var(--ws-text-muted)' }}
                      />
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

      {/* Add Wallet Modal */}
      {modal === 'NEW_ACCOUNT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleCreateAccount}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-normal tracking-tight">Add Wallet</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-80 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Wallet Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Cash, GCash, Maya, Bank"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Wallet Type
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={accType}
                  onChange={(v) => setAccType(v as AccountType)}
                  options={[
                    { value: 'EWALLET', label: 'E-Wallet' },
                    { value: 'CASH', label: 'Physical Cash' },
                    { value: 'BANK', label: 'Bank / ATM' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                  Starting Balance ({sym})
                  <OptionalTag />
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                  style={modalInputStyle}
                  className="w-full rounded-xl border px-3.5 py-2 text-sm font-bold tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              Add Wallet
            </button>
          </form>
        </div>
      )}

      {/* Create Goal / Pot Modal */}
      {modal === 'NEW_BUCKET' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleCreateBucket}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-normal tracking-tight">New Goal or Pot</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-80 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { v: 'SAVINGS_GOAL', l: 'Savings Goal' },
                  { v: 'DEBT_PAYOFF', l: 'Debt Payoff' },
                  { v: 'SHARED_POT', l: 'Shared Pot' },
                ] as const
              ).map((opt) => {
                const active = bktType === opt.v;
                return (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setBktType(opt.v)}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--ws-accent)',
                            borderColor: 'var(--ws-accent)',
                            color: isDarkTheme ? '#09090B' : '#FFFFFF',
                          }
                        : {
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }
                    }
                    className="rounded-xl border py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    {opt.l}
                  </button>
                );
              })}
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
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text)',
                    }}
                    className="rounded-full border px-3 py-1 text-[11px] font-medium hover:opacity-85 transition cursor-pointer"
                  >
                    + {tpl.name}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1">
                Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder={
                  bktType === 'SHARED_POT'
                    ? 'e.g., Weekend Trip, Shared Utilities, Event Fund'
                    : 'e.g., Emergency Fund, Travel, Laptop'
                }
                value={bktName}
                onChange={(e) => setBktName(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                Target Amount ({sym})
                <OptionalTag />
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={bktTarget}
                onChange={(e) => setBktTarget(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              Create
            </button>
          </form>
        </div>
      )}

      {/* Transfer Modal */}
      {(modal === 'TRANSFER_BUCKET' || modal === 'TRANSFER_ACCOUNT') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleTransferSubmit}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-normal tracking-tight">
                {modal === 'TRANSFER_BUCKET'
                  ? 'Move Between Goals'
                  : 'Move Between Wallets'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-80 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  From
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={fromId}
                  onChange={setFromId}
                  options={(modal === 'TRANSFER_BUCKET' ? state.buckets : state.accounts).map((x) => ({
                    value: x.id,
                    label: `${x.name} (${fmt(x.current_balance_cents, { omitDecimalsIfZero: true })})`,
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  To
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={toId}
                  onChange={setToId}
                  options={(modal === 'TRANSFER_BUCKET' ? state.buckets : state.accounts).map((x) => ({
                    value: x.id,
                    label: `${x.name} (${fmt(x.current_balance_cents, { omitDecimalsIfZero: true })})`,
                  }))}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Amount ({sym})
                <RequiredMark />
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                required
                placeholder="0.00"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-lg font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                Note
                <OptionalTag />
              </label>
              <input
                type="text"
                placeholder="Add a short note"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              Confirm Transfer
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
