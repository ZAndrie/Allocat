import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  HardDrive,
  Link2,
  Link2Off,
  RefreshCw,
} from 'lucide-react';
import {
  apiGoogleConnect,
  apiGoogleDisconnect,
  apiGoogleStatus,
  apiGoogleSyncAll,
  apiGoogleSyncCalendar,
  apiGoogleSyncDrive,
  apiGoogleSyncSheets,
  GOOGLE_SYNC_SCOPES,
  isGoogleClientConfigured,
  requestGoogleAuthCode,
  type GoogleSyncStatus,
} from '../../api';
import { getAuthToken, refreshAuthAccountFromUser, syncNow } from '../../db';
import { useToast } from '../../context/ToastContext';

interface GoogleSyncPanelProps {
  hasRemoteSession: boolean;
  isDarkTheme: boolean;
}

export function GoogleSyncPanel({ hasRemoteSession, isDarkTheme }: GoogleSyncPanelProps) {
  const { showToast } = useToast();
  const [status, setStatus] = useState<GoogleSyncStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<
    null | 'connect' | 'disconnect' | 'drive' | 'sheets' | 'calendar' | 'all'
  >(null);

  const loadStatus = useCallback(async () => {
    if (!hasRemoteSession) return;
    const token = await getAuthToken();
    if (!token) return;
    setLoading(true);
    try {
      const next = await apiGoogleStatus(token);
      setStatus(next);
    } catch {
      // Keep quiet if temporarily offline
    } finally {
      setLoading(false);
    }
  }, [hasRemoteSession]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleConnect = async () => {
    const token = await getAuthToken();
    if (!token) {
      showToast({ message: 'Sign in online to connect your Google account.', tone: 'info' });
      return;
    }

    setBusyAction('connect');
    try {
      const code = await requestGoogleAuthCode(GOOGLE_SYNC_SCOPES);
      const res = await apiGoogleConnect(token, code);
      setStatus(res.status);
      await refreshAuthAccountFromUser(res.user);
      showToast({ message: res.message, tone: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not connect Google services.',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async (unlinkAuth: boolean) => {
    const token = await getAuthToken();
    if (!token) return;

    setBusyAction('disconnect');
    try {
      const res = await apiGoogleDisconnect(token, unlinkAuth);
      setStatus(res.status);
      await refreshAuthAccountFromUser(res.user);
      showToast({ message: res.message, tone: 'info' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not disconnect Google.',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const runSync = async (target: 'drive' | 'sheets' | 'calendar' | 'all') => {
    const token = await getAuthToken();
    if (!token) {
      showToast({ message: 'You need an active online session to sync with Google.', tone: 'info' });
      return;
    }

    setBusyAction(target);
    try {
      // Push any pending local Dexie edits first so Google gets the newest data
      await syncNow();

      if (target === 'drive') {
        const res = await apiGoogleSyncDrive(token);
        setStatus(res.status);
        showToast({ message: res.message, tone: 'success' });
      } else if (target === 'sheets') {
        const res = await apiGoogleSyncSheets(token);
        setStatus(res.status);
        showToast({ message: res.message, tone: 'success' });
      } else if (target === 'calendar') {
        const res = await apiGoogleSyncCalendar(token);
        setStatus(res.status);
        showToast({ message: res.message, tone: 'success' });
      } else {
        const res = await apiGoogleSyncAll(token);
        setStatus(res.status);
        const hasWarnings = Object.keys(res.errors).length > 0;
        showToast({
          message: res.message,
          tone: hasWarnings ? 'info' : 'success',
        });
      }
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Google sync failed.',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const clientReady = isGoogleClientConfigured();
  const serverReady = status?.configured ?? true;
  const isConnected = Boolean(status?.services_connected);

  return (
    <section
      style={{
        backgroundColor: 'var(--ws-surface)',
        borderColor: 'var(--ws-border)',
      }}
      className="lg:col-span-12 rounded-2xl border p-5 shadow-2xs space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
              Google Account &amp; Workspace Sync
            </h2>
            {isConnected ? (
              <span
                style={{
                  backgroundColor: 'var(--ws-accent-soft)',
                  color: 'var(--ws-accent-text)',
                }}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              >
                <CheckCircle2 className="h-3 w-3" />
                {status?.google_email || 'Connected'}
              </span>
            ) : status?.google_linked ? (
              <span
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  color: 'var(--ws-text-muted)',
                }}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              >
                Sign-In linked · Sync not authorized yet
              </span>
            ) : null}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--ws-text-muted)' }}>
            Sign in across devices with Google and sync your budgets to Google Drive, Google Sheets,
            and Google Calendar.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isConnected ? (
            <>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runSync('all')}
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'all' ? 'animate-spin' : ''}`} />
                {busyAction === 'all' ? 'Syncing all...' : 'Sync All to Google'}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleDisconnect(false)}
                style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold hover:opacity-80 disabled:opacity-50 cursor-pointer"
              >
                <Link2Off className="h-3.5 w-3.5" />
                Disconnect Sync
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!hasRemoteSession || busyAction !== null}
              onClick={() => void handleConnect()}
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" />
              {busyAction === 'connect' ? 'Connecting...' : 'Connect Google Services'}
            </button>
          )}
        </div>
      </div>

      {(!clientReady || !serverReady) && (
        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
            color: 'var(--ws-text-muted)',
          }}
          className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
        >
          Google OAuth credentials are not set yet. Add <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code>{' '}
          in Vercel and <code className="font-mono">GOOGLE_CLIENT_ID</code> /{' '}
          <code className="font-mono">GOOGLE_CLIENT_SECRET</code> in Azure Container Apps to activate
          Google Sign-In and Workspace Sync.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Google Drive Backup */}
        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-xl border p-4 flex flex-col justify-between gap-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-2 text-xs font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <HardDrive className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Google Drive Backup
              </span>
              {status?.permissions.drive && (
                <span className="text-[11px] font-medium" style={{ color: 'var(--ws-accent-text)' }}>
                  Ready
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ws-text-muted)' }}>
              Saves and updates <span className="font-medium">Allocat-Backup.json</span> directly in
              your personal Google Drive.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!status?.permissions.drive || busyAction !== null}
              onClick={() => void runSync('drive')}
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
              className="rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 disabled:opacity-45 cursor-pointer"
            >
              {busyAction === 'drive' ? 'Saving...' : 'Backup now'}
            </button>
            {status?.drive_url && (
              <a
                href={status.drive_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--ws-accent-text)' }}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                Open file
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Google Sheets Ledger */}
        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-xl border p-4 flex flex-col justify-between gap-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-2 text-xs font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Google Sheets Ledger
              </span>
              {status?.permissions.sheets && (
                <span className="text-[11px] font-medium" style={{ color: 'var(--ws-accent-text)' }}>
                  Ready
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ws-text-muted)' }}>
              Updates a 3-tab spreadsheet with your Overview summary, Wallets, and latest
              Transactions.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!status?.permissions.sheets || busyAction !== null}
              onClick={() => void runSync('sheets')}
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
              className="rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 disabled:opacity-45 cursor-pointer"
            >
              {busyAction === 'sheets' ? 'Syncing...' : 'Sync Sheet'}
            </button>
            {status?.sheet_url && (
              <a
                href={status.sheet_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--ws-accent-text)' }}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                Open Sheet
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Google Calendar Bills */}
        <div
          style={{
            backgroundColor: 'var(--ws-surface-muted)',
            borderColor: 'var(--ws-border)',
          }}
          className="rounded-xl border p-4 flex flex-col justify-between gap-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-2 text-xs font-semibold"
                style={{ color: 'var(--ws-text)' }}
              >
                <Calendar className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                Google Calendar Bills
              </span>
              {status?.permissions.calendar && (
                <span className="text-[11px] font-medium" style={{ color: 'var(--ws-accent-text)' }}>
                  Ready
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ws-text-muted)' }}>
              Adds and updates all-day due-date reminders on your primary Google Calendar for unpaid
              bills.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!status?.permissions.calendar || busyAction !== null}
              onClick={() => void runSync('calendar')}
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
              className="rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 disabled:opacity-45 cursor-pointer"
            >
              {busyAction === 'calendar' ? 'Syncing...' : 'Sync Bills'}
            </button>
          </div>
        </div>
      </div>

      {status?.last_synced_at && (
        <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
          Last Google sync:{' '}
          {new Date(status.last_synced_at).toLocaleString([], {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
          {loading ? ' · Refreshing...' : ''}
        </p>
      )}
    </section>
  );
}
