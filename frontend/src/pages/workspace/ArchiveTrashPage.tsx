import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, ArchiveRestore, RotateCcw, Trash2 } from 'lucide-react';
import {
  formatShortDate,
  toLocalDateKey,
  type ManagedRecordItem,
} from '../../core';
import {
  archiveOldTransactions,
  emptyTrash,
  hardDeleteFromTrash,
  restoreFromTrash,
  softDeleteEntity,
  unarchiveEntity,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../../components';

interface ArchiveTrashPageProps {
  state: AllocatState;
}

type TabMode = 'ARCHIVE' | 'TRASH';
type RecordKindFilter = 'ALL' | 'transactions' | 'accounts' | 'buckets' | 'categories' | 'plan';

export function ArchiveTrashPage({ state }: ArchiveTrashPageProps) {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { fmt } = state;

  const initialTab: TabMode =
    (searchParams.get('tab') ?? '').toLowerCase() === 'trash' ? 'TRASH' : 'ARCHIVE';

  const [tab, setTab] = useState<TabMode>(initialTab);
  const [recordFilter, setRecordFilter] = useState<RecordKindFilter>('ALL');
  const [hardDeleteTarget, setHardDeleteTarget] = useState<
    null | { mode: 'SINGLE'; item: ManagedRecordItem } | { mode: 'EMPTY_ALL' }
  >(null);
  const [hardDeleteBusy, setHardDeleteBusy] = useState(false);

  useEffect(() => {
    const t = (searchParams.get('tab') ?? '').toLowerCase();
    if (t === 'trash') setTab('TRASH');
    else if (t === 'archive') setTab('ARCHIVE');
  }, [searchParams]);

  const switchTab = (nextTab: TabMode) => {
    setTab(nextTab);
    setRecordFilter('ALL');
    setSearchParams({ tab: nextTab.toLowerCase() }, { replace: true });
  };

  const filterList = (items: ManagedRecordItem[]) => {
    if (recordFilter === 'ALL') return items;
    if (recordFilter === 'plan') {
      return items.filter(
        (i) => i.entityType === 'fixed_obligations' || i.entityType === 'debts'
      );
    }
    return items.filter((i) => i.entityType === recordFilter);
  };

  const visibleItems = useMemo(
    () => filterList(tab === 'ARCHIVE' ? state.archivedRecords : state.trashedRecords),
    [tab, state.archivedRecords, state.trashedRecords, recordFilter]
  );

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
          message: `Permanently removed ${removed} item${removed === 1 ? '' : 's'} from Trash`,
          tone: 'info',
        });
      } else {
        await hardDeleteFromTrash(hardDeleteTarget.item.entityType, hardDeleteTarget.item.id);
        showToast({
          message: `Permanently removed "${hardDeleteTarget.item.title}"`,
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-normal tracking-[-0.02em] leading-tight"
            style={{ color: 'var(--ws-text)' }}
          >
            {tab === 'ARCHIVE' ? 'Archive' : 'Trash'}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            {tab === 'ARCHIVE'
              ? 'Old and completed records safely tucked away — restore anytime'
              : 'Deleted items stay here until you restore or permanently remove them'}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {tab === 'ARCHIVE' && (
            <button
              type="button"
              onClick={() => void handleArchiveOld()}
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface)',
                color: 'var(--ws-text)',
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 py-2 sm:py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer whitespace-nowrap"
            >
              <Archive className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
              Archive older than 90 days
            </button>
          )}

          {tab === 'TRASH' && state.trashedRecords.length > 0 && (
            <button
              type="button"
              onClick={() => setHardDeleteTarget({ mode: 'EMPTY_ALL' })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 sm:py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              Empty Trash ({state.trashedRecords.length})
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Archive & Trash Switcher */}
      <div
        style={{
          backgroundColor: 'var(--ws-surface-muted)',
          borderColor: 'var(--ws-border)',
        }}
        className="w-full grid grid-cols-2 sm:w-auto sm:inline-flex rounded-full border p-1 gap-1"
      >
        <button
          type="button"
          onClick={() => switchTab('ARCHIVE')}
          style={
            tab === 'ARCHIVE'
              ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
              : { color: 'var(--ws-text-muted)' }
          }
          className={`rounded-full px-4 py-1.5 text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer ${
            tab === 'ARCHIVE' ? 'shadow-2xs' : ''
          }`}
        >
          Archive ({state.archivedRecords.length})
        </button>
        <button
          type="button"
          onClick={() => switchTab('TRASH')}
          style={
            tab === 'TRASH'
              ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
              : { color: 'var(--ws-text-muted)' }
          }
          className={`rounded-full px-4 py-1.5 text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer ${
            tab === 'TRASH' ? 'shadow-2xs' : ''
          }`}
        >
          Trash ({state.trashedRecords.length})
        </button>
      </div>

      <section
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="rounded-2xl border p-4 sm:p-5 shadow-2xs space-y-4"
      >
        {/* Entity kind filter pills — single-row scrollable strip on mobile */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 sm:flex-wrap -mx-0.5 px-0.5">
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
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 sm:py-1 text-[11px] font-semibold transition cursor-pointer"
            >
              {f.label}
            </button>
          ))}
        </div>

        {visibleItems.length === 0 ? (
          <div
            style={{
              borderColor: 'var(--ws-border)',
              backgroundColor: 'var(--ws-surface-muted)',
              color: 'var(--ws-text-muted)',
            }}
            className="rounded-xl border border-dashed py-12 px-4 text-center text-sm"
          >
            {tab === 'ARCHIVE'
              ? 'No archived records yet. Archive old transactions, wallets, or completed goals to keep your workspace clean.'
              : 'Trash is empty. Deleted records appear here so you can restore or permanently remove them.'}
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
            {visibleItems.map((item) => (
              <div
                key={`${item.entityType}:${item.id}`}
                style={{ borderColor: 'var(--ws-border)' }}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between sm:justify-start gap-2">
                    <span
                      className="text-sm font-semibold truncate"
                      style={{ color: 'var(--ws-text)' }}
                    >
                      {item.title}
                    </span>
                    {item.amountCents !== null && (
                      <span
                        className="text-xs font-semibold tabular-nums shrink-0"
                        style={{ color: 'var(--ws-accent-text)' }}
                      >
                        {fmt(item.amountCents)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ws-text-muted)' }}>
                    {item.subtitle} · {tab === 'ARCHIVE' ? 'Archived' : 'Deleted'}{' '}
                    {formatShortDate(toLocalDateKey(item.timestamp))}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                  {tab === 'ARCHIVE' ? (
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
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 cursor-pointer whitespace-nowrap"
                      >
                        <ArchiveRestore className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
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
                              message:
                                err instanceof Error ? err.message : 'Could not move to Trash.',
                              tone: 'error',
                            });
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-rose-500/35 px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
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
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setHardDeleteTarget({ mode: 'SINGLE', item })}
                        className="inline-flex items-center justify-center gap-1 rounded-full bg-rose-600 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        Delete permanently
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={hardDeleteTarget !== null}
        busy={hardDeleteBusy}
        tone="danger"
        title={
          hardDeleteTarget?.mode === 'EMPTY_ALL'
            ? 'Empty Trash permanently?'
            : `Permanently delete "${hardDeleteTarget?.item.title ?? ''}"?`
        }
        description={
          hardDeleteTarget?.mode === 'EMPTY_ALL'
            ? 'This permanently removes every item in Trash from both your device and cloud database. This cannot be undone.'
            : 'This permanently removes this record from both your device and cloud database. It cannot be restored afterward.'
        }
        confirmLabel={
          hardDeleteTarget?.mode === 'EMPTY_ALL' ? 'Empty Trash' : 'Delete permanently'
        }
        onCancel={() => setHardDeleteTarget(null)}
        onConfirm={() => void handleConfirmHardDelete()}
      />
    </div>
  );
}
