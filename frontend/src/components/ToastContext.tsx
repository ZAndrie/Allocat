import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CheckCircle2, RotateCcw, AlertTriangle, X } from 'lucide-react';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
  undoLabel?: string;
  onUndo?: () => Promise<void> | void;
}

interface ToastContextValue {
  showToast: (opts: Omit<ToastState, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (opts: Omit<ToastState, 'id'>) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      const next: ToastState = { ...opts, id: Date.now() };
      setToast(next);
      timerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleUndo = async () => {
    if (!toast?.onUndo) return;
    const fn = toast.onUndo;
    dismiss();
    await fn();
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div className="fixed inset-x-0 bottom-20 z-50 mx-auto max-w-[420px] px-4 pointer-events-none">
          <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg shadow-slate-900/25">
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.tone === 'error' ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
              )}
              <span className="truncate font-medium">{toast.message}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-500/20 px-2.5 py-1 text-xs font-semibold text-teal-300 active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {toast.undoLabel ?? 'Undo'}
                </button>
              )}
              <button
                type="button"
                onClick={dismiss}
                aria-label="Dismiss"
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
