import { useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Banknote,
  CheckCircle2,
  ChevronRight,
  Coffee,
  Lock,
  Pencil,
  Plus,
  Tag,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATEGORY_DOMAIN_LABELS,
  GOAL_TEMPLATES,
  centsToInputString,
  computeGoalEta,
  formatShortDate,
  getCurrencySymbol,
  isColorThemeDark,
  pesosToCents,
  simulateBoostEtaDaysSaved,
  type Account,
  type AccountType,
  type Bucket,
  type BucketType,
  type Category,
  type CategoryDomain,
  type FinancialNature,
} from '../../core';
import {
  addDefaultIncomeCategories,
  archiveEntity,
  createAccount,
  createBucket,
  createCategory,
  deleteAccount,
  deleteCategory,
  deleteTransaction,
  transferBetweenAccounts,
  transferBetweenBuckets,
  updateAccount,
  updateCategory,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import {
  AppIcon,
  ConfirmDialog,
  CustomSelect,
  CustomSwitch,
  OptionalTag,
  PICKABLE_ICONS,
  RequiredMark,
  SharedPotDetailSheet,
} from '../../components';

interface WalletsPageProps {
  state: AllocatState;
}

const FINANCIAL_NATURE_LABELS: Record<FinancialNature, string> = {
  ESSENTIAL: 'Essential',
  DISCRETIONARY: 'Discretionary',
  ACADEMIC: 'Work / Study',
  OBLIGATION: 'Fixed Bill',
  CONTINGENCY: 'Buffer / Misc',
  INCOME: 'Income',
};

export function WalletsPage({ state }: WalletsPageProps) {
  const { showToast } = useToast();
  const [sectionTab, setSectionTab] = useState<'GOALS' | 'CATEGORIES' | 'SHARED'>('GOALS');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<
    'ALL' | Exclude<CategoryDomain, 'INCOME'>
  >('ALL');
  const [activePot, setActivePot] = useState<Bucket | null>(null);
  const [modal, setModal] = useState<
    | null
    | 'NEW_ACCOUNT'
    | 'EDIT_ACCOUNT'
    | 'NEW_BUCKET'
    | 'NEW_CATEGORY'
    | 'EDIT_CATEGORY'
    | 'TRANSFER_BUCKET'
    | 'TRANSFER_ACCOUNT'
  >(null);

  // Account form (add / edit)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('EWALLET');
  const [accBalance, setAccBalance] = useState('');
  const [accIsDefault, setAccIsDefault] = useState(false);

  // Category form (add / edit)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catDomain, setCatDomain] = useState<CategoryDomain>('PERSONAL_DISCRETIONARY');
  const [catNature, setCatNature] = useState<FinancialNature>('DISCRETIONARY');
  const [catIcon, setCatIcon] = useState('Tag');

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<
    null | { kind: 'ACCOUNT'; item: Account } | { kind: 'CATEGORY'; item: Category }
  >(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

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
  const incomeCategories = state.categories.filter((c) => c.domain === 'INCOME');
  const expenseCategories = state.categories.filter((c) => c.domain !== 'INCOME');
  const filteredExpenseCategories =
    expenseCategoryFilter === 'ALL'
      ? expenseCategories
      : expenseCategories.filter((c) => c.domain === expenseCategoryFilter);
  const liveActivePot = activePot
    ? state.buckets.find((b) => b.id === activePot.id) ?? null
    : null;

  const openNewAccount = () => {
    setEditingAccount(null);
    setAccName('');
    setAccType('EWALLET');
    setAccBalance('');
    setAccIsDefault(false);
    setModal('NEW_ACCOUNT');
  };

  const openEditAccount = (acc: Account) => {
    setEditingAccount(acc);
    setAccName(acc.name);
    setAccType(acc.account_type);
    setAccBalance(centsToInputString(acc.current_balance_cents));
    setAccIsDefault(acc.is_default);
    setModal('EDIT_ACCOUNT');
  };

  const openNewCategory = (kind: 'EXPENSE' | 'INCOME' = 'EXPENSE') => {
    setEditingCategory(null);
    setCatName('');
    if (kind === 'INCOME') {
      setCatDomain('INCOME');
      setCatNature('INCOME');
      setCatIcon('Banknote');
    } else {
      const nextDomain: Exclude<CategoryDomain, 'INCOME'> =
        expenseCategoryFilter === 'ALL' ? 'PERSONAL_DISCRETIONARY' : expenseCategoryFilter;
      setCatDomain(nextDomain);
      setCatNature('DISCRETIONARY');
      setCatIcon('Tag');
    }
    setModal('NEW_CATEGORY');
  };

  const openEditCategory = (cat: Category) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatDomain(cat.domain);
    setCatNature(cat.financial_nature);
    setCatIcon(cat.icon || 'Tag');
    setModal('EDIT_CATEGORY');
  };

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
    showToast({ message: `Added wallet "${accName.trim()}"`, tone: 'success' });
    setAccName('');
    setAccBalance('');
    setModal(null);
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !accName.trim()) return;
    try {
      await updateAccount(editingAccount.id, {
        name: accName,
        accountType: accType,
        currentBalanceCents: Math.max(0, pesosToCents(accBalance)),
        isDefault: accIsDefault,
      });
      showToast({ message: `Updated wallet "${accName.trim()}"`, tone: 'success' });
      setEditingAccount(null);
      setModal(null);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not update wallet.',
        tone: 'error',
      });
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      if (modal === 'EDIT_CATEGORY' && editingCategory) {
        await updateCategory(editingCategory.id, {
          name: catName,
          domain: catDomain,
          financialNature: catNature,
          icon: catIcon,
        });
        showToast({ message: `Updated category "${catName.trim()}"`, tone: 'success' });
      } else {
        await createCategory({
          name: catName,
          domain: catDomain,
          financialNature: catNature,
          icon: catIcon,
          color: '#10B981',
        });
        showToast({ message: `Added category "${catName.trim()}"`, tone: 'success' });
      }
      setEditingCategory(null);
      setCatName('');
      setModal(null);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not save category.',
        tone: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.kind === 'ACCOUNT') {
        await deleteAccount(deleteTarget.item.id);
        showToast({ message: `Deleted wallet "${deleteTarget.item.name}"`, tone: 'info' });
      } else {
        await deleteCategory(deleteTarget.item.id);
        showToast({ message: `Deleted category "${deleteTarget.item.name}"`, tone: 'info' });
      }
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not delete item.',
        tone: 'error',
      });
    } finally {
      setDeleteBusy(false);
    }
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <h1
              className="text-2xl font-normal tracking-[-0.02em] leading-tight"
              style={{ color: 'var(--ws-text)' }}
            >
              {modules.showSharedPots ? 'Wallets & Pots' : 'Wallets & Categories'}
            </h1>
            <span
              style={{
                backgroundColor: 'var(--ws-accent-soft)',
                color: 'var(--ws-accent-text)',
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {safeToSpend.ledgerDiscrepancyCents === 0 ? 'Balanced' : 'Check balance'}
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Manage your wallets, spending categories, savings goals
            {modules.showSharedPots ? ', and shared pots' : ''}
          </p>
        </div>

        <div
          className={
            sectionTab === 'CATEGORIES'
              ? 'flex items-center gap-2 w-full sm:w-auto'
              : 'grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto'
          }
        >
          {sectionTab === 'CATEGORIES' ? (
            <button
              type="button"
              onClick={() => openNewCategory('EXPENSE')}
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 sm:py-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Category
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={openNewAccount}
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 sm:px-4 py-2 sm:py-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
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
                className="inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 sm:px-4 py-2 sm:py-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                {sectionTab === 'SHARED' ? 'New Shared Pot' : 'New Goal'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Clean Single-Row Pill Section Switcher (Wallets, Categories, and Shared Pots) */}
      <div
        style={{
          backgroundColor: 'var(--ws-surface-muted)',
          borderColor: 'var(--ws-border)',
        }}
        className={`w-full grid ${
          modules.showSharedPots ? 'grid-cols-3' : 'grid-cols-2'
        } sm:w-auto sm:inline-flex rounded-full border p-1 gap-1`}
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
          className={`rounded-full px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer ${
            sectionTab === 'GOALS' ? 'shadow-2xs' : ''
          }`}
        >
          <span className="sm:hidden">Wallets ({state.accounts.length})</span>
          <span className="hidden sm:inline">Wallets &amp; Goals ({state.accounts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('CATEGORIES')}
          style={
            sectionTab === 'CATEGORIES'
              ? {
                  backgroundColor: 'var(--ws-surface)',
                  color: 'var(--ws-text)',
                }
              : { color: 'var(--ws-text-muted)' }
          }
          className={`rounded-full px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer ${
            sectionTab === 'CATEGORIES' ? 'shadow-2xs' : ''
          }`}
        >
          Categories ({state.categories.length})
        </button>
        {modules.showSharedPots && (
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
            className={`rounded-full px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer ${
              sectionTab === 'SHARED' ? 'shadow-2xs' : ''
            }`}
          >
            <span className="sm:hidden">Pots ({sharedPots.length})</span>
            <span className="hidden sm:inline">Shared Pots ({sharedPots.length})</span>
          </button>
        )}
      </div>

      {sectionTab === 'GOALS' ? (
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
              {state.accounts.map((acc) => {
                const isPrimary = acc.id === defaultAccount.id;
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
                      <span className="text-xs font-medium opacity-80 truncate">{acc.name}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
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
                        <button
                          type="button"
                          onClick={() => openEditAccount(acc)}
                          aria-label={`Edit ${acc.name}`}
                          title="Edit wallet"
                          className="rounded-lg p-1 opacity-70 hover:opacity-100 transition cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {state.accounts.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await archiveEntity('accounts', acc.id);
                                  showToast({
                                    message: `Archived "${acc.name}" — restore anytime in Archive`,
                                    tone: 'info',
                                  });
                                } catch (err) {
                                  showToast({
                                    message:
                                      err instanceof Error ? err.message : 'Could not archive wallet.',
                                    tone: 'error',
                                  });
                                }
                              }}
                              aria-label={`Archive ${acc.name}`}
                              title="Archive wallet"
                              className="rounded-lg p-1 opacity-70 hover:opacity-100 transition cursor-pointer"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'ACCOUNT', item: acc })}
                              aria-label={`Move ${acc.name} to Trash`}
                              title="Move wallet to Trash"
                              className="rounded-lg p-1 opacity-70 hover:opacity-100 hover:text-rose-400 transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div className="text-2xl font-bold tabular-nums leading-none">
                        {fmt(acc.current_balance_cents)}
                      </div>
                      {isPrimary && (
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
                onClick={openNewAccount}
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--ws-accent)' }} />
                <h2 className="text-sm font-semibold truncate" style={{ color: 'var(--ws-text)' }}>
                  Spending &amp; Savings Goals
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {state.buckets.length >= 2 && (
                  <button
                    type="button"
                    onClick={openBucketTransfer}
                    style={{
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text)',
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap hover:opacity-80 transition cursor-pointer"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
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
      ) : sectionTab === 'CATEGORIES' ? (
        /* Separated Expense Categories & Income Categories Bento Cards */
        <div className="space-y-4">
          {/* Income Categories Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="rounded-2xl border p-5 shadow-2xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  className="inline-flex items-center gap-2 text-sm font-semibold"
                  style={{ color: 'var(--ws-text)' }}
                >
                  <Banknote className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                  Income Categories ({incomeCategories.length})
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                  Used when recording salary, allowance, freelance payouts, and other money coming in.
                </p>
              </div>

              {incomeCategories.length === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const added = await addDefaultIncomeCategories();
                    showToast({
                      message:
                        added > 0
                          ? `Added ${added} default income categories`
                          : 'Income categories already added',
                      tone: 'success',
                    });
                  }}
                  style={{
                    borderColor: 'var(--ws-border)',
                    backgroundColor: 'var(--ws-surface-muted)',
                    color: 'var(--ws-text)',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                  Add default income categories
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {incomeCategories.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    backgroundColor: 'var(--ws-surface-muted)',
                    borderColor: 'var(--ws-border)',
                  }}
                  className="rounded-xl border p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      style={{
                        backgroundColor: 'var(--ws-accent-soft)',
                        color: 'var(--ws-accent)',
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    >
                      <AppIcon name={cat.icon} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p
                        className="text-sm font-semibold truncate"
                        style={{ color: 'var(--ws-text)' }}
                      >
                        {cat.name}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--ws-text-muted)' }}>
                        Income
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      title="Edit income category"
                      style={{ color: 'var(--ws-text-muted)' }}
                      className="rounded-lg p-1.5 hover:opacity-100 opacity-75 transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'CATEGORY', item: cat })}
                      aria-label={`Delete ${cat.name}`}
                      title="Delete income category"
                      className="rounded-lg p-1.5 text-rose-500/75 hover:text-rose-500 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => openNewCategory('INCOME')}
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="rounded-xl border border-dashed p-4 min-h-[72px] flex items-center justify-center gap-2 text-xs font-semibold hover:opacity-85 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Add Income Category
              </button>
            </div>
          </section>

          {/* Expense Categories Card */}
          <section
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
            }}
            className="rounded-2xl border p-5 shadow-2xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  className="inline-flex items-center gap-2 text-sm font-semibold"
                  style={{ color: 'var(--ws-text)' }}
                >
                  <Tag className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                  Expense Categories ({filteredExpenseCategories.length})
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                  Used when recording daily spending, bills, and expenses.
                </p>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                }}
                className="flex flex-nowrap overflow-x-auto no-scrollbar max-w-full rounded-full border p-1 gap-0.5 sm:inline-flex"
              >
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'CAMPUS_ESSENTIALS', label: 'Core Essentials' },
                    { id: 'ACADEMIC_COSTS', label: 'Work & Study' },
                    { id: 'PERSONAL_DISCRETIONARY', label: 'Lifestyle' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setExpenseCategoryFilter(f.id)}
                    style={
                      expenseCategoryFilter === f.id
                        ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                        : { color: 'var(--ws-text-muted)' }
                    }
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      expenseCategoryFilter === f.id ? 'shadow-2xs' : ''
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredExpenseCategories.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    backgroundColor: 'var(--ws-surface-muted)',
                    borderColor: 'var(--ws-border)',
                  }}
                  className="rounded-xl border p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      style={{
                        backgroundColor: 'var(--ws-surface)',
                        color: 'var(--ws-accent)',
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    >
                      <AppIcon name={cat.icon} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p
                        className="text-sm font-semibold truncate"
                        style={{ color: 'var(--ws-text)' }}
                      >
                        {cat.name}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--ws-text-muted)' }}>
                        {CATEGORY_DOMAIN_LABELS[cat.domain]} ·{' '}
                        {FINANCIAL_NATURE_LABELS[cat.financial_nature]}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      title="Edit expense category"
                      style={{ color: 'var(--ws-text-muted)' }}
                      className="rounded-lg p-1.5 hover:opacity-100 opacity-75 transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'CATEGORY', item: cat })}
                      aria-label={`Delete ${cat.name}`}
                      title="Delete expense category"
                      className="rounded-lg p-1.5 text-rose-500/75 hover:text-rose-500 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => openNewCategory('EXPENSE')}
                style={{
                  borderColor: 'var(--ws-border)',
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="rounded-xl border border-dashed p-4 min-h-[72px] flex items-center justify-center gap-2 text-xs font-semibold hover:opacity-85 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Add Expense Category
              </button>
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

      {/* Edit Wallet Modal */}
      {modal === 'EDIT_ACCOUNT' && editingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleUpdateAccount}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Edit Wallet</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-75 cursor-pointer"
              >
                <X className="h-4 w-4" />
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
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Type
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={accType}
                  onChange={(v) => setAccType(v as AccountType)}
                  options={[
                    { value: 'CASH', label: 'Cash' },
                    { value: 'EWALLET', label: 'E-Wallet' },
                    { value: 'BANK', label: 'Bank' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Current Balance ({sym})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                  style={modalInputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--ws-surface-muted)',
                borderColor: 'var(--ws-border)',
              }}
              className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
            >
              <div>
                <p className="text-xs font-semibold">Primary wallet</p>
                <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                  Used as the default wallet when recording expenses or income
                </p>
              </div>
              <CustomSwitch
                checked={accIsDefault}
                onChange={setAccIsDefault}
                disabled={editingAccount.is_default}
              />
            </div>

            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ws-accent)',
                color: isDarkTheme ? '#09090B' : '#FFFFFF',
              }}
              className="w-full rounded-full py-2.5 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {(modal === 'NEW_CATEGORY' || modal === 'EDIT_CATEGORY') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleSaveCategory}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                {modal === 'EDIT_CATEGORY'
                  ? catDomain === 'INCOME'
                    ? 'Edit Income Category'
                    : 'Edit Expense Category'
                  : catDomain === 'INCOME'
                    ? 'Add Income Category'
                    : 'Add Expense Category'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-75 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Separate Expense vs Income toggle */}
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'EXPENSE', label: 'Expense Category' },
                  { id: 'INCOME', label: 'Income Category' },
                ] as const
              ).map((kind) => {
                const isSelected =
                  kind.id === 'INCOME' ? catDomain === 'INCOME' : catDomain !== 'INCOME';
                return (
                  <button
                    key={kind.id}
                    type="button"
                    onClick={() => {
                      if (kind.id === 'INCOME') {
                        setCatDomain('INCOME');
                        setCatNature('INCOME');
                        if (catIcon === 'Tag') setCatIcon('Banknote');
                      } else if (catDomain === 'INCOME') {
                        setCatDomain('PERSONAL_DISCRETIONARY');
                        setCatNature('DISCRETIONARY');
                        if (catIcon === 'Banknote') setCatIcon('Tag');
                      }
                    }}
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--ws-accent-soft)',
                            borderColor: 'var(--ws-accent)',
                            color: 'var(--ws-accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text-muted)',
                          }
                    }
                    className="rounded-xl border py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    {kind.label}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Category Name
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                placeholder={
                  catDomain === 'INCOME'
                    ? 'e.g., Salary, Allowance, Freelance, Gifts'
                    : 'e.g., Groceries, Subscriptions, Gym'
                }
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                style={modalInputStyle}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
            </div>

            {catDomain !== 'INCOME' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Group</label>
                  <CustomSelect
                    size="sm"
                    value={catDomain}
                    onChange={(v) => setCatDomain(v as CategoryDomain)}
                    options={[
                      { value: 'CAMPUS_ESSENTIALS', label: 'Core Essentials' },
                      { value: 'ACADEMIC_COSTS', label: 'Work & Study' },
                      { value: 'PERSONAL_DISCRETIONARY', label: 'Lifestyle' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Type</label>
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
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1.5">Icon</label>
              <div className="grid grid-cols-7 gap-1.5">
                {PICKABLE_ICONS.slice(0, 14).map((iconName) => {
                  const selected = catIcon === iconName;
                  return (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setCatIcon(iconName)}
                      style={
                        selected
                          ? {
                              backgroundColor: 'var(--ws-accent-soft)',
                              borderColor: 'var(--ws-accent)',
                              color: 'var(--ws-accent)',
                            }
                          : {
                              backgroundColor: 'var(--ws-surface-muted)',
                              borderColor: 'var(--ws-border)',
                              color: 'var(--ws-text-muted)',
                            }
                      }
                      className="flex h-9 items-center justify-center rounded-xl border transition cursor-pointer"
                    >
                      <AppIcon name={iconName} className="h-4 w-4" />
                    </button>
                  );
                })}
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
              {modal === 'EDIT_CATEGORY' ? 'Save Category' : 'Add Category'}
            </button>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        busy={deleteBusy}
        tone="danger"
        title={
          deleteTarget?.kind === 'ACCOUNT'
            ? `Delete "${deleteTarget.item.name}"?`
            : `Delete "${deleteTarget?.item.name ?? ''}"?`
        }
        description={
          deleteTarget?.kind === 'ACCOUNT'
            ? 'This moves the wallet to Trash so you can restore or permanently delete it anytime from Archive & Trash.'
            : 'This moves the category to Trash. You can restore or permanently delete it anytime from Archive & Trash.'
        }
        confirmLabel={deleteTarget?.kind === 'ACCOUNT' ? 'Move to Trash' : 'Move to Trash'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
