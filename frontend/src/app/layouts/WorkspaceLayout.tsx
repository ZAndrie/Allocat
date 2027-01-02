import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Info,
  LayoutDashboard,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  Settings,
  Split,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import type { SystemNoticeDto } from '../../api';
import { isColorThemeDark } from '../../core';
import { logoutAccount, SYSTEM_NOTICE_STORAGE_KEY, type AllocatState } from '../../db';
import { useToast } from '../../context/ToastContext';
import { AllocatLogo, ExpenseSheet, IncomeSheet } from '../../components';
import { OnboardingPage } from '../../pages';

/**
 * Signed-in app frame: guards auth + onboarding, applies each account's
 * personal color theme and active feature modules, and renders a calm
 * sidebar + sticky top bar with Settings, account, and Log out.
 */
export function WorkspaceLayout({
  state,
  children,
}: {
  state: AllocatState;
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const isDarkTheme = isColorThemeDark(state.colorTheme);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const [systemNotice, setSystemNotice] = useState<SystemNoticeDto | null>(() => {
    try {
      const raw = sessionStorage.getItem(SYSTEM_NOTICE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SystemNoticeDto) : null;
    } catch {
      return null;
    }
  });
  const [dismissedNoticeAt, setDismissedNoticeAt] = useState<string | null>(null);
  const [fabOpen, setFabOpen] = useState(false);
  const [fabExpenseOpen, setFabExpenseOpen] = useState(false);
  const [fabIncomeOpen, setFabIncomeOpen] = useState(false);

  useEffect(() => {
    setFabOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onNotice = (e: Event) => {
      const detail = (e as CustomEvent<SystemNoticeDto>).detail;
      if (detail) setSystemNotice(detail);
    };
    window.addEventListener('allocat:system-notice', onNotice);
    return () => window.removeEventListener('allocat:system-notice', onNotice);
  }, []);

  useEffect(() => {
    if (!state.isAuthenticated || !state.profile?.onboarding_completed) return;
    const root = document.documentElement;
    root.dataset.theme = state.colorTheme;
    root.dataset.themeMode = isDarkTheme ? 'dark' : 'light';
    return () => {
      delete root.dataset.theme;
      delete root.dataset.themeMode;
    };
  }, [state.isAuthenticated, state.profile?.onboarding_completed, state.colorTheme, isDarkTheme]);

  if (!state.isAuthenticated) {
    const target = encodeURIComponent(location.pathname);
    return <Navigate to={`/login?next=${target}`} replace />;
  }

  if (!state.profile || !state.profile.onboarding_completed) {
    return <OnboardingPage defaultName={state.authAccount?.display_name} />;
  }

  // After login on a fresh/cleared browser, wait quietly while initial cloud pull hydrates wallets & buckets
  if (
    state.hasRemoteSession &&
    !state.lastSyncedAt &&
    (!state.defaultAccount || !state.personalBucket)
  ) {
    return (
      <div
        data-theme={state.colorTheme}
        data-theme-mode={isDarkTheme ? 'dark' : 'light'}
        style={{ backgroundColor: 'var(--ws-canvas)', color: 'var(--ws-text)' }}
        className="allocat-workspace min-h-dvh flex items-center justify-center p-6"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <AllocatLogo size="md" variant={isDarkTheme ? 'inverted' : 'filled'} />
          <p className="text-sm font-medium" style={{ color: 'var(--ws-text-muted)' }}>
            Loading your workspace…
          </p>
        </div>
      </div>
    );
  }

  const initials = (state.profile.display_name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const thisMonthPrefix = state.todayDateKey.slice(0, 7);
  const monthlyEntryCount = state.transactions.filter((tx) =>
    tx.occurred_at.startsWith(thisMonthPrefix)
  ).length;

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, visible: true },
    {
      to: '/wallets',
      label: state.modules.showSharedPots ? 'Wallets & Pots' : 'Wallets & Goals',
      icon: Wallet,
      visible: true,
    },
    {
      to: '/plan',
      label:
        state.modules.showPlan && state.modules.showDebtLedger
          ? 'Plan & Debts'
          : state.modules.showDebtLedger
            ? 'Debt Ledger'
            : 'Bills & Splits',
      icon: Split,
      visible: state.modules.showPlan || state.modules.showDebtLedger,
    },
    { to: '/ledger', label: 'Transactions', icon: ReceiptText, visible: true },
    {
      to: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
      visible: state.modules.showAnalytics,
    },
  ].filter((item) => item.visible);

  const sidebarLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive ? 'shadow-sm' : 'opacity-80 hover:opacity-100 hover:bg-white/[0.06]'
    }`;

  const sidebarLinkStyle = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? {
          backgroundColor: 'var(--ws-sidebar-active-bg)',
          color: 'var(--ws-sidebar-text)',
          boxShadow: 'inset 0 0 0 1px var(--ws-sidebar-active-border)',
        }
      : { color: 'var(--ws-sidebar-muted)' };

  const handleLogout = async () => {
    await logoutAccount();
    showToast({ message: 'Signed out successfully', tone: 'info' });
    navigate('/login', { replace: true });
  };

  const mobileGridCols =
    navItems.length <= 3
      ? 'grid-cols-3'
      : navItems.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-5';

  return (
    <div
      data-theme={state.colorTheme}
      data-theme-mode={isDarkTheme ? 'dark' : 'light'}
      style={{ backgroundColor: 'var(--ws-canvas)' }}
      className="allocat-workspace min-h-dvh flex flex-col md:flex-row"
    >
      {/* Distinct Theme-Matched Sidebar */}
      <aside
        style={{
          backgroundColor: 'var(--ws-sidebar-bg)',
          borderColor: 'var(--ws-sidebar-border)',
          color: 'var(--ws-sidebar-text)',
        }}
        className="hidden md:flex md:w-56 lg:w-60 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-dvh border-r"
      >
        {/* Brand — stays inside workspace */}
        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 px-5 h-16 transition hover:opacity-90"
        >
          <AllocatLogo size="md" variant="inverted" />
          <span
            className="text-xl font-normal tracking-tight leading-none"
            style={{ color: 'var(--ws-sidebar-text)' }}
          >
            Allocat
          </span>
        </Link>

        {/* Primary Navigation */}
        <nav aria-label="Primary navigation" className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={sidebarLinkClass} style={sidebarLinkStyle}>
              {({ isActive }) => (
                <>
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{
                      color: isActive ? 'var(--ws-sidebar-icon-active)' : 'var(--ws-sidebar-muted)',
                    }}
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <div
            className="pt-4 mt-4 border-t space-y-1"
            style={{ borderColor: 'var(--ws-sidebar-border)' }}
          >
            <NavLink to="/archive" className={sidebarLinkClass} style={sidebarLinkStyle}>
              {({ isActive }) => (
                <>
                  <Archive
                    className="h-4 w-4 shrink-0"
                    style={{
                      color: isActive ? 'var(--ws-sidebar-icon-active)' : 'var(--ws-sidebar-muted)',
                    }}
                  />
                  <span className="flex-1 truncate">Archive &amp; Trash</span>
                  {state.trashedRecords.length > 0 && (
                    <span
                      style={{
                        backgroundColor: 'var(--ws-sidebar-badge-bg)',
                        color: 'var(--ws-sidebar-text)',
                      }}
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
                    >
                      {state.trashedRecords.length}
                    </span>
                  )}
                </>
              )}
            </NavLink>
            <NavLink to="/settings" className={sidebarLinkClass} style={sidebarLinkStyle}>
              {({ isActive }) => (
                <>
                  <Settings
                    className="h-4 w-4 shrink-0"
                    style={{
                      color: isActive ? 'var(--ws-sidebar-icon-active)' : 'var(--ws-sidebar-muted)',
                    }}
                  />
                  <span>Settings</span>
                </>
              )}
            </NavLink>
          </div>
        </nav>

        {/* Quiet Monthly Summary & Sync Note */}
        <div
          className="px-5 py-4 border-t space-y-2 text-xs"
          style={{ borderColor: 'var(--ws-sidebar-border)', color: 'var(--ws-sidebar-muted)' }}
        >
          <p className="leading-relaxed">
            {monthlyEntryCount > 0
              ? `You’ve logged ${monthlyEntryCount} ${monthlyEntryCount === 1 ? 'entry' : 'entries'} this month.`
              : 'Ready whenever you log your first entry.'}
          </p>
          <div className="flex items-center gap-1.5 text-[11px]">
            {!isOnline ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>
                  {state.pendingSyncCount > 0
                    ? `Offline · ${state.pendingSyncCount} saved locally`
                    : 'Offline — saved locally'}
                </span>
              </>
            ) : state.pendingSyncCount > 0 && !state.hasRemoteSession ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>Sign in online to sync ({state.pendingSyncCount})</span>
              </>
            ) : state.pendingSyncCount > 0 ? (
              <>
                <RefreshCw
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--ws-sidebar-icon-active)' }}
                />
                <span>Syncing {state.pendingSyncCount} changes…</span>
              </>
            ) : (
              <>
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                />
                <span>{state.hasRemoteSession ? 'Cloud synced' : 'Saved on device'}</span>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Right Column: Clean Top Bar + Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3"
        >
          {/* Left: Mobile Logo + Offline pill */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <Link to="/dashboard" className="flex md:hidden items-center gap-2 shrink-0">
              <AllocatLogo size="sm" variant={isDarkTheme ? 'inverted' : 'filled'} />
              <span className="text-base font-normal" style={{ color: 'var(--ws-text)' }}>
                Allocat
              </span>
            </Link>
            {!isOnline && (
              <span
                className="md:hidden inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300 shrink-0"
                title="Working offline — changes are saved on this device"
              >
                <WifiOff className="h-3 w-3 shrink-0" />
                Offline
              </span>
            )}
          </div>

          {/* Right: Mobile Archive, Settings, Account Pill & Immediately Accessible Log Out */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <NavLink
              to="/archive"
              aria-label="Archive & Trash"
              title="Archive & Trash"
              style={({ isActive }) =>
                isActive
                  ? {
                      borderColor: 'var(--ws-accent-border)',
                      backgroundColor: 'var(--ws-accent-soft)',
                      color: 'var(--ws-accent-text)',
                    }
                  : {
                      borderColor: 'var(--ws-border)',
                      backgroundColor: 'var(--ws-surface-muted)',
                      color: 'var(--ws-text-muted)',
                    }
              }
              className="relative md:hidden inline-flex h-8 w-8 items-center justify-center rounded-full border transition hover:opacity-90"
            >
              <Archive className="h-4 w-4" />
              {state.trashedRecords.length > 0 && (
                <span
                  style={{
                    backgroundColor: 'var(--ws-accent)',
                    color: isDarkTheme ? '#09090B' : '#FFFFFF',
                  }}
                  className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums"
                >
                  {state.trashedRecords.length > 9 ? '9+' : state.trashedRecords.length}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/settings"
              title="Account & Settings"
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
                color: 'var(--ws-text)',
              }}
              className="inline-flex items-center gap-2 rounded-full border p-1 sm:pl-1.5 sm:pr-3 sm:py-1 text-xs font-semibold hover:opacity-90 transition"
            >
              <span
                style={{
                  backgroundColor: 'var(--ws-primary)',
                  color: 'var(--ws-primary-fg)',
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold"
              >
                {initials}
              </span>
              <span className="hidden sm:inline max-w-[150px] truncate">
                {state.profile.display_name}
              </span>
            </NavLink>

            <button
              type="button"
              onClick={handleLogout}
              style={{
                borderColor: 'var(--ws-border)',
                color: 'var(--ws-text)',
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 sm:px-3.5 py-1.5 text-xs font-semibold hover:border-rose-400 hover:text-rose-600 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 min-w-0 pb-28 md:pb-8">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 space-y-4">
            {systemNotice?.enabled &&
              systemNotice.message.trim().length > 0 &&
              dismissedNoticeAt !== (systemNotice.updated_at ?? systemNotice.message) && (
                <div
                  role="status"
                  className={`rounded-2xl border px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
                    systemNotice.tone === 'warning'
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : ''
                  }`}
                  style={
                    systemNotice.tone !== 'warning'
                      ? {
                          backgroundColor: 'var(--ws-accent-soft)',
                          borderColor: 'var(--ws-accent-border)',
                          color: 'var(--ws-accent-text)',
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {systemNotice.tone === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Info className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="font-medium leading-snug">{systemNotice.message}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss announcement"
                    onClick={() =>
                      setDismissedNoticeAt(systemNotice.updated_at ?? systemNotice.message)
                    }
                    className="rounded-lg p-1 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Quick-Action Floating '+' Button (< md only) */}
      {(() => {
        const defaultAccount = state.accounts.find((a) => a.is_default) ?? state.accounts[0];
        const personalBucket =
          state.buckets.find((b) => b.bucket_type === 'PERSONAL_SPENDING') ?? state.buckets[0];

        if (!defaultAccount || !personalBucket) return null;

        return (
          <>
            {fabOpen && (
              <div
                aria-hidden="true"
                onClick={() => setFabOpen(false)}
                className="md:hidden fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px] transition-opacity"
              />
            )}

            <div className="md:hidden fixed bottom-[76px] right-4 z-50 flex flex-col items-end gap-2.5">
              {fabOpen && (
                <div className="flex flex-col items-end gap-2 pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFabOpen(false);
                      setFabIncomeOpen(true);
                    }}
                    style={{
                      backgroundColor: 'var(--ws-surface)',
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text)',
                    }}
                    className="inline-flex items-center gap-2.5 rounded-full border pl-3.5 pr-2 py-2 text-xs font-semibold shadow-lg transition active:scale-95 cursor-pointer"
                  >
                    <span>Add Money</span>
                    <span
                      style={{
                        backgroundColor: 'var(--ws-accent)',
                        color: isDarkTheme ? '#09090B' : '#FFFFFF',
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full"
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFabOpen(false);
                      setFabExpenseOpen(true);
                    }}
                    style={{
                      backgroundColor: 'var(--ws-surface)',
                      borderColor: 'var(--ws-border)',
                      color: 'var(--ws-text)',
                    }}
                    className="inline-flex items-center gap-2.5 rounded-full border pl-3.5 pr-2 py-2 text-xs font-semibold shadow-lg transition active:scale-95 cursor-pointer"
                  >
                    <span>Record Expense</span>
                    <span
                      style={{
                        backgroundColor: 'var(--ws-primary)',
                        color: 'var(--ws-primary-fg)',
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                </div>
              )}

              <button
                type="button"
                aria-label={fabOpen ? 'Close quick actions' : 'Add money or record expense'}
                aria-expanded={fabOpen}
                onClick={() => setFabOpen((v) => !v)}
                style={{
                  backgroundColor: 'var(--ws-accent)',
                  color: isDarkTheme ? '#09090B' : '#FFFFFF',
                  boxShadow: '0 8px 24px rgba(16, 24, 40, 0.22)',
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full transition-transform duration-200 active:scale-95 cursor-pointer"
              >
                <Plus
                  className={`h-6 w-6 transition-transform duration-200 ${
                    fabOpen ? 'rotate-45' : ''
                  }`}
                />
              </button>
            </div>

            <ExpenseSheet
              isOpen={fabExpenseOpen}
              onClose={() => setFabExpenseOpen(false)}
              accounts={state.accounts}
              buckets={state.buckets}
              categories={state.categories}
              defaultAccountId={defaultAccount.id}
              defaultBucketId={personalBucket.id}
              simpleWalletMode={state.profile.simple_wallet_mode}
            />

            <IncomeSheet
              isOpen={fabIncomeOpen}
              onClose={() => setFabIncomeOpen(false)}
              profile={state.profile}
              accounts={state.accounts}
              buckets={state.buckets}
              categories={state.categories}
              splitRules={state.splitRules}
              defaultAccountId={defaultAccount.id}
            />
          </>
        );
      })()}

      {/* Mobile Bottom Nav (< md only) */}
      <nav
        aria-label="Mobile navigation"
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 py-2"
      >
        <div className={`grid ${mobileGridCols} gap-1`}>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition"
              style={({ isActive }) =>
                isActive
                  ? {
                      backgroundColor: 'var(--ws-accent-soft)',
                      color: 'var(--ws-accent-text)',
                    }
                  : { color: 'var(--ws-text-muted)' }
              }
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full">{label.split(' ')[0]}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
