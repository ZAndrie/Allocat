import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Gauge,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Radar,
  ShieldCheck,
  Sparkles,
  Split,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { formatPHP, pesosToCents } from '../core';
import {
  DEMO_ACCOUNT,
  loginAsDemoAccount,
  logoutAccount,
  type AllocatState,
} from '../db';
import { useToast } from '../components/ToastContext';

interface LandingPageProps {
  state: AllocatState;
}

export function LandingPage({ state }: LandingPageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [demoBusy, setDemoBusy] = useState(false);

  // Interactive Safe-to-Spend Mini Simulator (runs pure client math live!)
  const [simAllowance, setSimAllowance] = useState('1500');
  const [simDays, setSimDays] = useState('7');
  const [simSavings, setSimSavings] = useState('300');
  const [simSharedPot, setSimSharedPot] = useState('400');

  const isAuthenticated = state.isAuthenticated;

  const simResult = useMemo(() => {
    const totalCash = Math.max(0, pesosToCents(simAllowance));
    const days = Math.max(1, parseInt(simDays || '1', 10) || 1);
    const locked = Math.max(0, pesosToCents(simSavings));
    const shared = Math.max(0, pesosToCents(simSharedPot));
    const spendable = Math.max(0, totalCash - locked);
    const dailyCap = Math.floor(spendable / days);
    const savingsRate =
      totalCash > 0 ? Math.min(100, Math.round((locked / totalCash) * 100)) : 0;

    return {
      totalHeldWithShared: totalCash + shared,
      spendable,
      dailyCap,
      savingsRate,
      days,
      locked,
      shared,
    };
  }, [simAllowance, simDays, simSavings, simSharedPot]);

  const handleLaunchDemo = async () => {
    setDemoBusy(true);
    try {
      await loginAsDemoAccount();
      showToast({
        message: 'Signed in as Demo Testing Account',
        tone: 'success',
      });
      navigate('/dashboard');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logoutAccount();
    showToast({ message: 'Signed out', tone: 'info' });
  };

  return (
    <div className="min-h-dvh bg-[#F7F9FB] text-slate-900 flex flex-col">
      {/* Sticky Top Web Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-lg font-extrabold text-white shadow-xs">
              ₱
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Allocat
              </span>
              <span className="hidden sm:inline-block ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                Personal Finance System
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 text-sm font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="rounded-lg px-3 py-1.5 text-slate-900 bg-slate-100 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="rounded-lg px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="rounded-lg px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              Analytics
            </button>
            <button
              type="button"
              onClick={() => navigate('/wallets')}
              className="rounded-lg px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
            >
              Wallets & Pots
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  <LogIn className="h-4 w-4 text-teal-600" />
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-bold text-teal-800">
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                Dynamic & Customizable Finance Tracker for Everyone
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
                Allocate every unit.{' '}
                <span className="text-teal-600">Know what’s safe to spend today.</span>
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                <strong>Allocat</strong> is a customizable personal finance web system built
                for anyone—professionals, freelancers, households, and students. Pick your
                currency, categories, and modules to manage cashflow, auto-splits, analytics,
                and shared group pots effortlessly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition cursor-pointer"
                    >
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/analytics')}
                      className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-5 py-3.5 text-sm font-bold text-teal-900 hover:bg-teal-100 transition cursor-pointer"
                    >
                      <BarChart3 className="h-4 w-4 text-teal-600" />
                      View Analytics
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/register')}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition cursor-pointer"
                    >
                      Create Free Account
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={handleLaunchDemo}
                      className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-5 py-3.5 text-sm font-bold text-teal-900 hover:bg-teal-100 transition cursor-pointer disabled:opacity-50"
                    >
                      <Zap className="h-4 w-4 text-teal-600" />
                      {demoBusy ? 'Signing in...' : '1-Click Demo Login'}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3.5 text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition cursor-pointer"
                    >
                      <LogIn className="h-4 w-4" />
                      Sign In
                    </button>
                  </>
                )}
              </div>

              {!isAuthenticated && (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600">
                  <span className="font-bold text-teal-700">Demo Account:</span>
                  <code className="font-mono font-semibold text-slate-900">
                    {DEMO_ACCOUNT.email}
                  </code>
                  <span className="text-slate-300">/</span>
                  <code className="font-mono font-semibold text-slate-900">
                    {DEMO_ACCOUNT.password}
                  </code>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  100% Local-First Offline Storage
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  Isolated Per-Account Data
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  JSON / CSV / PDF Exports
                </span>
              </div>
            </div>

            {/* Right Interactive Live Calculator Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-white p-6 sm:p-7 shadow-xl ring-1 ring-slate-200/90 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                      Interactive Preview
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Safe-to-Spend & Isolation Simulator
                    </h2>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    <Gauge className="h-5 w-5" />
                  </div>
                </div>

                {/* Result highlight */}
                <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-teal-950 p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium text-teal-200">
                      Safe to Spend Today
                    </div>
                    <div className="mt-1 text-3xl sm:text-4xl font-extrabold tabular-nums">
                      {formatPHP(simResult.dailyCap)}
                      <span className="text-sm font-semibold text-slate-300"> /day</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-300 tabular-nums">
                      Across {simResult.days} days · {formatPHP(simResult.spendable, { omitDecimalsIfZero: true })} spendable pool
                    </div>
                  </div>
                  <div className="flex sm:flex-col gap-2 text-right">
                    <span className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-teal-200 tabular-nums">
                      <Lock className="h-3.5 w-3.5" />
                      {simResult.savingsRate}% Saved
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-violet-500/25 px-3 py-1.5 text-xs font-bold text-violet-200 tabular-nums">
                      <Users className="h-3.5 w-3.5" />
                      {formatPHP(simResult.shared, { omitDecimalsIfZero: true })} Walled Off
                    </span>
                  </div>
                </div>

                {/* Live Inputs */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      Personal Budget / Income (₱)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={simAllowance}
                      onChange={(e) => setSimAllowance(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      Days Until Next Drop
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={simDays}
                      onChange={(e) => setSimDays(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-indigo-700 mb-1">
                      Auto-Split Locked Savings (₱)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={simSavings}
                      onChange={(e) => setSimSavings(e.target.value)}
                      className="w-full rounded-xl border border-indigo-200 bg-indigo-50/40 px-3 py-2 text-sm font-bold text-indigo-950 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-violet-700 mb-1">
                      Shared Group Pot Held (₱)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={simSharedPot}
                      onChange={(e) => setSimSharedPot(e.target.value)}
                      className="w-full rounded-xl border border-violet-200 bg-violet-50/40 px-3 py-2 text-sm font-bold text-violet-950 tabular-nums focus:border-violet-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-500">
                  Even though your wallet holds{' '}
                  <strong className="text-slate-800 tabular-nums">
                    {formatPHP(simResult.totalHeldWithShared)}
                  </strong>{' '}
                  total, Allocat walls off your locked savings and shared group funds so
                  your daily cap stays honest.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* System Modules Grid */}
        <section className="border-t border-slate-200/80 bg-white py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Core System Modules
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
                Everything you need in one customizable finance workspace
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-left transition hover:border-teal-400 hover:bg-white hover:shadow-md cursor-pointer space-y-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
                  <LayoutDashboard className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Daily Cashflow Dashboard
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Real-time Safe-to-Spend gauge, 1-click quick-log chips with undo, rapid
                  multi-entry, and evening Pocket Sweeps.
                </p>
                <div className="text-xs font-bold text-teal-700 group-hover:underline">
                  Open Dashboard →
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/analytics')}
                className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-left transition hover:border-indigo-400 hover:bg-white hover:shadow-md cursor-pointer space-y-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Radar className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Analytics & Leakage Radar
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Weekly burn-rate variance curves, customizable Savings Rate benchmarks,
                  category breakdowns, anomaly alerts, and Period PDF digests.
                </p>
                <div className="text-xs font-bold text-indigo-700 group-hover:underline">
                  Open Analytics →
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/plan')}
                className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-left transition hover:border-amber-400 hover:bg-white hover:shadow-md cursor-pointer space-y-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Split className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Auto-Splits & Debt Ledger
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pay-yourself-first rules with daily floor guardrails, fixed bill reserves,
                  and bi-directional peer loan tracking.
                </p>
                <div className="text-xs font-bold text-amber-700 group-hover:underline">
                  Open Plan & Debts →
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/wallets')}
                className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-left transition hover:border-violet-400 hover:bg-white hover:shadow-md cursor-pointer space-y-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Milestone Jars & Group Pots
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  25–100% savings goals with live ETA countdowns, plus isolated shared pots
                  with member checklists, receipts, and PDF proof.
                </p>
                <div className="text-xs font-bold text-violet-700 group-hover:underline">
                  Open Wallets & Pots →
                </div>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-slate-200/80 bg-[#F7F9FB] py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="font-semibold text-slate-700">
            Allocat — Customizable Personal Finance & Safe-to-Spend Web System
          </div>
          <div>Local-First IndexedDB · Ready for Laravel + Neon Cloud Sync</div>
        </div>
      </footer>
    </div>
  );
}
