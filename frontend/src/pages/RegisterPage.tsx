import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { loginAsDemoAccount, registerAccount } from '../db';
import { useToast } from '../components/ToastContext';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const nextPath = searchParams.get('next') || '/dashboard';

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const account = await registerAccount({ displayName, email, password });
      showToast({
        message: `Account created for ${account.display_name}! Let’s set up your allowance.`,
        tone: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTryDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginAsDemoAccount();
      showToast({ message: 'Signed in as Demo Student Account', tone: 'success' });
      navigate('/dashboard', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F7F9FB] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200/90 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Benefits Panel */}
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
                Start allocating your student allowance smarter.
              </h1>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                Your account keeps its own private wallets, goals, debts, and shared pots
                stored locally—with cloud sync ready for Laravel + Neon later.
              </p>
            </div>

            <div className="space-y-2.5 pt-1 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Isolated personal budget per registered account</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Works offline right in your browser (IndexedDB)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Export JSON backups, CSV ledgers & PDF reports</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
              <Sparkles className="h-3.5 w-3.5" />
              Just testing the system?
            </div>
            <p className="text-[11px] text-slate-300">
              Skip registration and sign in with the pre-populated Demo Student Account.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleTryDemo}
              className="w-full rounded-xl bg-white py-2 text-xs font-extrabold text-slate-900 hover:bg-teal-50 transition cursor-pointer disabled:opacity-50"
            >
              Sign In as Demo Account →
            </button>
          </div>
        </div>

        {/* Right Registration Form */}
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
              <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700">
                Free Student Account
              </span>
            </div>

            <h2 className="text-2xl font-extrabold text-slate-900">Create your account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Register below and you’ll configure your allowance cycle in 30 seconds.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Full Name or Nickname
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="e.g., Juan Dela Cruz"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="juan@university.edu.ph"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Password (min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Create password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-4 pr-10 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                {busy ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Already have an account?</span>
            <Link to="/login" className="font-bold text-teal-700 hover:underline">
              Sign in instead →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
