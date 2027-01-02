import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, LogOut } from 'lucide-react';
import {
  clearSessionActivity,
  isPersistentDevice,
  LAST_ACTIVITY_STORAGE_KEY,
  logoutAccount,
  touchSessionActivity,
  verifyRemoteSession,
} from '../../db';
import { useToast } from '../../context/ToastContext';

const IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
const WARNING_LEAD_MS = 60 * 1000; // Warn 60 seconds before auto-logout
const REMOTE_HEARTBEAT_MS = 4 * 60 * 1000; // Refresh backend Sanctum token while user is active

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'pointerdown',
  'click',
];

function readLastActivity(): number {
  try {
    const raw = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  } catch {
    // Ignore storage failures
  }
  return Date.now();
}

interface IdleSessionGuardProps {
  enabled: boolean;
}

/**
 * Automatically ends an authenticated session after 10 minutes of inactivity,
 * synced across tabs via localStorage and displaying a calm 60-second warning.
 * Also sends a lightweight backend heartbeat while the user is actively using
 * the app so Laravel Sanctum's 10-minute idle timeout stays aligned.
 */
export function IdleSessionGuard({ enabled }: IdleSessionGuardProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const warningOpenRef = useRef(false);
  const loggingOutRef = useRef(false);
  const lastThrottleRef = useRef(0);
  const lastHeartbeatRef = useRef(Date.now());

  useEffect(() => {
    warningOpenRef.current = secondsLeft !== null;
  }, [secondsLeft]);

  const performLogout = useCallback(
    async (reason: 'idle' | 'manual') => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      warningOpenRef.current = false;
      setSecondsLeft(null);
      clearSessionActivity();
      try {
        await logoutAccount();
      } finally {
        loggingOutRef.current = false;
        showToast({
          message:
            reason === 'idle'
              ? 'Your session ended after 10 minutes of inactivity.'
              : 'Signed out successfully.',
          tone: 'info',
        });
        navigate('/login', { replace: true });
      }
    },
    [navigate, showToast]
  );

  const staySignedIn = useCallback(() => {
    const now = Date.now();
    lastThrottleRef.current = now;
    lastHeartbeatRef.current = now;
    warningOpenRef.current = false;
    touchSessionActivity(now);
    setSecondsLeft(null);

    // Refresh backend Sanctum token's last_used_at so server and client stay in sync
    void verifyRemoteSession().then((stillValid) => {
      if (!stillValid) {
        void performLogout('idle');
      }
    });
  }, [performLogout]);

  useEffect(() => {
    // Personal phones, tablets, and installed PWA apps do not auto-logout on inactivity
    if (!enabled || isPersistentDevice()) {
      warningOpenRef.current = false;
      setSecondsLeft(null);
      return;
    }

    // Initialize activity timestamp if missing
    if (!localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY)) {
      touchSessionActivity(Date.now());
    }
    lastHeartbeatRef.current = Date.now();

    const handleActivity = () => {
      // If the warning modal is already open, require an explicit click on "Stay signed in"
      if (warningOpenRef.current) return;
      const now = Date.now();
      if (now - lastThrottleRef.current < 1000) return;
      lastThrottleRef.current = now;
      touchSessionActivity(now);
    };

    const checkIdle = () => {
      if (loggingOutRef.current) return;
      const now = Date.now();
      const lastActivity = readLastActivity();
      const elapsed = now - lastActivity;
      const remainingMs = IDLE_TIMEOUT_MS - elapsed;

      if (remainingMs <= 0) {
        void performLogout('idle');
        return;
      }

      if (remainingMs <= WARNING_LEAD_MS) {
        setSecondsLeft(Math.ceil(remainingMs / 1000));
        return;
      }

      setSecondsLeft((prev) => (prev !== null ? null : prev));

      // Keep server Sanctum token alive only while user is genuinely active locally
      if (
        now - lastHeartbeatRef.current >= REMOTE_HEARTBEAT_MS &&
        elapsed < REMOTE_HEARTBEAT_MS
      ) {
        lastHeartbeatRef.current = now;
        void verifyRemoteSession().then((stillValid) => {
          if (!stillValid) {
            void performLogout('idle');
          }
        });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkIdle();
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_STORAGE_KEY) {
        checkIdle();
      }
    };

    const handleCrossTabLogout = () => {
      if (loggingOutRef.current) return;
      warningOpenRef.current = false;
      setSecondsLeft(null);
      showToast({
        message: 'You were signed out in another tab.',
        tone: 'info',
      });
      navigate('/login', { replace: true });
    };

    ACTIVITY_EVENTS.forEach((evt) =>
      window.addEventListener(evt, handleActivity, { passive: true })
    );
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('allocat:cross-tab-logout', handleCrossTabLogout);

    checkIdle();
    const interval = window.setInterval(checkIdle, 1000);

    return () => {
      ACTIVITY_EVENTS.forEach((evt) => window.removeEventListener(evt, handleActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('allocat:cross-tab-logout', handleCrossTabLogout);
      window.clearInterval(interval);
    };
  }, [enabled, navigate, performLogout, showToast]);

  if (!enabled || secondsLeft === null) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-warning-title"
        style={{
          backgroundColor: 'var(--ws-surface, #ffffff)',
          borderColor: 'var(--ws-border, #e4e4e7)',
          color: 'var(--ws-text, #18181b)',
        }}
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start gap-3">
          <span
            style={{
              backgroundColor: 'var(--ws-accent-soft, #ecfdf5)',
              color: 'var(--ws-accent, #059669)',
            }}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          >
            <Clock className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 id="idle-warning-title" className="text-base font-semibold leading-snug">
              Still there?
            </h3>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: 'var(--ws-text-muted, #52525b)' }}
            >
              For your security, your Allocat session will automatically end in{' '}
              <strong className="tabular-nums" style={{ color: 'var(--ws-text, #18181b)' }}>
                {secondsLeft}s
              </strong>{' '}
              due to 10 minutes of inactivity.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => void performLogout('manual')}
            style={{
              borderColor: 'var(--ws-border, #e4e4e7)',
              color: 'var(--ws-text, #18181b)',
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold hover:opacity-80 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out now
          </button>
          <button
            type="button"
            onClick={staySignedIn}
            style={{
              backgroundColor: 'var(--ws-primary, #18181b)',
              color: 'var(--ws-primary-fg, #ffffff)',
            }}
            className="rounded-full px-4 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}
