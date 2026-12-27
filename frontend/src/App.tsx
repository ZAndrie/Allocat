import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { BarChart3, Home, ReceiptText, Split, Wallet } from 'lucide-react';
import { usePocketPaceState } from './db';
import { ToastProvider } from './components/ToastContext';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import { WalletsPage } from './pages/WalletsPage';
import { PlanPage } from './pages/PlanPage';
import { InsightsPage } from './pages/InsightsPage';
import { LedgerPage } from './pages/LedgerPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/wallets', label: 'Wallets', icon: Wallet },
  { to: '/plan', label: 'Plan', icon: Split },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/ledger', label: 'Ledger', icon: ReceiptText },
];

function AppShell() {
  const state = usePocketPaceState();

  if (state.isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7F9FB]">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-xl font-extrabold text-white animate-pulse">
            ₱
          </div>
          <p className="text-xs font-semibold text-slate-500">Loading PocketPace...</p>
        </div>
      </div>
    );
  }

  if (!state.profile || !state.profile.onboarding_completed) {
    return <OnboardingPage />;
  }

  return (
    <div className="min-h-dvh bg-slate-100 sm:py-4">
      <div className="relative mx-auto flex min-h-dvh sm:min-h-[calc(100dvh-2rem)] max-w-[440px] flex-col bg-[#F7F9FB] sm:rounded-3xl sm:border sm:border-slate-200/90 sm:shadow-xl">
        <main className="flex-1 px-4 pt-4 pb-24">
          <Routes>
            <Route path="/" element={<HomePage state={state} />} />
            <Route path="/wallets" element={<WalletsPage state={state} />} />
            <Route path="/plan" element={<PlanPage state={state} />} />
            <Route path="/insights" element={<InsightsPage state={state} />} />
            <Route path="/ledger" element={<LedgerPage state={state} />} />
            <Route path="/settings" element={<SettingsPage state={state} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Sticky Bottom Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="fixed sm:sticky bottom-0 inset-x-0 z-40 mx-auto max-w-[440px] border-t border-slate-200/90 bg-white/95 backdrop-blur-md px-2 py-2 sm:rounded-b-3xl"
        >
          <div className="grid grid-cols-5 gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-700'
                      : 'text-slate-400 hover:text-slate-700'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </BrowserRouter>
  );
}
