import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileSpreadsheet,
  Image as ImageIcon,
  Link2,
  Link2Off,
  Plus,
  Printer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiCreateShareLink, apiRevokeShareLink, isApiConfigured } from '../../api';
import {
  formatPHP,
  pesosToCents,
  toLocalDateKey,
  type Account,
  type Bucket,
  type Category,
  type SharedPotContributor,
  type Transaction,
} from '../../core';
import {
  addSharedPotContributor,
  buildSharedPotCsv,
  deleteSharedPotContributor,
  deleteTransaction,
  getAuthToken,
  logExpense,
  openPrintableSharedPotReport,
  recordContributorPayment,
  resolveReceiptUrl,
  saveCompressedReceipt,
  setBucketShareToken,
  syncNow,
  uploadReceiptIfOnline,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { CustomSelect } from '../ui/CustomSelect';
import { OptionalTag, RequiredMark } from '../ui/FieldLabel';

interface SharedPotDetailSheetProps {
  pot: Bucket;
  onClose: () => void;
  custodianName: string;
  accounts: Account[];
  categories: Category[];
  contributors: SharedPotContributor[];
  transactions: Transaction[];
  defaultAccountId: string;
}

export function SharedPotDetailSheet({
  pot,
  onClose,
  custodianName,
  accounts,
  categories,
  contributors,
  transactions,
  defaultAccountId,
}: SharedPotDetailSheetProps) {
  const { showToast } = useToast();
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'MEMBERS' | 'EXPENSES'>('MEMBERS');
  const [accountId, setAccountId] = useState(defaultAccountId);

  // Add member form
  const [memberName, setMemberName] = useState('');
  const [memberExpected, setMemberExpected] = useState('200');

  // Log group expense form
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expCatId, setExpCatId] = useState(
    categories.find((c) => c.name.toLowerCase().includes('print'))?.id ??
      categories[0]?.id ??
      ''
  );
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  // Receipt lightbox
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);

  const potContributors = useMemo(
    () => contributors.filter((c) => c.bucket_id === pot.id),
    [contributors, pot.id]
  );

  const potTransactions = useMemo(
    () => transactions.filter((t) => t.bucket_id === pot.id),
    [transactions, pot.id]
  );

  const totalCollected = potTransactions
    .filter((t) => t.transaction_type === 'INCOME')
    .reduce((s, t) => s + t.amount_cents, 0);

  const totalSpent = potTransactions
    .filter((t) => t.transaction_type === 'EXPENSE')
    .reduce((s, t) => s + t.amount_cents, 0);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const expectedCents = pesosToCents(memberExpected);
    if (!memberName.trim() || expectedCents <= 0) return;
    await addSharedPotContributor({
      bucketId: pot.id,
      memberName,
      expectedCents,
    });
    showToast({ message: `Added ${memberName} to ${pot.name}`, tone: 'success' });
    setMemberName('');
  };

  const handleCollectMember = async (c: SharedPotContributor) => {
    const remaining = Math.max(0, c.expected_cents - c.paid_cents);
    const amount = remaining > 0 ? remaining : c.expected_cents;
    if (amount <= 0) return;
    await recordContributorPayment({
      contributorId: c.id,
      amountCents: amount,
      accountId: accountId || defaultAccountId,
    });
    showToast({
      message: `Collected ${formatPHP(amount)} from ${c.member_name}`,
      tone: 'success',
    });
  };

  const handleLogPotExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = pesosToCents(expAmount);
    if (cents <= 0) return;
    setBusy(true);
    try {
      let receiptLocalId: string | null = null;
      let receiptRemoteUrl: string | null = null;
      if (receiptFile) {
        receiptLocalId = await saveCompressedReceipt(receiptFile);
        receiptRemoteUrl = await uploadReceiptIfOnline(receiptLocalId);
      }
      await logExpense({
        amountCents: cents,
        categoryId: expCatId || categories[0]?.id || '',
        accountId: accountId || defaultAccountId,
        bucketId: pot.id,
        note: expNote.trim() || `${pot.name} expense`,
        receiptLocalId,
        receiptRemoteUrl,
      });
      showToast({
        message: `Logged group expense (${formatPHP(cents)})`,
        tone: 'success',
      });
      setExpAmount('');
      setExpNote('');
      setReceiptFile(null);
      if (receiptInputRef.current) receiptInputRef.current.value = '';
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to log group expense.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildSharedPotCsv({
      pot,
      contributors: potContributors,
      transactions: potTransactions,
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pot.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ message: 'Shared pot CSV exported', tone: 'success' });
  };

  const handleExportPdf = async () => {
    const ok = await openPrintableSharedPotReport({
      pot,
      contributors: potContributors,
      transactions: potTransactions,
      custodianName,
    });
    if (!ok) {
      showToast({
        message: 'Allow pop-ups to open the printable PDF ledger.',
        tone: 'error',
      });
    }
  };

  const handleCopyShareLink = async () => {
    if (!isApiConfigured()) {
      showToast({
        message: 'Connect the Laravel backend to generate live shareable links.',
        tone: 'info',
      });
      return;
    }

    const token = await getAuthToken();
    if (!token) {
      showToast({
        message: 'Sign in while online to create a shareable group pot link.',
        tone: 'info',
      });
      return;
    }

    setBusy(true);
    try {
      await syncNow();
      const res = await apiCreateShareLink(token, pot.id);
      await setBucketShareToken(pot.id, res.share_token);
      const fullUrl = `${window.location.origin}${res.share_path}`;
      try {
        await navigator.clipboard.writeText(fullUrl);
        showToast({ message: 'Read-only share link copied to clipboard!', tone: 'success' });
      } catch {
        showToast({ message: `Share link ready: ${fullUrl}`, tone: 'success' });
      }
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not create share link.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeShareLink = async () => {
    if (!isApiConfigured()) return;
    const token = await getAuthToken();
    if (!token) return;

    setBusy(true);
    try {
      await apiRevokeShareLink(token, pot.id);
      await setBucketShareToken(pot.id, null);
      showToast({ message: 'Public share link turned off.', tone: 'info' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not turn off share link.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleViewReceipt = async (tx: Transaction) => {
    const url = await resolveReceiptUrl(tx);
    if (url) setPreviewReceiptUrl(url);
    else showToast({ message: 'Receipt image not available.', tone: 'error' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
          color: 'var(--ws-text)',
        }}
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border p-6 shadow-2xl space-y-4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <span
              style={{
                backgroundColor: 'var(--ws-accent-soft)',
                color: 'var(--ws-accent-text)',
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
            >
              <Users className="h-3 w-3" />
              Shared Group Pot
            </span>
            <h2 className="mt-1 text-xl font-normal tracking-tight" style={{ color: 'var(--ws-text)' }}>
              {pot.name}
            </h2>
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

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div
            style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
            className="rounded-xl border p-3"
          >
            <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>Collected</div>
            <div className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--ws-accent)' }}>
              {formatPHP(totalCollected, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div
            style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
            className="rounded-xl border p-3"
          >
            <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>Spent</div>
            <div className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--ws-text)' }}>
              {formatPHP(totalSpent, { omitDecimalsIfZero: true })}
            </div>
          </div>
          <div
            style={{ backgroundColor: 'var(--ws-surface-muted)', borderColor: 'var(--ws-border)' }}
            className="rounded-xl border p-3"
          >
            <div className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>Balance</div>
            <div className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--ws-text)' }}>
              {formatPHP(pot.current_balance_cents, { omitDecimalsIfZero: true })}
            </div>
          </div>
        </div>

        {/* Export Proof Strip */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            style={{ backgroundColor: 'var(--ws-primary)', color: 'var(--ws-primary-fg)' }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF Proof
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border py-2 text-xs font-semibold hover:opacity-80 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleCopyShareLink}
            style={{
              backgroundColor: 'var(--ws-accent-soft)',
              color: 'var(--ws-accent-text)',
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50"
          >
            <Link2 className="h-3.5 w-3.5" />
            {pot.share_token ? 'Copy Link' : 'Share Link'}
          </button>
        </div>

        {pot.share_token && (
          <div
            style={{
              backgroundColor: 'var(--ws-surface-muted)',
              borderColor: 'var(--ws-border)',
            }}
            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
          >
            <span style={{ color: 'var(--ws-text-muted)' }}>
              Public read-only link is currently active.
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRevokeShareLink()}
              className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Link2Off className="h-3 w-3" />
              Turn off link
            </button>
          </div>
        )}

        {/* Custody Wallet Selector */}
        {accounts.length > 1 && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
            <span className="font-semibold text-slate-600 shrink-0">Holding wallet:</span>
            <div className="w-44">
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
          </div>
        )}

        {/* Inner Tabs */}
        <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('MEMBERS')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'MEMBERS' ? 'bg-white text-violet-800 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Members ({potContributors.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('EXPENSES')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'EXPENSES' ? 'bg-white text-violet-800 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Ledger & Receipts ({potTransactions.length})
          </button>
        </div>

        {tab === 'MEMBERS' ? (
          <div className="space-y-3">
            {/* Add member form */}
            <form onSubmit={handleAddMember} className="space-y-1.5">
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-7">
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Member Name
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Jamie Cruz"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Share (₱)
                    <RequiredMark />
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    placeholder="200"
                    value={memberExpected}
                    onChange={(e) => setMemberExpected(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="col-span-2 inline-flex h-[34px] items-center justify-center rounded-xl bg-violet-600 px-3 text-white hover:bg-violet-700"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </form>

            {potContributors.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Add members above to track who paid their share.
              </p>
            ) : (
              <div className="space-y-2">
                {potContributors.map((c) => {
                  const isPaid = c.status === 'PAID';
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-slate-900">
                            {c.member_name}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              isPaid
                                ? 'bg-emerald-100 text-emerald-700'
                                : c.status === 'PARTIAL'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          Paid {formatPHP(c.paid_cents, { omitDecimalsIfZero: true })} of{' '}
                          {formatPHP(c.expected_cents, { omitDecimalsIfZero: true })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => handleCollectMember(c)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3 w-3" />
                            Collect
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteSharedPotContributor(c.id)}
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
          </div>
        ) : (
          <div className="space-y-4">
            {/* Log group expense with receipt photo */}
            <form
              onSubmit={handleLogPotExpense}
              className="rounded-2xl border border-violet-200 bg-violet-50/40 p-3 space-y-2.5"
            >
              <div className="text-xs font-bold text-violet-900">
                Log Group Expense
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-700 mb-1">
                    Amount (₱)
                    <RequiredMark />
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    placeholder="0.00"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-700 mb-1">
                    Category
                    <RequiredMark />
                  </label>
                  <CustomSelect
                    size="sm"
                    value={expCatId}
                    onChange={setExpCatId}
                    options={categories.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-700 mb-1">
                  Description
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Resort deposit, group dinner, supplies"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => receiptInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>
                    {receiptFile ? `Attached: ${receiptFile.name.slice(0, 14)}…` : 'Receipt Photo'}
                  </span>
                  {!receiptFile && <OptionalTag />}
                </button>
                <input
                  ref={receiptInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Record'}
                </button>
              </div>
            </form>

            {/* Group transactions */}
            <div className="space-y-2">
              {potTransactions.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-4">
                  No collections or expenses logged in this pot yet.
                </p>
              ) : (
                potTransactions.map((tx) => {
                  const isInc = tx.transaction_type === 'INCOME';
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {tx.note || tx.transaction_type}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span>{toLocalDateKey(tx.occurred_at)}</span>
                          {(tx.receipt_local_id || tx.receipt_remote_url) && (
                            <button
                              type="button"
                              onClick={() => handleViewReceipt(tx)}
                              className="inline-flex items-center gap-1 font-bold text-violet-700 hover:underline"
                            >
                              <ImageIcon className="h-3 w-3" />
                              Receipt
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-extrabold tabular-nums ${
                            isInc ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isInc ? '+' : '-'}
                          {formatPHP(tx.amount_cents)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteTransaction(tx.id);
                            showToast({ message: 'Entry removed', tone: 'info' });
                          }}
                          className="p-1 text-slate-300 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Receipt Lightbox */}
      {previewReceiptUrl && (
        <div
          onClick={() => setPreviewReceiptUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4"
        >
          <div className="max-w-[400px] space-y-2 text-center">
            <img
              src={previewReceiptUrl}
              alt="Receipt proof"
              loading="lazy"
              decoding="async"
              className="max-h-[75dvh] rounded-2xl border border-white/20 shadow-2xl"
            />
            <p className="text-xs font-semibold text-white/80">Tap anywhere to close</p>
          </div>
        </div>
      )}
    </div>
  );
}
