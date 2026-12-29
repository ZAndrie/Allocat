import type { ReactNode } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Home,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  RefreshCw,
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

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/analytics': 'Analytics',
  '/wallets': 'Wallets & Pots',
  '/plan': 'Plan & Debts',
  '/ledger': 'Ledger',
  '/settings': 'Settings',
};

/**
 * Signed-in app frame: guards auth + onboarding, applies each account's
 * personal color theme and active feature modules, and renders navigation
 * with an always-accessible top bar (account + Log out).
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
  const currentPageTitle = ROUTE_TITLES[location.pathname] ?? 'Workspace';

  const initials = (state.profile.display_name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, visible: true },
    {
      to: '/wallets',
      label: state.modules.showSharedPots ? 'Wallets & Pots' : 'Wallets & Goals',
      icon: Wallet,
      visible: true,
    },
    { to: '/ledger', label: 'Ledger', icon: ReceiptText, visible: true },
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
    {
      to: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
      visible: state.modules.showAnalytics,
    },
  ].filter((item) => item.visible);

  const sidebarLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
      isActive ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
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
      {/* Clean, Slim Desktop Left Sidebar */}
      <aside
        style={{
          backgroundColor: 'var(--ws-surface)',
          borderColor: 'var(--ws-border)',
        }}
        className="hidden md:flex md:w-56 lg:w-60 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-dvh border-r"
      >
        {/* Brand */}
        <Link
          to="/"
          style={{ borderColor: 'var(--ws-border)' }}
          className="flex items-center gap-2.5 px-5 h-16 border-b transition hover:opacity-90"
        >
          <AllocatLogo size="md" variant={isDarkTheme ? 'inverted' : 'filled'} />
          <div className="min-w-0">
            <div
              className="text-lg font-normal tracking-tight leading-none"
              style={{ color: 'var(--ws-text)' }}
            >
              Allocat
            </div>
            <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--ws-text-muted)' }}>
              Personal Finance
            </div>
          </div>
        </Link>

        {/* Primary Navigation */}
        <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={sidebarLinkClass} style={sidebarLinkStyle}>
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}

          <div className="pt-4 mt-4 border-t space-y-1" style={{ borderColor: 'var(--ws-border)' }}>
            <NavLink to="/settings" className={sidebarLinkClass} style={sidebarLinkStyle}>
              <Settings className="h-4 w-4 shrink-0" />
              <span>Settings</span>
            </NavLink>
            <NavLink to="/" end className={sidebarLinkClass} style={sidebarLinkStyle}>
              <Home className="h-4 w-4 shrink-0" />
              <span>Homepage</span>
            </NavLink>
          </div>
        </nav>

        {/* Quiet Sync Status Footer */}
        <div
          className="px-4 py-3 border-t flex items-center gap-2 text-[11px]"
          style={{ borderColor: 'var(--ws-border)', color: 'var(--ws-text-muted)' }}
        >
          {!isOnline ? (
            <>
              <WifiOff className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span>Offline — saved locally</span>
            </>
          ) : state.pendingSyncCount > 0 ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
              <span>Syncing {state.pendingSyncCount} changes…</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ws-accent)' }} />
              <span>{state.hasRemoteSession ? 'Cloud synced' : 'Saved on device'}</span>
            </>
          )}
        </div>
      </aside>

      {/* Right Column: Top Utility Bar + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Always-Visible Top Bar (Desktop + Mobile) with Prominent Log Out */}
        <header
          style={{
            backgroundColor: 'var(--ws-surface)',
            borderColor: 'var(--ws-border)',
          }}
          className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3"
        >
          {/* Left: Mobile Brand OR Desktop Page Context */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link to="/" className="flex md:hidden items-center gap-2 shrink-0">
              <AllocatLogo size="sm" variant={isDarkTheme ? 'inverted' : 'filled'} />
              <span className="text-base font-normal" style={{ color: 'var(--ws-text)' }}>
                Allocat
              </span>
            </Link>
            <span
              className="hidden md:inline-block text-sm font-semibold truncate"
              style={{ color: 'var(--ws-text)' }}
            >
              {currentPageTitle}
            </span>
            {!isOnline && (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600">
                <WifiOff className="h-3 w-3" />
                Offline
              </span>
            )}
          </div>

          {/* Right: Account Profile Link + Immediately Accessible Log Out Button */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <NavLink
              to="/settings"
              title="Account & Settings"
              style={{
                borderColor: 'var(--ws-border)',
                backgroundColor: 'var(--ws-surface-muted)',
                color: 'var(--ws-text)',
              }}
              className="inline-flex items-center gap-2 rounded-full border pl-1.5 pr-3 py-1 text-xs font-semibold hover:opacity-90 transition"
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
              <span className="hidden sm:inline max-w-[160px] truncate">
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
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold hover:border-rose-400 hover:text-rose-600 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 min-w-0 pb-24 md:pb-8">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 md:py-6">
            {children}
          </div>
        </main>
      </div>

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
