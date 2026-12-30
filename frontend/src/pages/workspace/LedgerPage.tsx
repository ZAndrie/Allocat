import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatShortDate,
  isColorThemeDark,
  toLocalDateKey,
  type ManagedRecordItem,
  type Transaction,
} from '../../core';
import {
  archiveEntity,
  archiveOldTransactions,
  deleteTransaction,
  emptyTrash,
  hardDeleteFromTrash,
  resolveReceiptUrl,
  restoreFromTrash,
  softDeleteEntity,
  unarchiveEntity,
  updateTransactionMeta,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import {
  AppIcon,
  ConfirmDialog,
  CustomDatePicker,
  CustomSelect,
  OptionalTag,
  RequiredMark,
} from '../../components';

interface LedgerPageProps {
  state: AllocatState;
}

type ViewMode = 'ACTIVE' | 'ARCHIVE' | 'TRASH';
type FilterTab = 'ALL' | 'PERSONAL' | 'SHARED' | 'INCOME' | 'TRANSFERS';
type RecordKindFilter = 'ALL' | 'transactions' | 'accounts' | 'buckets' | 'categories' | 'plan';

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

export function LedgerPage({ state }: LedgerPageProps) {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { fmt } = state;
  const isDarkTheme = isColorThemeDark(state.colorTheme);

  const initialTab = (() => {
    const t = (searchParams.get('tab') ?? '').toLowerCase();
    if (t === 'archive') return 'ARCHIVE';
    if (t === 'trash') return 'TRASH';
    return 'ACTIVE';
  })();

  const [viewMode, setViewMode] = useState<ViewMode>(initialTab);
  const [recordFilter, setRecordFilter] = useState<RecordKindFilter>('ALL');
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [page, setPage] = useState(1);
  const [hardDeleteTarget, setHardDeleteTarget] = useState<
    null | { mode: 'SINGLE'; item: ManagedRecordItem } | { mode: 'EMPTY_ALL' }
  >(null);
  const [hardDeleteBusy, setHardDeleteBusy] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setQuery(qParam);
      setPage(1);
    }
    const tParam = (searchParams.get('tab') ?? '').toLowerCase();
    if (tParam === 'archive') setViewMode('ARCHIVE');
    else if (tParam === 'trash') setViewMode('TRASH');
    else if (tParam === 'active') setViewMode('ACTIVE');
  }, [searchParams]);

  const switchViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    setRecordFilter('ALL');
    const next = new URLSearchParams(searchParams);
    if (mode === 'ACTIVE') next.delete('tab');
    else next.set('tab', mode.toLowerCase());
    setSearchParams(next, { replace: true });
  };

  const filterManagedList = (items: ManagedRecordItem[]) => {
    if (recordFilter === 'ALL') return items;
    if (recordFilter === 'plan') {
      return items.filter(
        (i) => i.entityType === 'fixed_obligations' || i.entityType === 'debts'
      );
    }
    return items.filter((i) => i.entityType === recordFilter);
  };

  const visibleArchive = useMemo(
    () => filterManagedList(state.archivedRecords),
    [state.archivedRecords, recordFilter]
  );
  const visibleTrash = useMemo(
    () => filterManagedList(state.trashedRecords),
    [state.trashedRecords, recordFilter]
  );

  const [pageSize, setPageSize] = useState<number>(20);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCatId, setEditCatId] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );
  const bucketMap = useMemo(
    () => new Map(state.buckets.map((b) => [b.id, b])),
    [state.buckets]
  );
  const accountMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.id, a])),
    [state.accounts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.transactions.filter((tx) => {
      if (filter === 'PERSONAL' && (tx.is_shared_pot || tx.transaction_type !== 'EXPENSE'))
        return false;
      if (filter === 'SHARED' && !tx.is_shared_pot) return false;
      if (filter === 'INCOME' && tx.transaction_type !== 'INCOME') return false;
      if (
        filter === 'TRANSFERS' &&
        tx.transaction_type !== 'BUCKET_TRANSFER' &&
        tx.transaction_type !== 'ACCOUNT_TRANSFER' &&
        tx.transaction_type !== 'SWEEP'
      )
        return false;

      if (!q) return true;
      const catName = tx.category_id ? (categoryMap.get(tx.category_id)?.name ?? '') : '';
      const bktName = tx.bucket_id ? (bucketMap.get(tx.bucket_id)?.name ?? '') : '';
      const hay = `${tx.note ?? ''} ${catName} ${bktName} ${tx.transaction_type}`.toLowerCase();
      return hay.includes(q);
    });
  }, [state.transactions, filter, query, categoryMap, bucketMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = useMemo(
    () => filtered.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize]
  );

  const visiblePageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [currentPage, totalPages]);

  const openEdit = async (tx: Transaction) => {
    setEditingTx(tx);
    setEditNote(tx.note ?? '');
    setEditDate(toLocalDateKey(tx.occurred_at));
    setEditCatId(tx.category_id ?? '');
    setReceiptUrl(null);
    if (tx.receipt_local_id || tx.receipt_remote_url) {
      const url = await resolveReceiptUrl(tx);
      setReceiptUrl(url);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const occurredAt =
      editDate === toLocalDateKey(editingTx.occurred_at)
        ? editingTx.occurred_at
        : new Date(`${editDate}T12:00:00`).toISOString();

    await updateTransactionMeta(editingTx.id, {
      note: editNote.trim() || null,
      categoryId:
        editingTx.transaction_type === 'EXPENSE' ? editCatId || null : editingTx.category_id,
      occurredAt,
    });
    showToast({ message: 'Transaction updated', tone: 'success' });
    setEditingTx(null);
  };

  const handleArchiveOld = async () => {
    const count = await archiveOldTransactions(90);
    showToast({
      message:
        count > 0
          ? `Archived ${count} transaction${count === 1 ? '' : 's'} older than 90 days`
          : 'No active transactions older than 90 days found.',
      tone: count > 0 ? 'success' : 'info',
    });
  };

  const handleConfirmHardDelete = async () => {
    if (!hardDeleteTarget) return;
    setHardDeleteBusy(true);
    try {
      if (hardDeleteTarget.mode === 'EMPTY_ALL') {
        const removed = await emptyTrash();
        showToast({
          message: `Permanently deleted ${removed} item${removed === 1 ? '' : 's'} from Trash`,
          tone: 'info',
        });
      } else {
        await hardDeleteFromTrash(hardDeleteTarget.item.entityType, hardDeleteTarget.item.id);
        showToast({
          message: `Permanently deleted "${hardDeleteTarget.item.title}"`,
          tone: 'info',
        });
      }
      setHardDeleteTarget(null);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Permanent delete failed.',
        tone: 'error',
      });
    } finally {
      setHardDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            {viewMode === 'ACTIVE'
              ? 'Transactions'
              : viewMode === 'ARCHIVE'
                ? 'Archive'
                : 'Trash'}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            {viewMode === 'ACTIVE'
              ? `${filtered.length} of ${state.transactions.length} entries · click any row to inspect, archive, or move to Trash`
              : viewMode === 'ARCHIVE'
                ? 'Old and completed records safely tucked away — restore anytime'
                : 'Soft-deleted items stay here until you restore or permanently delete them'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'ARCHIVE' && (
            <button
              type="button"
              onClick={() => void handleArchiveOld()}
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface)',
                color: 'var(--ws-text)',
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer"
            >
              <Archive className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
              Archive older than 90 days
            </button>
          )}

          {viewMode === 'TRASH' && state.trashedRecords.length > 0 && (
            <button
              type="button"
              onClick={() => setHardDeleteTarget({ mode: 'EMPTY_ALL' })}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Empty Trash ({state.trashedRecords.length})
            </button>
          )}
        </div>
      </div>

      {/* Primary View Switcher: Active Transactions · Archive · Trash */}
      <div
        style={{
          backgroundColor: 'var(--ws-surface-muted)',
          borderColor: 'var(--ws-border)',
        }}
        className="inline-flex flex-wrap rounded-full border p-1 gap-0.5"
      >
        {(
          [
            { id: 'ACTIVE', label: `Transactions (${state.transactions.length})` },
            { id: 'ARCHIVE', label: `Archive (${state.archivedRecords.length})` },
            { id: 'TRASH', label: `Trash (${state.trashedRecords.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchViewMode(t.id)}
            style={
              viewMode === t.id
                ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                : { color: 'var(--ws-text-muted)' }
            }
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              viewMode === t.id ? 'shadow-2xs' : ''
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {viewMode !== 'ACTIVE' ? (
        <section
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border p-5 shadow-2xs space-y-4"
        >
          {/* Entity kind filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'transactions', label: 'Transactions' },
                { id: 'accounts', label: 'Wallets' },
                { id: 'buckets', label: 'Goals & Pots' },
                { id: 'categories', label: 'Categories' },
                { id: 'plan', label: 'Bills & Debts' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRecordFilter(f.id)}
                style={
                  recordFilter === f.id
                    ? {
                        backgroundColor: 'var(--ws-primary)',
                        color: 'var(--ws-primary-fg)',
                      }
                    : {
                        backgroundColor: 'var(--ws-surface-muted)',
                        color: 'var(--ws-text-muted)',
                      }
                }
                className="rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer"
              >
                {f.label}
              </button>
            ))}
          </div>

          {(viewMode === 'ARCHIVE' ? visibleArchive : visibleTrash).length === 0 ? (
            <div
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
                color: 'var(--ws-text-muted)',
              }}
              className="rounded-xl border border-dashed py-12 px-4 text-center text-sm"
            >
              {viewMode === 'ARCHIVE'
                ? 'No archived records yet. Archive old transactions, wallets, or completed goals to keep your workspace clean.'
                : 'Trash is empty. Soft-deleted records appear here so you can restore or permanently delete them.'}
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
              {(viewMode === 'ARCHIVE' ? visibleArchive : visibleTrash).map((item) => (
                <div
                  key={`${item.entityType}:${item.id}`}
                  style={{ borderColor: 'var(--ws-border)' }}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-sm font-semibold truncate"
                        style={{ color: 'var(--ws-text)' }}
                      >
                        {item.title}
                      </span>
                      {item.amountCents !== null && (
                        <span
                          className="text-xs font-semibold tabular-nums"
                          style={{ color: 'var(--ws-accent-text)' }}
                        >
                          {fmt(item.amountCents)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                      {item.subtitle} · {viewMode === 'ARCHIVE' ? 'Archived' : 'Deleted'}{' '}
                      {formatShortDate(toLocalDateKey(item.timestamp))}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {viewMode === 'ARCHIVE' ? (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await unarchiveEntity(item.entityType, item.id);
                            showToast({ message: `Restored "${item.title}"`, tone: 'success' });
                          }}
                          style={{
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
                        >
                          <ArchiveRestore className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await softDeleteEntity(item.entityType, item.id);
                              showToast({ message: `Moved "${item.title}" to Trash`, tone: 'info' });
                            } catch (err) {
                              showToast({
                                message: err instanceof Error ? err.message : 'Could not move to Trash.',
                                tone: 'error',
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Trash
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await restoreFromTrash(item.entityType, item.id);
                            showToast({ message: `Restored "${item.title}"`, tone: 'success' });
                          }}
                          style={{
                            borderColor: 'var(--ws-border)',
                            color: 'var(--ws-text)',
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => setHardDeleteTarget({ mode: 'SINGLE', item })}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Forever
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>

      {/* Unified Filter & Search Card */}
      <div
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border p-3.5 shadow-2xs"
      >
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
            style={{ color: 'var(--ws-text-muted)' }}
          />
          <input
            type="search"
            placeholder="Search notes, categories, wallets..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            style={{
              backgroundColor: 'var(--ws-surface-muted)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full rounded-full border py-2 pl-9 pr-4 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'PERSONAL', label: 'Expenses' },
              { id: 'INCOME', label: 'Income' },
              { id: 'SHARED', label: 'Shared Pots' },
              { id: 'TRANSFERS', label: 'Transfers' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setPage(1);
                }}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--ws-primary)',
                        color: 'var(--ws-primary-fg)',
                      }
                    : {
                        backgroundColor: 'var(--ws-surface-muted)',
                        color: 'var(--ws-text-muted)',
                      }
                }
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer hover:opacity-90"
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Transactions Table Card */}
      {filtered.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
            color: 'var(--ws-text-muted)',
          }}
          className="rounded-2xl border border-dashed p-12 text-center text-sm"
        >
          No matching transactions found.
        </div>
      ) : (
        <div
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-2xl border shadow-2xs overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  style={{
                    borderColor: 'var(--ws-border)',
                    backgroundColor: 'var(--ws-surface-muted)',
                    color: 'var(--ws-text-muted)',
                  }}
                  className="border-b text-[11px] font-semibold uppercase tracking-wider"
                >
                  <th className="py-3 pl-5 pr-3">Date</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3 hidden sm:table-cell">Category</th>
                  <th className="py-3 px-3 hidden md:table-cell">Wallet &amp; Goal</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 pl-2 pr-5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y text-xs" style={{ borderColor: 'var(--ws-border)' }}>
                {paginated.map((tx) => {
                  const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                  const bkt = tx.bucket_id ? bucketMap.get(tx.bucket_id) : null;
                  const acc = tx.account_id ? accountMap.get(tx.account_id) : null;
                  const dateKey = toLocalDateKey(tx.occurred_at);
                  const isIncome = tx.transaction_type === 'INCOME';
                  const isExpense = tx.transaction_type === 'EXPENSE';

                  return (
                    <tr
                      key={tx.id}
                      onClick={() => openEdit(tx)}
                      style={{ borderColor: 'var(--ws-border)' }}
                      className="transition cursor-pointer hover:opacity-85"
                    >
                      <td
                        className="py-3 pl-5 pr-3 whitespace-nowrap font-medium"
                        style={{ color: 'var(--ws-text-muted)' }}
                      >
                        {dateKey === state.todayDateKey ? 'Today' : formatShortDate(dateKey)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            style={{
                              backgroundColor: isIncome
                                ? 'var(--ws-accent-soft)'
                                : 'var(--ws-surface-muted)',
                              color: isIncome ? 'var(--ws-accent)' : 'var(--ws-text-muted)',
                            }}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          >
                            <AppIcon
                              name={cat?.icon ?? (isIncome ? 'Banknote' : 'Wallet')}
                              className="h-4 w-4"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-semibold truncate max-w-[220px]"
                                style={{ color: 'var(--ws-text)' }}
                              >
                                {tx.note || cat?.name || tx.transaction_type}
                              </span>
                              {tx.is_shared_pot && (
                                <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600">
                                  Shared
                                </span>
                              )}
                              {(tx.receipt_local_id || tx.receipt_remote_url) && (
                                <ImageIcon
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: 'var(--ws-accent)' }}
                                />
                              )}
                            </div>
                            <div className="sm:hidden text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                              {cat?.name ?? tx.transaction_type}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td
                        className="py-3 px-3 hidden sm:table-cell"
                        style={{ color: 'var(--ws-text-muted)' }}
                      >
                        {cat?.name ?? tx.inflow_type ?? tx.transaction_type}
                      </td>
                      <td
                        className="py-3 px-3 hidden md:table-cell"
                        style={{ color: 'var(--ws-text-muted)' }}
                      >
                        {[bkt?.name, acc?.name].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td
                        className="py-3 px-3 text-right whitespace-nowrap font-bold tabular-nums"
                        style={{ color: isIncome ? 'var(--ws-accent)' : 'var(--ws-text)' }}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {fmt(tx.amount_cents)}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(tx);
                          }}
                          style={{ color: 'var(--ws-text-muted)' }}
                          className="inline-flex items-center justify-center rounded-lg p-1.5 hover:opacity-100 opacity-70 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div
            style={{
              borderColor: 'var(--ws-border)',
              backgroundColor: 'var(--ws-surface-muted)',
              color: 'var(--ws-text-muted)',
            }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t px-5 py-3 text-xs"
          >
            <div className="flex items-center gap-3">
              <span>
                Showing{' '}
                <strong style={{ color: 'var(--ws-text)' }}>
                  {startIndex + 1}–{Math.min(startIndex + pageSize, filtered.length)}
                </strong>{' '}
                of <strong style={{ color: 'var(--ws-text)' }}>{filtered.length}</strong>
              </span>
              <div className="inline-flex items-center gap-1.5">
                <span>Rows:</span>
                <div className="w-20">
                  <CustomSelect
                    size="sm"
                    value={String(pageSize)}
                    onChange={(v) => {
                      setPageSize(Number(v));
                      setPage(1);
                    }}
                    options={PAGE_SIZE_OPTIONS.map((size) => ({
                      value: String(size),
                      label: String(size),
                    }))}
                  />
                </div>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={{
                    borderColor: 'var(--ws-border)',
                    backgroundColor: 'var(--ws-surface)',
                    color: 'var(--ws-text)',
                  }}
                  className="inline-flex items-center gap-1 rounded-full border px-3 py-1 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>

                {visiblePageNumbers.map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    style={
                      pageNum === currentPage
                        ? {
                            backgroundColor: 'var(--ws-primary)',
                            color: 'var(--ws-primary-fg)',
                          }
                        : {
                            borderColor: 'var(--ws-border)',
                            backgroundColor: 'var(--ws-surface)',
                            color: 'var(--ws-text)',
                          }
                    }
                    className={`min-w-[30px] rounded-full px-2 py-1 font-semibold transition cursor-pointer ${
                      pageNum === currentPage ? '' : 'border'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  style={{
                    borderColor: 'var(--ws-border)',
                    backgroundColor: 'var(--ws-surface)',
                    color: 'var(--ws-text)',
                  }}
                  className="inline-flex items-center gap-1 rounded-full border px-3 py-1 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}

      {/* Edit Transaction Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleSaveEdit}
            style={{
              backgroundColor: 'var(--ws-surface)',
              borderColor: 'var(--ws-border)',
              color: 'var(--ws-text)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-normal tracking-tight">Edit Transaction</h3>
                <p className="text-xs tabular-nums" style={{ color: 'var(--ws-text-muted)' }}>
                  {editingTx.transaction_type} · {fmt(editingTx.amount_cents)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Date
                <RequiredMark />
              </label>
              <CustomDatePicker
                size="sm"
                value={editDate}
                onChange={setEditDate}
                quickPresets={[
                  { label: 'Today', daysFromToday: 0 },
                  { label: 'Yesterday', daysFromToday: -1 },
                ]}
              />
            </div>

            {editingTx.transaction_type === 'EXPENSE' && (
              <div>
                <label className="block text-xs font-medium mb-1">
                  Category
                  <RequiredMark />
                </label>
                <CustomSelect
                  size="sm"
                  value={editCatId}
                  onChange={setEditCatId}
                  options={state.categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                Note
                <OptionalTag />
              </label>
              <input
                type="text"
                placeholder="Add a short note"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                style={{
                  backgroundColor: 'var(--ws-surface)',
                  borderColor: 'var(--ws-border)',
                  color: 'var(--ws-text)',
                }}
                className="w-full rounded-xl border px-3.5 py-2 text-xs"
              />
            </div>

            {receiptUrl && (
              <div>
                <div className="text-xs font-medium mb-1" style={{ color: 'var(--ws-text-muted)' }}>
                  Attached Receipt
                </div>
                <img
                  src={receiptUrl}
                  alt="Receipt"
                  style={{ borderColor: 'var(--ws-border)' }}
                  className="max-h-48 w-full rounded-xl border object-contain"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                }}
                className="flex-1 rounded-full py-2.5 text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={async () => {
                  await archiveEntity('transactions', editingTx.id);
                  showToast({ message: 'Transaction moved to Archive', tone: 'info' });
                  setEditingTx(null);
                }}
                style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
                className="inline-flex items-center gap-1 rounded-full border px-3.5 py-2.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteTransaction(editingTx.id);
                  showToast({ message: 'Moved to Trash & balance restored', tone: 'info' });
                  setEditingTx(null);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 px-3.5 py-2.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Trash
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={hardDeleteTarget !== null}
        busy={hardDeleteBusy}
        tone="danger"
        title={
          hardDeleteTarget?.mode === 'EMPTY_ALL'
            ? 'Empty Trash permanently?'
            : `Delete "${hardDeleteTarget?.item.title ?? ''}" forever?`
        }
        description={
          hardDeleteTarget?.mode === 'EMPTY_ALL'
            ? 'This permanently deletes every item currently in Trash from both your device and cloud database. This cannot be undone.'
            : 'This permanently removes this record from both your device and cloud database. It cannot be restored afterward.'
        }
        confirmLabel={
          hardDeleteTarget?.mode === 'EMPTY_ALL' ? 'Empty Trash' : 'Delete Forever'
        }
        onCancel={() => setHardDeleteTarget(null)}
        onConfirm={() => void handleConfirmHardDelete()}
      />
    </div>
  );
}
