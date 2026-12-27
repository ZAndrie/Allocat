import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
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
import { getCurrencySymbol } from './core';
import { logoutAccount, useAllocatState, type AllocatState } from './db';
import { ToastProvider, useToast } from './components/ToastContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import { WalletsPage } from './pages/WalletsPage';
import { PlanPage } from './pages/PlanPage';
import { AnalyticsPage } from './pages/InsightsPage';
import { LedgerPage } from './pages/LedgerPage';
import { SettingsPage } from './pages/SettingsPage';

const SYSTEM_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/wallets', label: 'Wallets & Pots', icon: Wallet },
  { to: '/plan', label: 'Plan & Debts', icon: Split },
  { to: '/ledger', label: 'Ledger', icon: ReceiptText },
];

function WorkspaceShell({
  state,
  children,
}: {
  state: AllocatState;
  children: React.ReactNode;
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

  const handleLogout = async () => {
    await logoutAccount();
    showToast({ message: 'Signed out successfully', tone: 'info' });
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-[#F7F9FB] text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-68 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-dvh border-r border-slate-200/90 bg-white">
        {/* Brand — links back to Homepage */}
        <Link
          to="/"
          className="flex items-center gap-3 px-5 py-5 border-b border-slate-100 hover:bg-slate-50/70 transition"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-lg font-extrabold text-white shadow-xs">
            {getCurrencySymbol(state.currencyCode)}
          </div>
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-slate-900">
              Allocat
            </div>
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Personal Finance System
            </div>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
        >
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? 'bg-teal-50 text-teal-800 shadow-2xs ring-1 ring-teal-200/70'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            <Home className="h-4.5 w-4.5 shrink-0" />
            <span>Homepage</span>
          </NavLink>

          <div className="pt-2 pb-1 px-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Workspace
          </div>

          {SYSTEM_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 shadow-2xs ring-1 ring-teal-200/70'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="pt-4 mt-4 border-t border-slate-100">
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 shadow-2xs ring-1 ring-teal-200/70'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Settings className="h-4.5 w-4.5 shrink-0" />
              <span>Settings & Backup</span>
            </NavLink>
          </div>
        </nav>

        {/* Sidebar Live Summary & Account Footer */}
        <div className="p-4 border-t border-slate-100 space-y-3">
          {state.safeToSpend && (
            <div className="rounded-2xl bg-slate-900 p-3.5 text-white">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Safe to Spend Today</span>
                <span className="font-semibold text-teal-300">
                  {state.safeToSpend.daysRemaining}d left
                </span>
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums">
                {state.fmt(state.safeToSpend.remainingTodayCents)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                Liquid:{' '}
                {state.fmt(state.safeToSpend.liquidCashCents, {
                  omitDecimalsIfZero: true,
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold text-slate-800">
                  {state.profile.display_name}
                </span>
                {state.authAccount?.is_demo && (
                  <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-teal-800">
                    Demo
                  </span>
                )}
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {state.authAccount?.email}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {!isOnline && (
            <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-amber-700">
              <WifiOff className="h-3.5 w-3.5" />
              Offline mode active
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header (< md) */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur px-4 py-3">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-sm font-extrabold text-white">
            ₱
          </div>
          <span className="text-base font-extrabold text-slate-900">Allocat</span>
        </Link>
        <div className="flex items-center gap-1.5">
          <Link
            to="/"
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600"
          >
            Home
          </Link>
          <NavLink
            to="/settings"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign Out"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-5 md:py-7">
          {children}
        </div>
      </main>

      {/* Mobile Fallback Bottom Nav (< md only) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur px-2 py-2"
      >
        <div className="grid grid-cols-5 gap-1">
          {SYSTEM_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                  isActive ? 'bg-teal-50 text-teal-700' : 'text-slate-400'
                }`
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

function AppRoutes() {
  const state = useAllocatState();

  if (state.isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7F9FB]">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-2xl font-extrabold text-white animate-pulse shadow-sm">
            ₱
          </div>
          <p className="text-sm font-semibold text-slate-500">Loading Allocat...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public Homepage & Auth */}
      <Route path="/" element={<LandingPage state={state} />} />
      <Route
        path="/login"
        element={
          state.isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />
        }
      />
      <Route
        path="/register"
        element={
          state.isAuthenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage />
        }
      />

      {/* Protected Workspace System Routes */}
      <Route
        path="/dashboard"
        element={
          <WorkspaceShell state={state}>
            <HomePage state={state} />
          </WorkspaceShell>
        }
      />
      <Route
        path="/analytics"
        element={
          <WorkspaceShell state={state}>
            <AnalyticsPage state={state} />
          </WorkspaceShell>
        }
      />
      <Route path="/insights" element={<Navigate to="/analytics" replace />} />
      <Route
        path="/wallets"
        element={
          <WorkspaceShell state={state}>
            <WalletsPage state={state} />
          </WorkspaceShell>
        }
      />
      <Route
        path="/plan"
        element={
          <WorkspaceShell state={state}>
            <PlanPage state={state} />
          </WorkspaceShell>
        }
      />
      <Route
        path="/ledger"
        element={
          <WorkspaceShell state={state}>
            <LedgerPage state={state} />
          </WorkspaceShell>
        }
      />
      <Route
        path="/settings"
        element={
          <WorkspaceShell state={state}>
            <SettingsPage state={state} />
          </WorkspaceShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </BrowserRouter>
  );
}
