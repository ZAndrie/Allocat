import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  apiFetchSecurityActivity,
  apiFetchSecuritySessions,
  apiRevokeOtherSessions,
  apiRevokeSecuritySession,
  isApiConfigured,
  type ActiveSessionItem,
  type SecurityActivityItem,
} from '../../api';
import { db } from '../../db';
import { useToast } from '../../context/ToastContext';

function formatEventTime(iso: string | null): string {
  if (!iso) return 'Just now';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function summarizeDevice(userAgent: string | null): string {
  if (!userAgent) return 'Web browser';
  const ua = userAgent.toLowerCase();
  const browser = ua.includes('edg/')
    ? 'Edge'
    : ua.includes('chrome/')
      ? 'Chrome'
      : ua.includes('firefox/')
        ? 'Firefox'
        : ua.includes('safari/')
          ? 'Safari'
          : 'Browser';
  const os = ua.includes('windows')
    ? 'Windows'
    : ua.includes('android')
      ? 'Android'
      : ua.includes('iphone') || ua.includes('ipad')
        ? 'iOS'
        : ua.includes('mac os')
          ? 'macOS'
          : ua.includes('linux')
            ? 'Linux'
            : '';
  return os ? `${browser} on ${os}` : browser;
}

export function SecurityCenterPanel() {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [events, setEvents] = useState<SecurityActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | 'ALL' | null>(null);
  const [hasToken, setHasToken] = useState(false);

  const loadSecurityData = useCallback(async () => {
    if (!isApiConfigured()) {
      setHasToken(false);
      setLoading(false);
      return;
    }
    const session = await db.authSession.get('current');
    if (!session?.token) {
      setHasToken(false);
      setLoading(false);
      return;
    }
    setHasToken(true);
    setLoading(true);
    try {
      const [sessRes, actRes] = await Promise.all([
        apiFetchSecuritySessions(session.token),
        apiFetchSecurityActivity(session.token),
      ]);
      setSessions(sessRes.sessions);
      setEvents(actRes.events);
    } catch {
      // Quietly keep previous state when offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSecurityData();
  }, [loadSecurityData]);

  const handleRevokeOne = async (sessionId: number) => {
    const session = await db.authSession.get('current');
    if (!session?.token) return;
    setBusyId(sessionId);
    try {
      await apiRevokeSecuritySession(session.token, sessionId);
      showToast({ message: 'Device session signed out', tone: 'info' });
      await loadSecurityData();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not sign out that session.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeOthers = async () => {
    const session = await db.authSession.get('current');
    if (!session?.token) return;
    setBusyId('ALL');
    try {
      const res = await apiRevokeOtherSessions(session.token);
      showToast({ message: res.message, tone: 'success' });
      await loadSecurityData();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not sign out other devices.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (!hasToken) {
    return null;
  }

  const otherSessionCount = sessions.filter((s) => !s.is_current).length;

  return (
    <div className="space-y-4">
      {/* Active Devices & Sessions */}
      <section
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="rounded-2xl border p-5 shadow-2xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              className="inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: 'var(--ws-text)' }}
            >
              <Laptop className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
              Signed-In Devices ({sessions.length})
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
              Desktop browser sessions auto-expire after 10 minutes of inactivity. Personal phone, tablet, and installed app sessions stay signed in until you log out.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSecurityData()}
              disabled={loading}
              style={{
                borderColor: 'var(--ws-border)',
                color: 'var(--ws-text-muted)',
              }}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold hover:opacity-80 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {otherSessionCount > 0 && (
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleRevokeOthers()}
                className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 px-3 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-3 w-3" />
                Sign out other devices ({otherSessionCount})
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              style={{
                backgroundColor: 'var(--ws-surface-muted)',
                borderColor: 'var(--ws-border)',
              }}
              className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold truncate" style={{ color: 'var(--ws-text)' }}>
                    {s.name}
                  </span>
                  {s.is_current && (
                    <span
                      style={{
                        backgroundColor: 'var(--ws-accent-soft)',
                        color: 'var(--ws-accent-text)',
                      }}
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    >
                      This device
                    </span>
                  )}
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                  Last active: {formatEventTime(s.last_used_at ?? s.created_at)}
                </p>
              </div>

              {!s.is_current && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleRevokeOne(s.id)}
                  className="rounded-full border border-rose-500/35 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  Sign out
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Recent Security Activity */}
      <section
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="rounded-2xl border p-5 shadow-2xs space-y-3"
      >
        <div>
          <h2
            className="inline-flex items-center gap-2 text-sm font-semibold"
            style={{ color: 'var(--ws-text)' }}
          >
            <Activity className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
            Recent Security Activity
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
            Sign-ins, failed password attempts, password changes, and account safety events.
          </p>
        </div>

        {events.length === 0 ? (
          <p className="text-xs py-2" style={{ color: 'var(--ws-text-muted)' }}>
            No security events recorded yet.
          </p>
        ) : (
          <div className="divide-y max-h-64 overflow-y-auto pr-1" style={{ borderColor: 'var(--ws-border)' }}>
            {events.map((ev) => {
              const isAlert = ev.event_type === 'login_failed' || ev.event_type === 'login_locked';
              return (
                <div
                  key={ev.id}
                  style={{ borderColor: 'var(--ws-border)' }}
                  className="py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {isAlert ? (
                      <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck
                        className="h-4 w-4 shrink-0 mt-0.5"
                        style={{ color: 'var(--ws-accent)' }}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold" style={{ color: 'var(--ws-text)' }}>
                        {ev.label}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                        {summarizeDevice(ev.user_agent)}
                        {ev.ip_address ? ` · ${ev.ip_address}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-[11px] whitespace-nowrap shrink-0"
                    style={{ color: 'var(--ws-text-muted)' }}
                  >
                    {formatEventTime(ev.created_at)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
