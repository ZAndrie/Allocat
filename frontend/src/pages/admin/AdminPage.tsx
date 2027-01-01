import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Database,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  RefreshCw,
  Search,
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
  apiAdminErrors,
  apiAdminOverview,
  apiAdminPruneMaintenance,
  apiAdminReactivateUser,
  apiAdminResolveError,
  apiAdminRevokeUserSessions,
  apiAdminSecurityLogs,
  apiAdminSuspendUser,
  apiAdminUnlockUserLogin,
  apiAdminUpdateBanner,
  apiAdminUsers,
  type AdminActionItem,
  type AdminOverviewResponse,
  type AdminSecurityLogItem,
  type AdminSystemErrorItem,
  type AdminUserItem,
} from '../../api';
import { isColorThemeDark, toLocalDateKey } from '../../core';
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

function formatShortTime(iso: string | null): string {
  if (!iso) return '—';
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

function getInitials(name: string): string {
  return (name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function AdminPage({ state }: AdminPageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isDarkTheme = isColorThemeDark(state.colorTheme);

  const [tab, setTab] = useState<AdminTab>('OVERVIEW');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [overviewFeedMode, setOverviewFeedMode] = useState<'SECURITY' | 'ACTIONS' | 'ERRORS'>('SECURITY');

  // Overview + dashboard snapshot data
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [recentUsers, setRecentUsers] = useState<AdminUserItem[]>([]);
  const [recentLogs, setRecentLogs] = useState<AdminSecurityLogItem[]>([]);
  const [recentActions, setRecentActions] = useState<AdminActionItem[]>([]);
  const [systemErrors, setSystemErrors] = useState<AdminSystemErrorItem[]>([]);

  // Users tab
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersMeta, setUsersMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [userSearch, setUserSearch] = useState('');
  const [userStatus, setUserStatus] = useState<'all' | 'active' | 'suspended'>('all');

  // Security logs tab
  const [logs, setLogs] = useState<AdminSecurityLogItem[]>([]);
  const [logsMeta, setLogsMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [logSearch, setLogSearch] = useState('');
  const [logEventType, setLogEventType] = useState('all');

  // Admin actions tab
  const [actions, setActions] = useState<AdminActionItem[]>([]);
  const [actionsMeta, setActionsMeta] = useState({ current_page: 1, last_page: 1, total: 0 });

  // System controls tab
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

  const loadDashboardSnapshot = useCallback(async () => {
    const token = await getAuthToken();
    if (!token) return;
    const [ov, uRes, lRes, aRes, eRes] = await Promise.all([
      apiAdminOverview(token),
      apiAdminUsers(token, { perPage: 6 }),
      apiAdminSecurityLogs(token, { page: 1 }),
      apiAdminActions(token, 1),
      apiAdminErrors(token, 'unresolved', 1).catch(() => ({ data: [], meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 } })),
    ]);
    setOverview(ov);
    setBannerEnabled(ov.system_notice.enabled);
    setBannerMessage(ov.system_notice.message);
    setBannerTone(ov.system_notice.tone);
    setRecentUsers(uRes.data);
    setRecentLogs(lRes.data);
    setRecentActions(aRes.data);
    setSystemErrors(eRes.data);
  }, []);

  const handleResolveError = async (errorId: number) => {
    const token = await getAuthToken();
    if (!token) return;
    setBusyKey(`err:${errorId}`);
    try {
      const res = await apiAdminResolveError(token, errorId);
      showToast({ message: res.message, tone: 'success' });
      await loadDashboardSnapshot();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not resolve error.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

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
      if (tab === 'OVERVIEW' || tab === 'SYSTEM') await loadDashboardSnapshot();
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
    loadDashboardSnapshot,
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
        if (tab === 'OVERVIEW' || tab === 'SYSTEM') await loadDashboardSnapshot();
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
  }, [tab, loadDashboardSnapshot, loadUsers, loadLogs, loadActions, showToast]);

  // Build 7-day activity bars from recent security logs for the Overview chart
  const sevenDayActivity = useMemo(() => {
    const days: Array<{ key: string; label: string; signIns: number; alerts: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = toLocalDateKey(d);
      const label = d.toLocaleDateString(undefined, { weekday: 'short' });
      days.push({ key, label, signIns: 0, alerts: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));

    for (const ev of recentLogs) {
      if (!ev.created_at) continue;
      const key = toLocalDateKey(ev.created_at);
      const bucket = dayMap.get(key);
      if (!bucket) continue;
      if (
        ev.event_type === 'login_failed' ||
        ev.event_type === 'login_locked' ||
        ev.event_type === 'account_suspended'
      ) {
        bucket.alerts += 1;
      } else if (
        ev.event_type === 'login_success' ||
        ev.event_type === 'google_login' ||
        ev.event_type === 'account_registered'
      ) {
        bucket.signIns += 1;
      }
    }

    const maxCount = Math.max(1, ...days.map((d) => Math.max(d.signIns, d.alerts)));
    return { days, maxCount };
  }, [recentLogs]);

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
      await Promise.all([loadUsers(usersMeta.current_page), loadDashboardSnapshot()]);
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
      await Promise.all([loadUsers(usersMeta.current_page), loadDashboardSnapshot()]);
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
      await Promise.all([loadUsers(usersMeta.current_page), loadDashboardSnapshot()]);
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
      await Promise.all([loadUsers(usersMeta.current_page), loadDashboardSnapshot()]);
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
      await loadDashboardSnapshot();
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
      await loadDashboardSnapshot();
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

  const navTabs: Array<{
    id: AdminTab;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeAlert?: boolean;
  }> = [
    { id: 'OVERVIEW', label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard },
    {
      id: 'USERS',
      label: 'Users',
      mobileLabel: 'Users',
      icon: Users,
      badge: overview?.metrics.total_users,
    },
    {
      id: 'LOGS',
      label: 'Security Logs',
      mobileLabel: 'Logs',
      icon: Activity,
      badge: overview?.metrics.failed_logins_24h || undefined,
      badgeAlert: (overview?.metrics.failed_logins_24h ?? 0) > 0,
    },
    { id: 'ACTIONS', label: 'Admin Actions', mobileLabel: 'Actions', icon: ClipboardList },
    { id: 'SYSTEM', label: 'System Controls', mobileLabel: 'System', icon: Sliders },
  ];

  const tabMeta: Record<AdminTab, { title: string; subtitle: string }> = {
    OVERVIEW: {
      title: 'System Overview',
      subtitle: 'Live platform health, user growth, security posture, and recent activity',
    },
    USERS: {
      title: 'User Accounts',
      subtitle: 'Search members, manage active sessions, unlock logins, or suspend accounts',
    },
    LOGS: {
      title: 'Global Security Logs',
      subtitle: 'Real-time audit stream of sign-ins, failed passwords, lockouts, and resets',
    },
    ACTIONS: {
      title: 'Admin Action History',
      subtitle: 'Permanent audit trail of every administrative action performed on Allocat',
    },
    SYSTEM: {
      title: 'System Controls',
      subtitle: 'Publish workspace announcement banners and run database maintenance cleanup',
    },
  };

  const googlePct =
    overview && overview.metrics.total_users > 0
      ? Math.round((overview.metrics.google_linked_users / overview.metrics.total_users) * 100)
      : 0;

  const adminInitials = getInitials(state.authAccount?.display_name || 'Admin');

  return (
    <div
      data-theme={state.colorTheme}
      data-theme-mode={isDarkTheme ? 'dark' : 'light'}
      style={{ backgroundColor: 'var(--ws-canvas)', color: 'var(--ws-text)' }}
      className="allocat-workspace min-h-dvh flex flex-col md:flex-row"
    >
      {/* Left Admin Sidebar (Matches Allocat WorkspaceLayout) */}
      <aside
        style={{
          backgroundColor: 'var(--ws-sidebar-bg)',
          borderColor: 'var(--ws-sidebar-border)',
          color: 'var(--ws-sidebar-text)',
        }}
        className="hidden md:flex md:w-56 lg:w-60 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-dvh border-r"
      >
        <div className="flex items-center gap-2.5 px-5 h-16">
          <AllocatLogo size="md" variant="inverted" />
          <span
            className="text-xl font-normal tracking-tight leading-none"
            style={{ color: 'var(--ws-sidebar-text)' }}
          >
            Allocat
          </span>
          <span
            style={{
              backgroundColor: 'var(--ws-sidebar-badge-bg)',
              color: 'var(--ws-sidebar-text)',
            }}
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
          >
            Ops
          </span>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navTabs.map(({ id, label, icon: Icon, badge, badgeAlert }) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--ws-sidebar-active-bg)',
                        color: 'var(--ws-sidebar-text)',
                        boxShadow: 'inset 0 0 0 1px var(--ws-sidebar-active-border)',
                      }
                    : { color: 'var(--ws-sidebar-muted)' }
                }
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  isActive ? 'shadow-sm' : 'opacity-80 hover:opacity-100 hover:bg-white/[0.06]'
                }`}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{
                    color: isActive ? 'var(--ws-sidebar-icon-active)' : 'var(--ws-sidebar-muted)',
                  }}
                />
                <span className="flex-1 text-left truncate">{label}</span>
                {typeof badge === 'number' && badge > 0 && (
                  <span
                    style={
                      badgeAlert
                        ? { backgroundColor: 'rgba(244,63,94,0.22)', color: '#FDA4AF' }
                        : {
                            backgroundColor: 'var(--ws-sidebar-badge-bg)',
                            color: 'var(--ws-sidebar-text)',
                          }
                    }
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          <div
            className="pt-4 mt-4 border-t"
            style={{ borderColor: 'var(--ws-sidebar-border)' }}
          >
            <Link
              to="/dashboard"
              style={{ color: 'var(--ws-sidebar-muted)' }}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold opacity-80 hover:opacity-100 hover:bg-white/[0.06] transition"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">Back to App</span>
            </Link>
          </div>
        </nav>

        {/* Bottom Quiet System Health Indicator */}
        <div
          className="px-5 py-4 border-t space-y-1.5 text-xs"
          style={{ borderColor: 'var(--ws-sidebar-border)', color: 'var(--ws-sidebar-muted)' }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium">
            <CheckCircle2
              className={`h-3.5 w-3.5 shrink-0 ${
                overview?.health.db_status === 'degraded' ? 'text-rose-400' : 'text-emerald-400'
              }`}
            />
            <span style={{ color: 'var(--ws-sidebar-text)' }}>
              {overview?.health.db_status === 'degraded'
                ? 'Database degraded'
                : 'All systems healthy'}
            </span>
          </div>
          <p className="text-[11px] tabular-nums">
            {overview
              ? `${overview.health.db_driver.toUpperCase()} · ${overview.health.db_latency_ms} ms · ${overview.health.app_env}`
              : 'Connecting to server…'}
          </p>
        </div>
      </aside>

      {/* Right Column: Top Sticky Bar + Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3"
        >
          {/* Left: Mobile Logo or Active Section Pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex md:hidden items-center gap-2 shrink-0">
              <AllocatLogo size="sm" variant={isDarkTheme ? 'inverted' : 'filled'} />
              <span className="text-base font-semibold">Allocat Ops</span>
            </div>
            <span
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--ws-text-muted)' }}
            >
              <Shield className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
              Private Operations Console
            </span>
          </div>

          {/* Right: Refresh, Admin Pill & Log Out */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void refreshActiveTab()}
              disabled={loading}
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <div
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
                color: 'var(--ws-text)',
              }}
              className="inline-flex items-center gap-2 rounded-full border pl-1.5 pr-3 py-1 text-xs font-semibold"
            >
              <span
                style={{
                  backgroundColor: 'var(--ws-primary)',
                  color: 'var(--ws-primary-fg)',
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold"
              >
                {adminInitials}
              </span>
              <span className="hidden sm:inline max-w-[150px] truncate">
                {state.authAccount?.display_name || 'Admin'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold hover:border-rose-400 hover:text-rose-600 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 pb-24 md:pb-8">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 space-y-5">
            {/* Page Heading */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-normal tracking-[-0.02em] leading-tight">
                  {tabMeta[tab].title}
                </h1>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                  {tabMeta[tab].subtitle}
                </p>
              </div>
              {tab === 'OVERVIEW' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('SYSTEM')}
                    style={{
                      borderColor: 'var(--ws-border)',
                      backgroundColor: 'var(--ws-surface)',
                      color: 'var(--ws-text)',
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold hover:opacity-85 transition cursor-pointer"
                  >
                    <Megaphone className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                    {overview?.system_notice.enabled ? 'Edit Banner' : 'Post Notice'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('USERS')}
                    style={{
                      backgroundColor: 'var(--ws-accent)',
                      color: isDarkTheme ? '#09090B' : '#FFFFFF',
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Manage Users
                  </button>
                </div>
              )}
            </div>

            {/* TAB 1: FULL SYSTEM DASHBOARD */}
            {tab === 'OVERVIEW' && (
              <div className="space-y-4">
                {/* Row 1: 4 Executive KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    {
                      label: 'Total Users',
                      value: overview?.metrics.total_users ?? 0,
                      sub: `+${overview?.metrics.new_users_today ?? 0} today · +${overview?.metrics.new_users_7d ?? 0} this week`,
                      icon: Users,
                    },
                    {
                      label: 'Active Users (7d)',
                      value: overview?.metrics.active_users_7d ?? 0,
                      sub: `${overview?.metrics.active_sessions ?? 0} live session${(overview?.metrics.active_sessions ?? 0) === 1 ? '' : 's'} now`,
                      icon: Activity,
                    },
                    {
                      label: 'Synced Transactions',
                      value: overview?.metrics.total_transactions ?? 0,
                      sub: `${overview?.metrics.total_wallets ?? 0} wallets · ${overview?.metrics.total_buckets ?? 0} goals & pots`,
                      icon: Database,
                    },
                    {
                      label: 'Security Alerts (24h)',
                      value: overview?.metrics.failed_logins_24h ?? 0,
                      sub: `${overview?.metrics.lockouts_24h ?? 0} lockout${(overview?.metrics.lockouts_24h ?? 0) === 1 ? '' : 's'} · ${overview?.metrics.suspended_users ?? 0} suspended`,
                      icon: ShieldAlert,
                      alert:
                        (overview?.metrics.lockouts_24h ?? 0) > 0 ||
                        (overview?.metrics.suspended_users ?? 0) > 0 ||
                        (overview?.metrics.failed_logins_24h ?? 0) > 0,
                    },
                  ].map((stat) => {
                    const StatIcon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        style={cardStyle}
                        className="rounded-2xl border p-4 shadow-2xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className="text-xs font-medium"
                            style={{ color: 'var(--ws-text-muted)' }}
                          >
                            {stat.label}
                          </p>
                          <span
                            style={{
                              backgroundColor: stat.alert
                                ? 'rgba(225,29,72,0.12)'
                                : 'var(--ws-accent-soft)',
                              color: stat.alert ? '#E11D48' : 'var(--ws-accent)',
                            }}
                            className="flex h-7 w-7 items-center justify-center rounded-lg shrink-0"
                          >
                            <StatIcon className="h-3.5 w-3.5" />
                          </span>
                        </div>
                        <p
                          className="text-2xl font-bold tabular-nums leading-none"
                          style={{ color: stat.alert ? '#E11D48' : 'var(--ws-text)' }}
                        >
                          {stat.value.toLocaleString()}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                          {stat.sub}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Row 2: 7-Day Activity Chart (7 cols) + Live System Health & Banner (5 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <section
                    style={cardStyle}
                    className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold">7-Day Sign-In &amp; Alert Activity</h2>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                          Daily authentication events recorded across all users
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: 'var(--ws-accent)' }}
                          />
                          Sign-ins
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-rose-500" />
                          Alerts
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3">
                      {sevenDayActivity.days.map((d) => {
                        const signInHeight =
                          d.signIns > 0
                            ? Math.max(14, Math.round((d.signIns / sevenDayActivity.maxCount) * 100))
                            : 4;
                        const alertHeight =
                          d.alerts > 0
                            ? Math.max(14, Math.round((d.alerts / sevenDayActivity.maxCount) * 100))
                            : 0;
                        return (
                          <div key={d.key} className="flex flex-col items-center gap-1.5 h-full">
                            <div className="flex-1 w-full flex items-end justify-center gap-1">
                              <div
                                title={`${d.label}: ${d.signIns} sign-in${d.signIns === 1 ? '' : 's'}`}
                                style={{
                                  height: `${signInHeight}%`,
                                  backgroundColor:
                                    d.signIns > 0 ? 'var(--ws-accent)' : 'var(--ws-border)',
                                }}
                                className="w-3.5 rounded-t-md transition-all"
                              />
                              {alertHeight > 0 && (
                                <div
                                  title={`${d.label}: ${d.alerts} alert${d.alerts === 1 ? '' : 's'}`}
                                  style={{ height: `${alertHeight}%` }}
                                  className="w-3.5 rounded-t-md bg-rose-500 transition-all"
                                />
                              )}
                            </div>
                            <span
                              className="text-[10px] font-medium"
                              style={{ color: 'var(--ws-text-muted)' }}
                            >
                              {d.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Google vs Email Auth Breakdown Bar */}
                    <div
                      className="pt-3 border-t space-y-1.5"
                      style={{ borderColor: 'var(--ws-border)' }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span style={{ color: 'var(--ws-text-muted)' }}>
                          Google Account Adoption
                        </span>
                        <span className="font-semibold tabular-nums">
                          {overview?.metrics.google_linked_users ?? 0} of{' '}
                          {overview?.metrics.total_users ?? 0} users ({googlePct}%)
                        </span>
                      </div>
                      <div
                        style={{ backgroundColor: 'var(--ws-surface-muted)' }}
                        className="h-2 w-full rounded-full overflow-hidden"
                      >
                        <div
                          style={{
                            width: `${googlePct}%`,
                            backgroundColor: 'var(--ws-accent)',
                          }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                    </div>
                  </section>

                  <section
                    style={cardStyle}
                    className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                          <Database className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                          Infrastructure &amp; Health
                        </h2>
                        <span
                          style={{
                            backgroundColor:
                              overview?.health.db_status === 'degraded'
                                ? 'rgba(225,29,72,0.12)'
                                : 'var(--ws-accent-soft)',
                            color:
                              overview?.health.db_status === 'degraded'
                                ? '#E11D48'
                                : 'var(--ws-accent-text)',
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {overview?.health.db_status === 'degraded' ? 'Degraded' : 'Healthy'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div
                          style={{
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                          }}
                          className="rounded-xl border p-3"
                        >
                          <p style={{ color: 'var(--ws-text-muted)' }}>Database</p>
                          <p className="font-semibold mt-0.5 uppercase">
                            {overview?.health.db_driver ?? '—'}
                          </p>
                        </div>
                        <div
                          style={{
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                          }}
                          className="rounded-xl border p-3"
                        >
                          <p style={{ color: 'var(--ws-text-muted)' }}>Query Latency</p>
                          <p className="font-semibold mt-0.5 tabular-nums">
                            {overview ? `${overview.health.db_latency_ms} ms` : '—'}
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
                          <p className="font-semibold mt-0.5 capitalize">
                            {overview?.health.app_env ?? '—'}
                          </p>
                        </div>
                        <div
                          style={{
                            backgroundColor: 'var(--ws-surface-muted)',
                            borderColor: 'var(--ws-border)',
                          }}
                          className="rounded-xl border p-3"
                        >
                          <p style={{ color: 'var(--ws-text-muted)' }}>Live Sessions</p>
                          <p className="font-semibold mt-0.5 tabular-nums">
                            {overview?.metrics.active_sessions ?? 0} active
                          </p>
                        </div>
                      </div>
                      {/* Production Readiness Pills: Receipt Storage, Email, Webhook Alerts */}
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-semibold">
                        <span
                          style={{
                            backgroundColor: overview?.health.receipt_storage?.persistent
                              ? 'var(--ws-accent-soft)'
                              : 'var(--ws-surface-muted)',
                            color: overview?.health.receipt_storage?.persistent
                              ? 'var(--ws-accent-text)'
                              : 'var(--ws-text-muted)',
                          }}
                          className="rounded-full px-2.5 py-0.5"
                        >
                          Receipts: {overview?.health.receipt_storage?.persistent ? 'Cloud' : 'Local Disk'}
                        </span>
                        <span
                          style={{
                            backgroundColor: overview?.health.mail_configured
                              ? 'var(--ws-accent-soft)'
                              : 'var(--ws-surface-muted)',
                            color: overview?.health.mail_configured
                              ? 'var(--ws-accent-text)'
                              : 'var(--ws-text-muted)',
                          }}
                          className="rounded-full px-2.5 py-0.5"
                        >
                          Email: {overview?.health.mail_configured ? 'Live' : 'Log Only'}
                        </span>
                        <span
                          style={{
                            backgroundColor: overview?.health.alert_webhook_configured
                              ? 'var(--ws-accent-soft)'
                              : 'var(--ws-surface-muted)',
                            color: overview?.health.alert_webhook_configured
                              ? 'var(--ws-accent-text)'
                              : 'var(--ws-text-muted)',
                          }}
                          className="rounded-full px-2.5 py-0.5"
                        >
                          Alerts: {overview?.health.alert_webhook_configured ? 'Webhook On' : 'In-App'}
                        </span>
                      </div>
                    </div>

                    {/* Announcement Banner Mini Card */}
                    <div
                      style={{
                        backgroundColor: 'var(--ws-surface-muted)',
                        borderColor: 'var(--ws-border)',
                      }}
                      className="rounded-xl border p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                          <Megaphone className="h-3.5 w-3.5" style={{ color: 'var(--ws-accent)' }} />
                          System Banner
                        </span>
                        <button
                          type="button"
                          onClick={() => setTab('SYSTEM')}
                          style={{ color: 'var(--ws-accent)' }}
                          className="text-[11px] font-semibold hover:underline cursor-pointer"
                        >
                          Configure →
                        </button>
                      </div>
                      <p className="text-xs leading-snug" style={{ color: 'var(--ws-text-muted)' }}>
                        {overview?.system_notice.enabled && overview.system_notice.message
                          ? `"${overview.system_notice.message}"`
                          : 'Off — no announcement banner is currently shown to users.'}
                      </p>
                    </div>
                  </section>
                </div>

                {/* Row 3: Recent Users (6 cols) + Live Security / Admin Feed (6 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <section
                    style={cardStyle}
                    className="lg:col-span-6 rounded-2xl border p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold">Recent Users</h2>
                      <button
                        type="button"
                        onClick={() => setTab('USERS')}
                        style={{ color: 'var(--ws-accent)' }}
                        className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
                      >
                        View all
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
                      {recentUsers.map((u) => (
                        <div
                          key={u.id}
                          style={{ borderColor: 'var(--ws-border)' }}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={{
                                backgroundColor: 'var(--ws-surface-muted)',
                                color: 'var(--ws-text)',
                              }}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                            >
                              {getInitials(u.display_name)}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold truncate">{u.display_name}</span>
                                {u.is_admin && (
                                  <span
                                    style={{
                                      backgroundColor: 'var(--ws-accent-soft)',
                                      color: 'var(--ws-accent-text)',
                                    }}
                                    className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                                  >
                                    Admin
                                  </span>
                                )}
                              </div>
                              <p
                                className="text-[11px] truncate"
                                style={{ color: 'var(--ws-text-muted)' }}
                              >
                                {u.email}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                u.suspended_at ? 'bg-rose-500/15 text-rose-500' : ''
                              }`}
                              style={
                                !u.suspended_at
                                  ? {
                                      backgroundColor: 'var(--ws-accent-soft)',
                                      color: 'var(--ws-accent-text)',
                                    }
                                  : undefined
                              }
                            >
                              {u.suspended_at ? 'Suspended' : 'Active'}
                            </span>
                            <p
                              className="text-[10px] mt-0.5 tabular-nums"
                              style={{ color: 'var(--ws-text-muted)' }}
                            >
                              {u.accounts_count}w · {u.transactions_count} tx
                            </p>
                          </div>
                        </div>
                      ))}
                      {recentUsers.length === 0 && (
                        <p
                          className="py-6 text-center text-xs"
                          style={{ color: 'var(--ws-text-muted)' }}
                        >
                          No user accounts yet.
                        </p>
                      )}
                    </div>
                  </section>

                  <section
                    style={cardStyle}
                    className="lg:col-span-6 rounded-2xl border p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        style={{
                          backgroundColor: 'var(--ws-surface-muted)',
                          borderColor: 'var(--ws-border)',
                        }}
                        className="inline-flex rounded-full border p-0.5 gap-0.5"
                      >
                        {(
                          [
                            { id: 'SECURITY', label: 'Security Feed' },
                            { id: 'ACTIONS', label: 'Admin Actions' },
                            {
                              id: 'ERRORS',
                              label: `Errors${(overview?.metrics.unresolved_errors ?? 0) > 0 ? ` (${overview?.metrics.unresolved_errors})` : ''}`,
                            },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setOverviewFeedMode(mode.id)}
                            style={
                              overviewFeedMode === mode.id
                                ? { backgroundColor: 'var(--ws-surface)', color: 'var(--ws-text)' }
                                : { color: 'var(--ws-text-muted)' }
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              overviewFeedMode === mode.id ? 'shadow-2xs' : ''
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>

                      {overviewFeedMode !== 'ERRORS' && (
                        <button
                          type="button"
                          onClick={() => setTab(overviewFeedMode === 'SECURITY' ? 'LOGS' : 'ACTIONS')}
                          style={{ color: 'var(--ws-accent)' }}
                          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
                        >
                          View all
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {overviewFeedMode === 'SECURITY' ? (
                      <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
                        {recentLogs.slice(0, 6).map((ev) => {
                          const isAlert =
                            ev.event_type === 'login_failed' ||
                            ev.event_type === 'login_locked' ||
                            ev.event_type === 'account_suspended' ||
                            ev.event_type === 'login_blocked_suspended';
                          return (
                            <div
                              key={ev.id}
                              style={{ borderColor: 'var(--ws-border)' }}
                              className="py-2.5 flex items-start justify-between gap-3 text-xs"
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                {isAlert ? (
                                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />
                                ) : (
                                  <ShieldCheck
                                    className="h-3.5 w-3.5 shrink-0 mt-0.5"
                                    style={{ color: 'var(--ws-accent)' }}
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold truncate">{ev.label}</p>
                                  <p
                                    className="text-[11px] truncate"
                                    style={{ color: 'var(--ws-text-muted)' }}
                                  >
                                    {ev.user_email || 'Unknown'} · {summarizeUa(ev.user_agent)}
                                  </p>
                                </div>
                              </div>
                              <span
                                className="text-[10px] whitespace-nowrap shrink-0"
                                style={{ color: 'var(--ws-text-muted)' }}
                              >
                                {formatShortTime(ev.created_at)}
                              </span>
                            </div>
                          );
                        })}
                        {recentLogs.length === 0 && (
                          <p
                            className="py-6 text-center text-xs"
                            style={{ color: 'var(--ws-text-muted)' }}
                          >
                            No security events recorded yet.
                          </p>
                        )}
                      </div>
                    ) : overviewFeedMode === 'ACTIONS' ? (
                      <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
                        {recentActions.slice(0, 6).map((a) => (
                          <div
                            key={a.id}
                            style={{ borderColor: 'var(--ws-border)' }}
                            className="py-2.5 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold truncate">{a.summary}</p>
                              <p
                                className="text-[11px] truncate"
                                style={{ color: 'var(--ws-text-muted)' }}
                              >
                                By {a.admin_name}
                                {a.reason ? ` · ${a.reason}` : ''}
                              </p>
                            </div>
                            <span
                              className="text-[10px] whitespace-nowrap shrink-0"
                              style={{ color: 'var(--ws-text-muted)' }}
                            >
                              {formatShortTime(a.created_at)}
                            </span>
                          </div>
                        ))}
                        {recentActions.length === 0 && (
                          <p
                            className="py-6 text-center text-xs"
                            style={{ color: 'var(--ws-text-muted)' }}
                          >
                            No admin actions recorded yet.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y" style={{ borderColor: 'var(--ws-border)' }}>
                        {systemErrors.slice(0, 6).map((err) => (
                          <div
                            key={err.id}
                            style={{ borderColor: 'var(--ws-border)' }}
                            className="py-2.5 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-rose-500">
                                  {err.source}
                                </span>
                                <span className="font-semibold truncate">{err.exception_class}</span>
                                <span
                                  className="text-[10px] tabular-nums"
                                  style={{ color: 'var(--ws-text-muted)' }}
                                >
                                  ({err.occurrences}x)
                                </span>
                              </div>
                              <p
                                className="text-[11px] truncate"
                                style={{ color: 'var(--ws-text-muted)' }}
                              >
                                {err.route ? `${err.route} · ` : ''}
                                {err.message}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busyKey === `err:${err.id}`}
                              onClick={() => void handleResolveError(err.id)}
                              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text)' }}
                              className="shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold hover:opacity-80 cursor-pointer disabled:opacity-50"
                            >
                              {busyKey === `err:${err.id}` ? '...' : 'Resolve'}
                            </button>
                          </div>
                        ))}
                        {systemErrors.length === 0 && (
                          <p
                            className="py-6 text-center text-xs"
                            style={{ color: 'var(--ws-text-muted)' }}
                          >
                            Zero unresolved server or client crashes.
                          </p>
                        )}
                      </div>
                    )}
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
                      Page {usersMeta.current_page} of {usersMeta.last_page} ({usersMeta.total}{' '}
                      total)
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
                    <p
                      className="py-10 text-center text-xs"
                      style={{ color: 'var(--ws-text-muted)' }}
                    >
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
                  <h2 className="text-sm font-semibold">Recorded Admin Actions</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                    Every suspension, unlock, session revocation, banner update, and cleanup is
                    logged permanently.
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
                    <p
                      className="py-10 text-center text-xs"
                      style={{ color: 'var(--ws-text-muted)' }}
                    >
                      No admin actions recorded yet.
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* TAB 5: SYSTEM CONTROLS */}
            {tab === 'SYSTEM' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <form
                  onSubmit={handleSaveBanner}
                  style={cardStyle}
                  className="lg:col-span-7 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                          <Megaphone className="h-4 w-4" style={{ color: 'var(--ws-accent)' }} />
                          System Announcement Banner
                        </h2>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--ws-text-muted)' }}>
                          Display a calm notice at the top of signed-in workspaces (e.g., maintenance
                          or update notices).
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
                  </div>

                  <button
                    type="submit"
                    disabled={busyKey === 'banner'}
                    style={{
                      backgroundColor: 'var(--ws-accent)',
                      color: isDarkTheme ? '#09090B' : '#FFFFFF',
                    }}
                    className="w-fit rounded-full px-5 py-2 text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    {busyKey === 'banner' ? 'Saving...' : 'Save Banner Settings'}
                  </button>
                </form>

                <section
                  style={cardStyle}
                  className="lg:col-span-5 rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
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
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav (< md only) */}
      <nav
        aria-label="Mobile admin navigation"
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 py-2"
      >
        <div className="grid grid-cols-5 gap-1">
          {navTabs.map(({ id, mobileLabel, icon: Icon }) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition cursor-pointer"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--ws-accent-soft)',
                        color: 'var(--ws-accent-text)',
                      }
                    : { color: 'var(--ws-text-muted)' }
                }
              >
                <Icon className="h-4.5 w-4.5" />
                <span className="truncate max-w-full">{mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
