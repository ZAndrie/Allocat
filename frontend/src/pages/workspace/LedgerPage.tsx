import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatShortDate,
  toLocalDateKey,
  type Transaction,
} from '../../core';
import {
  deleteTransaction,
  resolveReceiptUrl,
  updateTransactionMeta,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { AppIcon, FieldHint, OptionalTag, RequiredMark } from '../../components';

interface LedgerPageProps {
  state: AllocatState;
}

type FilterTab = 'ALL' | 'PERSONAL' | 'SHARED' | 'INCOME' | 'TRANSFERS';

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

export function LedgerPage({ state }: LedgerPageProps) {
  const { showToast } = useToast();
  const { fmt } = state;
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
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

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Transaction Ledger
          </h1>
          <p className="text-sm text-slate-500">
            {filtered.length} of {state.transactions.length} entries shown · click any row to
            inspect, backdate, or edit
          </p>
        </div>
      </header>

      {/* Toolbar: Search + Filter Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            placeholder="Search notes, categories, buckets..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-xs font-medium text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'PERSONAL', label: 'Personal Expenses' },
              { id: 'SHARED', label: 'Shared Pots' },
              { id: 'INCOME', label: 'Inflows' },
              { id: 'TRANSFERS', label: 'Transfers & Sweeps' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Data Table + Responsive Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No matching transactions found.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-3">Date</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3 hidden sm:table-cell">Category / Type</th>
                  <th className="py-3 px-3 hidden md:table-cell">Bucket & Wallet</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 pl-2 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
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
                      className="hover:bg-slate-50/90 transition cursor-pointer"
                    >
                      <td className="py-3 pl-4 pr-3 whitespace-nowrap font-semibold text-slate-500">
                        {dateKey === state.todayDateKey ? 'Today' : formatShortDate(dateKey)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              tx.is_shared_pot
                                ? 'bg-violet-50 text-violet-700'
                                : isIncome
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : isExpense
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-indigo-50 text-indigo-700'
                            }`}
                          >
                            <AppIcon
                              name={cat?.icon ?? (isIncome ? 'Banknote' : 'Wallet')}
                              className="h-4 w-4"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 truncate max-w-[220px]">
                                {tx.note || cat?.name || tx.transaction_type}
                              </span>
                              {tx.is_shared_pot && (
                                <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-700">
                                  SHARED
                                </span>
                              )}
                              {(tx.receipt_local_id || tx.receipt_remote_url) && (
                                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                              )}
                            </div>
                            <div className="sm:hidden text-[11px] text-slate-400">
                              {cat?.name ?? tx.transaction_type}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden sm:table-cell text-slate-600 font-medium">
                        {cat?.name ?? tx.inflow_type ?? tx.transaction_type}
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-slate-500">
                        {[bkt?.name, acc?.name].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td
                        className={`py-3 px-3 text-right whitespace-nowrap font-extrabold tabular-nums ${
                          isIncome
                            ? 'text-emerald-700'
                            : isExpense
                              ? 'text-slate-900'
                              : 'text-indigo-700'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {fmt(tx.amount_cents)}
                      </td>
                      <td className="py-3 pl-2 pr-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(tx);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-3 text-slate-500">
              <span>
                Showing{' '}
                <strong className="text-slate-800">
                  {startIndex + 1}–{Math.min(startIndex + pageSize, filtered.length)}
                </strong>{' '}
                of <strong className="text-slate-800">{filtered.length}</strong> entries
              </span>
              <label className="inline-flex items-center gap-1.5">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>

                {visiblePageNumbers.map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    className={`min-w-[30px] rounded-lg px-2 py-1.5 font-semibold transition cursor-pointer ${
                      pageNum === currentPage
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Centered Edit / Backdate Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Transaction</h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  {editingTx.transaction_type} · {fmt(editingTx.amount_cents)}
                </p>
              </div>
              <button type="button" onClick={() => setEditingTx(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Occurred Date
                  <RequiredMark />
                </label>
                <FieldHint>Backdating keeps today’s limit safe</FieldHint>
              </div>
              <input
                type="date"
                required
                value={editDate}
                max={toLocalDateKey()}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              />
            </div>

            {editingTx.transaction_type === 'EXPENSE' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Category
                  <RequiredMark />
                </label>
                <select
                  value={editCatId}
                  onChange={(e) => setEditCatId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Note
                <OptionalTag />
              </label>
              <input
                type="text"
                placeholder="Add a short note"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs focus:bg-white"
              />
            </div>

            {receiptUrl && (
              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1">
                  Attached Receipt Proof
                </div>
                <img
                  src={receiptUrl}
                  alt="Attached receipt"
                  loading="lazy"
                  decoding="async"
                  className="max-h-52 w-full rounded-xl border border-slate-200 object-contain bg-slate-50"
                />
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await deleteTransaction(editingTx.id);
                  showToast({ message: 'Deleted & restored balance', tone: 'info' });
                  setEditingTx(null);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
