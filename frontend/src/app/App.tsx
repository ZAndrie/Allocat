import { Suspense, type ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAllocatState, type AllocatState } from '../db';
import { ToastProvider } from '../context/ToastContext';
import { AllocatLogo, AppErrorBoundary, IdleSessionGuard } from '../components';
import { lazyWithRetry } from '../utils/chunkRecovery';
import { WorkspaceLayout } from './layouts/WorkspaceLayout';

// Route-level code splitting with stale-chunk auto-recovery after new deployments
const LandingPage = lazyWithRetry(() =>
  import('../pages/public/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const SharedPotPublicPage = lazyWithRetry(() =>
  import('../pages/public/SharedPotPublicPage').then((m) => ({
    default: m.SharedPotPublicPage,
  }))
);
const LegalPage = lazyWithRetry(() =>
  import('../pages/public/LegalPage').then((m) => ({ default: m.LegalPage }))
);
const LoginPage = lazyWithRetry(() =>
  import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazyWithRetry(() =>
  import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazyWithRetry(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazyWithRetry(() =>
  import('../pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazyWithRetry(() =>
  import('../pages/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const DashboardPage = lazyWithRetry(() =>
  import('../pages/workspace/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AnalyticsPage = lazyWithRetry(() =>
  import('../pages/workspace/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const WalletsPage = lazyWithRetry(() =>
  import('../pages/workspace/WalletsPage').then((m) => ({ default: m.WalletsPage }))
);
const PlanPage = lazyWithRetry(() =>
  import('../pages/workspace/PlanPage').then((m) => ({ default: m.PlanPage }))
);
const LedgerPage = lazyWithRetry(() =>
  import('../pages/workspace/LedgerPage').then((m) => ({ default: m.LedgerPage }))
);
const ArchiveTrashPage = lazyWithRetry(() =>
  import('../pages/workspace/ArchiveTrashPage').then((m) => ({ default: m.ArchiveTrashPage }))
);
const SettingsPage = lazyWithRetry(() =>
  import('../pages/workspace/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AdminPage = lazyWithRetry(() =>
  import('../pages/admin/AdminPage').then((m) => ({ default: m.AdminPage }))
);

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
  { path: '/archive', render: (state) => <ArchiveTrashPage state={state} /> },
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
    <>
      <IdleSessionGuard enabled={state.isAuthenticated} />
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public homepage, legal docs, shared pot links & authentication */}
          <Route path="/" element={guestOnly(<LandingPage state={state} />)} />
          <Route path="/terms" element={<LegalPage kind="terms" isAuthenticated={state.isAuthenticated} />} />
          <Route path="/privacy" element={<LegalPage kind="privacy" isAuthenticated={state.isAuthenticated} />} />
          <Route path="/shared/:shareToken" element={<SharedPotPublicPage />} />
          <Route path="/login" element={guestOnly(<LoginPage />)} />
          <Route path="/register" element={guestOnly(<RegisterPage />)} />
          <Route path="/forgot-password" element={guestOnly(<ForgotPasswordPage />)} />
          <Route path="/reset-password" element={guestOnly(<ResetPasswordPage />)} />
          <Route path="/verify-email" element={<VerifyEmailPage isAuthenticated={state.isAuthenticated} />} />

          {/* Protected workspace */}
          {WORKSPACE_ROUTES.map(({ path, render }) => (
            <Route
              key={path}
              path={path}
              element={
                <WorkspaceLayout state={state}>
                  <Suspense fallback={<LoadingScreen />}>{render(state)}</Suspense>
                </WorkspaceLayout>
              }
            />
          ))}

          {/* Stealth admin operations route (never linked in UI; non-admins redirect silently) */}
          <Route
            path="/ops"
            element={
              state.isAuthenticated && state.authAccount?.is_admin ? (
                <AdminPage state={state} />
              ) : (
                <Navigate to={state.isAuthenticated ? '/dashboard' : '/'} replace />
              )
            }
          />

          {/* Legacy redirects & fallback */}
          <Route path="/insights" element={<Navigate to="/analytics" replace />} />
          <Route
            path="*"
            element={<Navigate to={state.isAuthenticated ? '/dashboard' : '/'} replace />}
          />
        </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
