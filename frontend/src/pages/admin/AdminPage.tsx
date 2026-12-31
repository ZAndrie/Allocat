import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Database,
  Info,
  KeyRound,
  LogOut,
  Megaphone,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Unlock,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  apiAdminActions,
  apiAdminDeleteUser,
  apiAdminOverview,
  apiAdminPruneMaintenance,
  apiAdminReactivateUser,
  apiAdminRevokeUserSessions,
  apiAdminSecurityLogs,
  apiAdminSuspendUser,
  apiAdminUnlockUserLogin,
  apiAdminUpdateBanner,
  apiAdminUsers,
  type AdminActionItem,
  type AdminOverviewResponse,
  type AdminSecurityLogItem,
  type AdminUserItem,
} from '../../api';
import { isColorThemeDark } from '../../core';
import {
  getAuthToken,
  logoutAccount,
  SYSTEM_NOTICE_STORAGE_KEY,
  type AllocatState,
} from '../../db';
import { useToast } from '../../context/ToastContext';
import { AllocatLogo, CustomSelect, CustomSwitch } from '../../components';

interface AdminPageProps {
  state: AllocatState;
}

type AdminTab = 'OVERVIEW' | 'USERS' | 'LOGS' | 'ACTIONS' | 'SYSTEM';

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function summarizeUa(ua: string | null): string {
  if (!ua) return 'Browser';
  const low = ua.toLowerCase();
  const browser = low.includes('edg/')
    ? 'Edge'
    : low.includes('chrome/')
      ? 'Chrome'
      : low.includes('firefox/')
        ? 'Firefox'
        : low.includes('safari/')
          ? 'Safari'
          : 'Browser';
  const os = low.includes('windows')
    ? 'Windows'
    : low.includes('android')
      ? 'Android'
      : low.includes('iphone') || low.includes('ipad')
        ? 'iOS'
        : low.includes('mac os')
          ? 'macOS'
          : low.includes('linux')
            ? 'Linux'
            : '';
  return os ? `${browser} · ${os}` : browser;
}

export function AdminPage({ state }: AdminPageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isDarkTheme = isColorThemeDark(state.colorTheme);

  const [tab, setTab] = useState<AdminTab>('OVERVIEW');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Overview
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);

  // Users
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersMeta, setUsersMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [userSearch, setUserSearch] = useState('');
  const [userStatus, setUserStatus] = useState<'all' | 'active' | 'suspended'>('all');

  // Security logs
  const [logs, setLogs] = useState<AdminSecurityLogItem[]>([]);
  const [logsMeta, setLogsMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [logSearch, setLogSearch] = useState('');
  const [logEventType, setLogEventType] = useState('all');

  // Admin actions
  const [actions, setActions] = useState<AdminActionItem[]>([]);
  const [actionsMeta, setActionsMeta] = useState({ current_page: 1, last_page: 1, total: 0 });

  // System controls
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerTone, setBannerTone] = useState<'info' | 'warning'>('info');
  const [pruneDays, setPruneDays] = useState('90');

  // Action modals
  const [suspendTarget, setSuspendTarget] = useState<AdminUserItem | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminUserItem | null>(null);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deleteReason, setDeleteReason] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.colorTheme;
    root.dataset.themeMode = isDarkTheme ? 'dark' : 'light';
    return () => {
      delete root.dataset.theme;
      delete root.dataset.themeMode;
    };
  }, [state.colorTheme, isDarkTheme]);

  const loadOverview = useCallback(async () => {
    const token = await getAuthToken();
    if (!token) return;
    const res = await apiAdminOverview(token);
    setOverview(res);
    setBannerEnabled(res.system_notice.enabled);
    setBannerMessage(res.system_notice.message);
    setBannerTone(res.system_notice.tone);
  }, []);

  const loadUsers = useCallback(
    async (page = 1) => {
      const token = await getAuthToken();
      if (!token) return;
      const res = await apiAdminUsers(token, {
        search: userSearch,
        status: userStatus,
        page,
      });
      setUsers(res.data);
      setUsersMeta({
        current_page: res.meta.current_page,
        last_page: res.meta.last_page,
        total: res.meta.total,
      });
    },
    [userSearch, userStatus]
  );

  const loadLogs = useCallback(
    async (page = 1) => {
      const token = await getAuthToken();
      if (!token) return;
      const res = await apiAdminSecurityLogs(token, {
        search: logSearch,
        eventType: logEventType,
        page,
      });
      setLogs(res.data);
      setLogsMeta({
        current_page: res.meta.current_page,
        last_page: res.meta.last_page,
        total: res.meta.total,
      });
    },
    [logSearch, logEventType]
  );

  const loadActions = useCallback(async (page = 1) => {
    const token = await getAuthToken();
    if (!token) return;
    const res = await apiAdminActions(token, page);
    setActions(res.data);
    setActionsMeta({
      current_page: res.meta.current_page,
      last_page: res.meta.last_page,
      total: res.meta.total,
    });
  }, []);

  const refreshActiveTab = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'OVERVIEW' || tab === 'SYSTEM') await loadOverview();
      if (tab === 'USERS') await loadUsers(usersMeta.current_page);
      if (tab === 'LOGS') await loadLogs(logsMeta.current_page);
      if (tab === 'ACTIONS') await loadActions(actionsMeta.current_page);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not load admin data.',
        tone: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [
    tab,
    loadOverview,
    loadUsers,
    loadLogs,
    loadActions,
    usersMeta.current_page,
    logsMeta.current_page,
    actionsMeta.current_page,
    showToast,
  ]);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        if (tab === 'OVERVIEW' || tab === 'SYSTEM') await loadOverview();
        if (tab === 'USERS') await loadUsers(1);
        if (tab === 'LOGS') await loadLogs(1);
        if (tab === 'ACTIONS') await loadActions(1);
      } catch (err) {
        showToast({
          message: err instanceof Error ? err.message : 'Admin endpoint unavailable.',
          tone: 'error',
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [tab, loadOverview, loadUsers, loadLogs, loadActions, showToast]);

  const handleLogout = async () => {
    await logoutAccount();
    navigate('/login', { replace: true });
  };

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey(`suspend:${suspendTarget.id}`);
    try {
      const res = await apiAdminSuspendUser(token, suspendTarget.id, suspendReason);
      showToast({ message: res.message, tone: 'info' });
      setSuspendTarget(null);
      setSuspendReason('');
      await Promise.all([loadUsers(usersMeta.current_page), loadOverview()]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not suspend account.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleReactivate = async (u: AdminUserItem) => {
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey(`reactivate:${u.id}`);
    try {
      const res = await apiAdminReactivateUser(token, u.id);
      showToast({ message: res.message, tone: 'success' });
      await Promise.all([loadUsers(usersMeta.current_page), loadOverview()]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not reactivate account.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleForceSignOut = async (u: AdminUserItem) => {
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey(`revoke:${u.id}`);
    try {
      const res = await apiAdminRevokeUserSessions(token, u.id);
      showToast({ message: res.message, tone: 'info' });
      await Promise.all([loadUsers(usersMeta.current_page), loadOverview()]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not sign out sessions.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnlockLogin = async (u: AdminUserItem) => {
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey(`unlock:${u.id}`);
    try {
      const res = await apiAdminUnlockUserLogin(token, u.id);
      showToast({ message: res.message, tone: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not unlock login.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey(`delete:${deleteTarget.id}`);
    try {
      const res = await apiAdminDeleteUser(
        token,
        deleteTarget.id,
        deleteConfirmEmail,
        deleteReason
      );
      showToast({ message: res.message, tone: 'info' });
      setDeleteTarget(null);
      setDeleteConfirmEmail('');
      setDeleteReason('');
      await Promise.all([loadUsers(usersMeta.current_page), loadOverview()]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not delete account.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey('banner');
    try {
      const res = await apiAdminUpdateBanner(token, {
        enabled: bannerEnabled,
        message: bannerMessage,
        tone: bannerTone,
      });
      try {
        sessionStorage.setItem(SYSTEM_NOTICE_STORAGE_KEY, JSON.stringify(res.system_notice));
        window.dispatchEvent(
          new CustomEvent('allocat:system-notice', { detail: res.system_notice })
        );
      } catch {
        // Ignore storage errors
      }
      showToast({ message: res.message, tone: 'success' });
      await loadOverview();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not update announcement banner.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handlePrune = async () => {
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey('prune');
    try {
      const res = await apiAdminPruneMaintenance(token, Number(pruneDays) || 90);
      showToast({ message: res.message, tone: 'success' });
      await loadOverview();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Cleanup failed.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const cardStyle = {
    backgroundColor: 'var(--ws-surface)',
    borderColor: 'var(--ws-border)',
  };

  const inputStyle = {
    backgroundColor: 'var(--ws-surface)',
    borderColor: 'var(--ws-border)',
    color: 'var(--ws-text)',
  };

  const navTabs: Array<{ id: AdminTab; label: string; icon: typeof Shield }> = [
    { id: 'OVERVIEW', label: 'Overview', icon: Server },
    { id: 'USERS', label: 'Users', icon: Users },
    { id: 'LOGS', label: 'Security Logs', icon: Activity },
    { id: 'ACTIONS', label: 'Admin Actions', icon: ClipboardList },
    { id: 'SYSTEM', label: 'System Controls', icon: Sliders },
  ];

  return (
    <div
      data-theme={state.colorTheme}
      data-theme-mode={isDarkTheme ? 'dark' : 'light'}
      style={{ backgroundColor: 'var(--ws-canvas)', color: 'var(--ws-text)' }}
      className="allocat-workspace min-h-dvh flex flex-col"
    >
      {/* Top Bar */}
      <header
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <AllocatLogo size="sm" variant={isDarkTheme ? 'inverted' : 'filled'} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight">Allocat Ops</span>
              <span
                style={{
                  backgroundColor: 'var(--ws-accent-soft)',
                  color: 'var(--ws-accent-text)',
                }}
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
              >
                Admin
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/dashboard"
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-80 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to App
          </Link>
          <button
            type="button"
            onClick={() => void refreshActiveTab()}
            disabled={loading}
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:border-rose-400 hover:text-rose-600 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-5 flex-1">
        {/* Section Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">System Administration</h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
              Signed in as {state.authAccount?.email} · Private operations console
            </p>
          </div>

          <div
            style={{
              backgroundColor: 'var(--ws-surface-muted)',
              borderColor: 'var(--ws-border)',
            }}
            className="inline-flex flex-wrap rounded-full border p-1 gap-0.5"
          >
            {navTabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={
                  tab === id
                    ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                    : { color: 'var(--ws-text-muted)' }
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === id ? 'shadow-2xs' : ''
                }`}
              >
                <Icon
                  className="h-3.5 w-3.5"
                  style={{ color: tab === id ? 'var(--ws-accent)' : 'var(--ws-text-muted)' }}
                />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: OVERVIEW */}
        {tab === 'OVERVIEW' && overview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  label: 'Total Users',
                  value: overview.metrics.total_users,
                  sub: `+${overview.metrics.new_users_today} today · +${overview.metrics.new_users_7d} this week`,
                },
                {
                  label: 'Active Users (7d)',
                  value: overview.metrics.active_users_7d,
                  sub: `${overview.metrics.active_sessions} live session${overview.metrics.active_sessions === 1 ? '' : 's'} now`,
                },
                {
                  label: 'Synced Records',
                  value: overview.metrics.total_transactions,
                  sub: `${overview.metrics.total_wallets} wallets · ${overview.metrics.total_buckets} goals/pots`,
                },
                {
                  label: 'Security Alerts (24h)',
                  value: overview.metrics.failed_logins_24h,
                  sub: `${overview.metrics.lockouts_24h} lockout${overview.metrics.lockouts_24h === 1 ? '' : 's'} · ${overview.metrics.suspended_users} suspended`,
                  alert: overview.metrics.lockouts_24h > 0 || overview.metrics.suspended_users > 0,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={cardStyle}
                  className="rounded-2xl border p-4 shadow-2xs space-y-1"
                >
                  <p className="text-xs font-medium" style={{ color: 'var(--ws-text-muted)' }}>
                    {stat.label}
                  </p>
                  <p
                    className="text-2xl font-bold tabular-nums"
                    style={{ color: stat.alert ? '#E11D48' : 'var(--ws-text)' }}
                  >
                    {stat.value.toLocaleString()}
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                    {stat.sub}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <section
                style={cardStyle}
                className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Database className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                    Live System Health
                  </h2>
                  <span
                    style={{
                      backgroundColor:
                        overview.health.db_status === 'ok'
                          ? 'var(--ws-accent-soft)'
                          : 'rgba(225,29,72,0.12)',
                      color:
                        overview.health.db_status === 'ok' ? 'var(--ws-accent-text)' : '#E11D48',
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {overview.health.db_status === 'ok' ? 'All Systems Healthy' : 'DB Degraded'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-3"
                  >
                    <p style={{ color: 'var(--ws-text-muted)' }}>Database</p>
                    <p className="font-semibold mt-0.5 uppercase">{overview.health.db_driver}</p>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-3"
                  >
                    <p style={{ color: 'var(--ws-text-muted)' }}>DB Latency</p>
                    <p className="font-semibold mt-0.5 tabular-nums">
                      {overview.health.db_latency_ms} ms
                    </p>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-3"
                  >
                    <p style={{ color: 'var(--ws-text-muted)' }}>Google Linked</p>
                    <p className="font-semibold mt-0.5 tabular-nums">
                      {overview.metrics.google_linked_users} user
                      {overview.metrics.google_linked_users === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--ws-surface-muted)',
                      borderColor: 'var(--ws-border)',
                    }}
                    className="rounded-xl border p-3"
                  >
                    <p style={{ color: 'var(--ws-text-muted)' }}>Environment</p>
                    <p className="font-semibold mt-0.5 capitalize">{overview.health.app_env}</p>
                  </div>
                </div>
              </section>

              <section
                style={cardStyle}
                className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Megaphone className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                    Announcement Banner
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('SYSTEM')}
                    style={{ color: 'var(--ws-accent)' }}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                  >
                    Edit →
                  </button>
                </div>
                <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  {overview.system_notice.enabled && overview.system_notice.message
                    ? `Active (${overview.system_notice.tone}): "${overview.system_notice.message}"`
                    : 'No system banner is currently active.'}
                </p>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: USERS */}
        {tab === 'USERS' && (
          <section style={cardStyle} className="rounded-2xl border p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
                  style={{ color: 'var(--ws-text-muted)' }}
                />
                <input
                  type="search"
                  placeholder="Search users by name or email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-full border py-2 pl-9 pr-4 text-xs"
                />
              </div>

              <div
                style={{
                  backgroundColor: 'var(--ws-surface-muted)',
                  borderColor: 'var(--ws-border)',
                }}
                className="inline-flex rounded-full border p-1 gap-0.5"
              >
                {(['all', 'active', 'suspended'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setUserStatus(s)}
                    style={
                      userStatus === s
                        ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                        : { color: 'var(--ws-text-muted)' }
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition cursor-pointer ${
                      userStatus === s ? 'shadow-2xs' : ''
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr
                    style={{
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text-muted)',
                    }}
                    className="border-b text-[11px] uppercase tracking-wider"
                  >
                    <th className="py-2.5 pr-3">Account</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Usage</th>
                    <th className="py-2.5 px-3">Joined</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
                  {users.map((u) => {
                    const isSuspended = Boolean(u.suspended_at);
                    return (
                      <tr key={u.id} style={{ borderColor: 'var(--ws-border)' }}>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold">{u.display_name}</span>
                            {u.is_admin && (
                              <span
                                style={{
                                  backgroundColor: 'var(--ws-accent-soft)',
                                  color: 'var(--ws-accent-text)',
                                }}
                                className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                              >
                                Admin
                              </span>
                            )}
                            {u.google_linked && (
                              <span
                                style={{
                                  backgroundColor: 'var(--ws-surface-muted)',
                                  color: 'var(--ws-text-muted)',
                                }}
                                className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                              >
                                Google
                              </span>
                            )}
                          </div>
                          <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                            {u.email}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSuspended ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-500">
                              Suspended
                            </span>
                          ) : (
                            <span
                              style={{
                                backgroundColor: 'var(--ws-accent-soft)',
                                color: 'var(--ws-accent-text)',
                              }}
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            >
                              Active
                            </span>
                          )}
                        </td>
                        <td
                          className="py-3 px-3 whitespace-nowrap tabular-nums"
                          style={{ color: 'var(--ws-text-muted)' }}
                        >
                          {u.accounts_count}w · {u.transactions_count} tx ·{' '}
                          {u.active_sessions_count} sess
                        </td>
                        <td
                          className="py-3 px-3 whitespace-nowrap"
                          style={{ color: 'var(--ws-text-muted)' }}
                        >
                          {formatDateTime(u.created_at)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Force sign out all sessions"
                              disabled={busyKey !== null}
                              onClick={() => void handleForceSignOut(u)}
                              style={{
                                borderColor: 'var(--ws-border)',
                                color: 'var(--ws-text)',
                              }}
                              className="rounded-lg border px-2 py-1 text-[11px] font-semibold hover:opacity-80 cursor-pointer disabled:opacity-50"
                            >
                              <KeyRound className="h-3 w-3 inline mr-1" />
                              Sign out
                            </button>
                            <button
                              type="button"
                              title="Unlock failed login cooldown"
                              disabled={busyKey !== null}
                              onClick={() => void handleUnlockLogin(u)}
                              style={{
                                borderColor: 'var(--ws-border)',
                                color: 'var(--ws-text)',
                              }}
                              className="rounded-lg border px-2 py-1 text-[11px] font-semibold hover:opacity-80 cursor-pointer disabled:opacity-50"
                            >
                              <Unlock className="h-3 w-3 inline mr-1" />
                              Unlock
                            </button>
                            {!u.is_admin &&
                              (isSuspended ? (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => void handleReactivate(u)}
                                  className="rounded-lg border border-emerald-500/40 px-2 py-1 text-[11px] font-semibold text-emerald-600 hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
                                >
                                  <UserCheck className="h-3 w-3 inline mr-1" />
                                  Reactivate
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => {
                                    setSuspendTarget(u);
                                    setSuspendReason('');
                                  }}
                                  className="rounded-lg border border-amber-500/40 px-2 py-1 text-[11px] font-semibold text-amber-600 hover:bg-amber-500/10 cursor-pointer disabled:opacity-50"
                                >
                                  <UserX className="h-3 w-3 inline mr-1" />
                                  Suspend
                                </button>
                              ))}
                            {!u.is_admin && (
                              <button
                                type="button"
                                title="Delete account permanently"
                                disabled={busyKey !== null}
                                onClick={() => {
                                  setDeleteTarget(u);
                                  setDeleteConfirmEmail('');
                                  setDeleteReason('');
                                }}
                                className="rounded-lg border border-rose-500/35 p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {users.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center"
                        style={{ color: 'var(--ws-text-muted)' }}
                      >
                        No matching users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {usersMeta.last_page > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <span style={{ color: 'var(--ws-text-muted)' }}>
                  Page {usersMeta.current_page} of {usersMeta.last_page} ({usersMeta.total} total)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={usersMeta.current_page <= 1}
                    onClick={() => void loadUsers(usersMeta.current_page - 1)}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="rounded-full border px-3 py-1 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={usersMeta.current_page >= usersMeta.last_page}
                    onClick={() => void loadUsers(usersMeta.current_page + 1)}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="rounded-full border px-3 py-1 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: GLOBAL SECURITY LOGS */}
        {tab === 'LOGS' && (
          <section style={cardStyle} className="rounded-2xl border p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
                  style={{ color: 'var(--ws-text-muted)' }}
                />
                <input
                  type="search"
                  placeholder="Filter by email, IP, or event..."
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-full border py-2 pl-9 pr-4 text-xs"
                />
              </div>

              <div className="w-52">
                <CustomSelect
                  size="sm"
                  value={logEventType}
                  onChange={setLogEventType}
                  options={[
                    { value: 'all', label: 'All Security Events' },
                    { value: 'login_failed', label: 'Failed Logins' },
                    { value: 'login_locked', label: 'Login Lockouts' },
                    { value: 'login_success', label: 'Email Sign-Ins' },
                    { value: 'google_login', label: 'Google Sign-Ins' },
                    { value: 'password_changed', label: 'Password Changes' },
                    { value: 'account_suspended', label: 'Suspensions' },
                    { value: 'budget_reset', label: 'Budget Resets' },
                  ]}
                />
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
              {logs.map((ev) => {
                const isAlert =
                  ev.event_type === 'login_failed' ||
                  ev.event_type === 'login_locked' ||
                  ev.event_type === 'account_suspended' ||
                  ev.event_type === 'login_blocked_suspended';
                return (
                  <div
                    key={ev.id}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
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
                        <p className="font-semibold">{ev.label}</p>
                        <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                          {ev.user_email || 'Unknown user'} · {summarizeUa(ev.user_agent)}
                          {ev.ip_address ? ` · ${ev.ip_address}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-[11px] whitespace-nowrap shrink-0"
                      style={{ color: 'var(--ws-text-muted)' }}
                    >
                      {formatDateTime(ev.created_at)}
                    </span>
                  </div>
                );
              })}
              {logs.length === 0 && (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  No matching security logs found.
                </p>
              )}
            </div>

            {logsMeta.last_page > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <span style={{ color: 'var(--ws-text-muted)' }}>
                  Page {logsMeta.current_page} of {logsMeta.last_page} ({logsMeta.total} events)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={logsMeta.current_page <= 1}
                    onClick={() => void loadLogs(logsMeta.current_page - 1)}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="rounded-full border px-3 py-1 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={logsMeta.current_page >= logsMeta.last_page}
                    onClick={() => void loadLogs(logsMeta.current_page + 1)}
                    style={{ borderColor: 'var(--ws-border)' }}
                    className="rounded-full border px-3 py-1 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: ADMIN ACTIONS AUDIT LOG */}
        {tab === 'ACTIONS' && (
          <section style={cardStyle} className="rounded-2xl border p-5 shadow-2xs space-y-3">
            <div>
              <h2 className="text-sm font-semibold">Admin Actions Audit Log</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                Permanent record of every administrative change taken on Allocat.
              </p>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
              {actions.map((a) => (
                <div
                  key={a.id}
                  style={{ borderColor: 'var(--ws-border)' }}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-semibold">{a.summary}</p>
                    {a.reason && (
                      <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                        Reason: {a.reason}
                      </p>
                    )}
                    <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                      By {a.admin_name}
                      {a.admin_email ? ` (${a.admin_email})` : ''}
                      {a.ip_address ? ` · ${a.ip_address}` : ''}
                    </p>
                  </div>
                  <span
                    className="text-[11px] whitespace-nowrap shrink-0"
                    style={{ color: 'var(--ws-text-muted)' }}
                  >
                    {formatDateTime(a.created_at)}
                  </span>
                </div>
              ))}
              {actions.length === 0 && (
                <p className="py-10 text-center text-xs" style={{ color: 'var(--ws-text-muted)' }}>
                  No admin actions recorded yet.
                </p>
              )}
            </div>
          </section>
        )}

        {/* TAB 5: SYSTEM CONTROLS */}
        {tab === 'SYSTEM' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <form
              onSubmit={handleSaveBanner}
              style={cardStyle}
              className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Megaphone className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                    System Announcement Banner
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                    Display a calm notice at the top of signed-in workspaces (e.g., maintenance or
                    update notices).
                  </p>
                </div>
                <CustomSwitch
                  checked={bannerEnabled}
                  onChange={setBannerEnabled}
                  ariaLabel="Enable announcement banner"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Tone</label>
                  <CustomSelect
                    size="sm"
                    value={bannerTone}
                    onChange={(v) => setBannerTone(v as 'info' | 'warning')}
                    options={[
                      { value: 'info', label: 'Calm Info (Theme Accent)' },
                      { value: 'warning', label: 'Maintenance / Warning (Amber)' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Banner Message</label>
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="e.g., Scheduled maintenance tonight at 11:00 PM PHT."
                    value={bannerMessage}
                    onChange={(e) => setBannerMessage(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3.5 py-2 text-xs"
                  />
                </div>

                {bannerMessage.trim() && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                      bannerTone === 'warning'
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : ''
                    }`}
                    style={
                      bannerTone === 'info'
                        ? {
                            backgroundColor: 'var(--ws-accent-soft)',
                            borderColor: 'var(--ws-accent-border)',
                            color: 'var(--ws-accent-text)',
                          }
                        : undefined
                    }
                  >
                    {bannerTone === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Info className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{bannerMessage}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={busyKey === 'banner'}
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                }}
                className="rounded-full px-5 py-2 text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {busyKey === 'banner' ? 'Saving...' : 'Save Banner Settings'}
              </button>
            </form>

            <section
              style={cardStyle}
              className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs space-y-4"
            >
              <div>
                <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Shield className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                  Maintenance Cleanup
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                  Clean up expired idle session tokens and older security audit logs from Neon.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Remove security logs older than
                </label>
                <CustomSelect
                  size="sm"
                  value={pruneDays}
                  onChange={setPruneDays}
                  options={[
                    { value: '30', label: '30 days' },
                    { value: '60', label: '60 days' },
                    { value: '90', label: '90 days (Recommended)' },
                    { value: '180', label: '180 days' },
                  ]}
                />
              </div>

              <button
                type="button"
                disabled={busyKey === 'prune'}
                onClick={() => void handlePrune()}
                style={{
                  backgroundColor: 'var(--ws-primary)',
                  color: 'var(--ws-primary-fg)',
                }}
                className="w-full rounded-full py-2.5 text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {busyKey === 'prune' ? 'Cleaning up...' : 'Prune Expired Tokens & Old Logs'}
              </button>
            </section>
          </div>
        )}
      </main>

      {/* Suspend User Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleSuspendSubmit}
            style={cardStyle}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Suspend {suspendTarget.display_name}?</h3>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-80 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
              This immediately signs out all active sessions for{' '}
              <strong>{suspendTarget.email}</strong> and blocks them from signing in until
              reactivated.
            </p>
            <input
              type="text"
              maxLength={255}
              placeholder="Optional reason (recorded in Admin Actions)"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              style={inputStyle}
              className="w-full rounded-xl border px-3.5 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                style={{ borderColor: 'var(--ws-border)' }}
                className="rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey !== null}
                className="rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-50"
              >
                Suspend Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete User Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleDeleteSubmit}
            style={cardStyle}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-rose-500">Delete Account Permanently</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{ color: 'var(--ws-text-muted)' }}
                className="rounded-lg p-1 hover:opacity-80 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
              Type <strong>{deleteTarget.email}</strong> to permanently remove this account and all
              of its synced data. This cannot be undone.
            </p>
            <input
              type="email"
              required
              placeholder={deleteTarget.email}
              value={deleteConfirmEmail}
              onChange={(e) => setDeleteConfirmEmail(e.target.value)}
              style={inputStyle}
              className="w-full rounded-xl border px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              maxLength={255}
              placeholder="Optional reason (recorded in Admin Actions)"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              style={inputStyle}
              className="w-full rounded-xl border px-3.5 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{ borderColor: 'var(--ws-border)' }}
                className="rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  busyKey !== null ||
                  deleteConfirmEmail.trim().toLowerCase() !== deleteTarget.email.toLowerCase()
                }
                className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-40"
              >
                Delete permanently
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
