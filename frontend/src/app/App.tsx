import type { ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAllocatState, type AllocatState } from '../db';
import { ToastProvider } from '../context/ToastContext';
import { AllocatLogo } from '../components';
import {
  AnalyticsPage,
  DashboardPage,
  LandingPage,
  LedgerPage,
  LoginPage,
  PlanPage,
  RegisterPage,
  SettingsPage,
  SharedPotPublicPage,
  WalletsPage,
} from '../pages';
import { WorkspaceLayout } from './layouts/WorkspaceLayout';

/** Signed-in screens, each rendered inside the workspace layout. */
const WORKSPACE_ROUTES: Array<{
  path: string;
  render: (state: AllocatState) => ReactElement;
}> = [
  { path: '/dashboard', render: (state) => <DashboardPage state={state} /> },
  { path: '/analytics', render: (state) => <AnalyticsPage state={state} /> },
  { path: '/wallets', render: (state) => <WalletsPage state={state} /> },
  { path: '/plan', render: (state) => <PlanPage state={state} /> },
  { path: '/ledger', render: (state) => <LedgerPage state={state} /> },
  { path: '/settings', render: (state) => <SettingsPage state={state} /> },
];

function LoadingScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-3">
        <AllocatLogo size="xl" className="animate-pulse" />
        <p className="text-sm text-stone-500">Loading Allocat...</p>
      </div>
    </div>
  );
}

function AppRoutes() {
  const state = useAllocatState();

  if (state.isLoading) return <LoadingScreen />;

  const guestOnly = (page: ReactElement) =>
    state.isAuthenticated ? <Navigate to="/dashboard" replace /> : page;

  return (
    <Routes>
      {/* Public homepage, shared pot links & authentication */}
      <Route path="/" element={<LandingPage state={state} />} />
      <Route path="/shared/:shareToken" element={<SharedPotPublicPage />} />
      <Route path="/login" element={guestOnly(<LoginPage />)} />
      <Route path="/register" element={guestOnly(<RegisterPage />)} />

      {/* Protected workspace */}
      {WORKSPACE_ROUTES.map(({ path, render }) => (
        <Route
          key={path}
          path={path}
          element={<WorkspaceLayout state={state}>{render(state)}</WorkspaceLayout>}
        />
      ))}

      {/* Legacy redirects & fallback */}
      <Route path="/insights" element={<Navigate to="/analytics" replace />} />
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
