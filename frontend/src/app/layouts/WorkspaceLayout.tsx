import type { ReactNode } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Home,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  Split,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { isColorThemeDark } from '../../core';
import { logoutAccount, type AllocatState } from '../../db';
import { useToast } from '../../context/ToastContext';
import { AllocatLogo } from '../../components';
import { OnboardingPage } from '../../pages';

/**
 * Signed-in app frame: guards auth + onboarding, applies each account's
 * personal color theme and active feature modules, and renders navigation.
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
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (!state.isAuthenticated) {
    const target = encodeURIComponent(location.pathname);
    return <Navigate to={`/login?next=${target}`} replace />;
  }

  if (!state.profile || !state.profile.onboarding_completed) {
    return <OnboardingPage defaultName={state.authAccount?.display_name} />;
  }

  const isDarkTheme = isColorThemeDark(state.colorTheme);
  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, visible: true },
    {
      to: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
      visible: state.modules.showAnalytics,
    },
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
    { to: '/ledger', label: 'Ledger', icon: ReceiptText, visible: true },
  ].filter((item) => item.visible);

  const sidebarLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive
        ? 'shadow-2xs'
        : 'opacity-75 hover:opacity-100'
    }`;

  const sidebarLinkStyle = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? {
          backgroundColor: 'var(--ws-accent-soft)',
          color: 'var(--ws-accent-text)',
          boxShadow: 'inset 0 0 0 1px var(--ws-accent-border)',
        }
      : { color: 'var(--ws-text-muted)' };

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
      className="allocat-workspace min-h-dvh flex flex-col md:flex-row"
    >
      {/* Desktop Left Sidebar */}
      <aside
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="hidden md:flex md:w-64 lg:w-68 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-dvh border-r"
      >
        {/* Brand — links back to Homepage */}
        <Link
          to="/"
          style={{ borderColor: 'var(--ws-border)' }}
          className="flex items-center gap-3 px-5 py-5 border-b transition hover:opacity-90"
        >
          <AllocatLogo size="lg" variant={isDarkTheme ? 'inverted' : 'filled'} />
          <div className="min-w-0">
            <div className="text-lg font-normal tracking-tight" style={{ color: 'var(--ws-text)' }}>
              Allocat
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--ws-text-muted)' }}>
              Personal Finance
            </div>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <NavLink to="/" end className={sidebarLinkClass} style={sidebarLinkStyle}>
            <Home className="h-4.5 w-4.5 shrink-0" />
            <span>Homepage</span>
          </NavLink>

          <div
            className="pt-2 pb-1 px-3.5 text-[10px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--ws-text-muted)' }}
          >
            Workspace
          </div>

          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={sidebarLinkClass} style={sidebarLinkStyle}>
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="pt-4 mt-4 border-t" style={{ borderColor: 'var(--ws-border)' }}>
            <NavLink to="/settings" className={sidebarLinkClass} style={sidebarLinkStyle}>
              <Settings className="h-4.5 w-4.5 shrink-0" />
              <span>Preferences &amp; Settings</span>
            </NavLink>
          </div>
        </nav>

        {/* Sidebar Live Summary & Account Footer */}
        <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--ws-border)' }}>
          {state.safeToSpend && (
            <div
              style={{
                backgroundColor: 'var(--ws-primary)',
                color: 'var(--ws-primary-fg)',
              }}
              className="rounded-2xl p-3.5"
            >
              <div className="flex items-center justify-between text-[11px] opacity-75">
                <span>Safe to Spend Today</span>
                <span className="font-semibold" style={{ color: 'var(--ws-accent)' }}>
                  {state.safeToSpend.daysRemaining}d left
                </span>
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums">
                {state.fmt(state.safeToSpend.remainingTodayCents)}
              </div>
              <div className="mt-1 text-[11px] opacity-75 tabular-nums">
                Liquid:{' '}
                {state.fmt(state.safeToSpend.liquidCashCents, { omitDecimalsIfZero: true })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold" style={{ color: 'var(--ws-text)' }}>
                  {state.profile.display_name}
                </span>
                {state.authAccount?.is_demo && (
                  <span
                    style={{
                      backgroundColor: 'var(--ws-accent-soft)',
                      color: 'var(--ws-accent-text)',
                    }}
                    className="rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase"
                  >
                    Demo
                  </span>
                )}
              </div>
              <div className="truncate text-[11px]" style={{ color: 'var(--ws-text-muted)' }}>
                {state.authAccount?.email}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border hover:border-rose-300 hover:text-rose-500 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {!isOnline && (
            <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-amber-600">
              <WifiOff className="h-3.5 w-3.5" />
              Offline mode active
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header (< md) */}
      <header
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3"
      >
        <Link to="/" className="flex items-center gap-2">
          <AllocatLogo size="sm" variant={isDarkTheme ? 'inverted' : 'filled'} />
          <span className="text-lg font-normal" style={{ color: 'var(--ws-text)' }}>
            Allocat
          </span>
        </Link>
        <div className="flex items-center gap-1.5">
          <Link
            to="/"
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
            className="rounded-xl border px-2.5 py-1.5 text-xs font-bold"
          >
            Home
          </Link>
          <NavLink
            to="/settings"
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
            className="flex h-8 w-8 items-center justify-center rounded-xl border"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign Out"
            style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
            className="flex h-8 w-8 items-center justify-center rounded-xl border hover:text-rose-500"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-5 md:py-7">{children}</div>
      </main>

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
