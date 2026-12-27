import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Sparkles,
} from 'lucide-react';
import { DEMO_ACCOUNT, loginAccount, loginAsDemoAccount } from '../db';
import { useToast } from '../components/ToastContext';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const nextPath = searchParams.get('next') || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const acc = await loginAccount({ email, password });
      showToast({ message: `Welcome back, ${acc.display_name}!`, tone: 'success' });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginAsDemoAccount();
      showToast({
        message: 'Signed in as Demo Student Account (full test data ready)',
        tone: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in to Demo account.');
    } finally {
      setBusy(false);
    }
  };

  const handleFillDemo = () => {
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    setError(null);
  };

  const handleCopyDemo = async () => {
    try {
      await navigator.clipboard.writeText(
        `Email: ${DEMO_ACCOUNT.email}\nPassword: ${DEMO_ACCOUNT.password}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      handleFillDemo();
    }
  };

  return (
    <div className="min-h-dvh bg-[#F7F9FB] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200/90 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Demo Account Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-7 sm:p-8 text-white flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 text-lg font-extrabold text-white shadow-sm">
                ₱
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight">Allocat</div>
                <div className="text-[11px] text-teal-200/80">Student Finance System</div>
              </div>
            </Link>

            <div>
              <h1 className="text-2xl font-extrabold leading-tight">
                Welcome back to your campus cashflow hub.
              </h1>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                Sign in to access your Dashboard, Analytics & Leakage Radar, Wallets, Auto-Split
                Rules, Debt Ledger, and Isolated Shared Group Pots.
              </p>
            </div>
          </div>

          {/* Built-in Demo Testing Account Card */}
          <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
                <Sparkles className="h-3.5 w-3.5" />
                Demo Testing Account
              </span>
              <button
                type="button"
                onClick={handleCopyDemo}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/20 cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3 text-teal-300" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <p className="text-[11px] text-slate-300">
              Pre-loaded with 2 weeks of student transactions, goals, peer debts, and a Thesis
              Group Pot to test the entire system:
            </p>

            <div className="rounded-xl bg-slate-950/50 px-3 py-2.5 font-mono text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Email:</span>
                <span className="font-bold text-white">{DEMO_ACCOUNT.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Password:</span>
                <span className="font-bold text-teal-300">{DEMO_ACCOUNT.password}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleFillDemo}
                className="rounded-xl border border-white/20 bg-white/5 py-2 text-xs font-bold text-white hover:bg-white/15 transition cursor-pointer"
              >
                Auto-Fill Form
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDemoLogin}
                className="rounded-xl bg-teal-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400 transition cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Signing in...' : '1-Click Demo →'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-teal-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Homepage
              </Link>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                <KeyRound className="h-3 w-3 text-teal-600" />
                Local Auth
              </span>
            </div>

            <h2 className="text-2xl font-extrabold text-slate-900">Sign in to Allocat</h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter your registered email and password, or use the Demo account on the left.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="student@university.edu.ph"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-4 pr-11 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>New to Allocat?</span>
            <Link
              to={`/register${nextPath !== '/dashboard' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
              className="font-bold text-teal-700 hover:underline"
            >
              Create a free student account →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
