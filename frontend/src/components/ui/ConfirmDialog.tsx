import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        style={{
          backgroundColor: 'var(--ws-surface, #ffffff)',
          borderColor: 'var(--ws-border, #e4e4e7)',
          color: 'var(--ws-text, #18181b)',
        }}
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                tone === 'danger'
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-emerald-500/15 text-emerald-600'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 id="confirm-dialog-title" className="text-base font-bold leading-snug">
                {title}
              </h3>
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: 'var(--ws-text-muted, #52525b)' }}
              >
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close dialog"
            style={{ color: 'var(--ws-text-muted, #71717a)' }}
            className="rounded-lg p-1 hover:opacity-80 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            style={{
              borderColor: 'var(--ws-border, #e4e4e7)',
              color: 'var(--ws-text, #18181b)',
            }}
            className="rounded-xl border px-4 py-2 text-xs font-semibold hover:opacity-85 transition cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            style={
              tone === 'danger'
                ? undefined
                : {
                    backgroundColor: 'var(--ws-primary, #18181b)',
                    color: 'var(--ws-primary-fg, #ffffff)',
                  }
            }
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
              tone === 'danger' ? 'bg-rose-600 text-white hover:bg-rose-700' : 'hover:opacity-90'
            }`}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
