import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
} from 'lucide-react';
import { DEMO_ACCOUNT, loginAccount, loginAsDemoAccount } from '../db';
import { useToast } from '../components/ToastContext';
import { AllocatLogo } from '../components/AllocatLogo';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const nextPath = searchParams.get('next') || '/dashboard';
  const registerHref = `/register${
    nextPath !== '/dashboard' ? `?next=${encodeURIComponent(nextPath)}` : ''
  }`;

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
        message: 'Signed in to the Demo Account with sample data ready.',
        tone: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the Demo account.');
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
    <div className="min-h-dvh bg-white text-stone-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Allocat Green Editorial & Demo Panel */}
      <aside className="order-2 lg:order-1 lg:col-span-5 relative overflow-hidden bg-teal-800 text-white px-6 py-12 sm:px-10 sm:py-14 lg:px-12 xl:px-14 flex flex-col justify-between gap-12">
        {/* Subtle Architectural Background Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-6 -left-3 overflow-hidden"
        >
          <span className="text-[clamp(6rem,16vw,12rem)] font-normal tracking-[-0.04em] leading-none text-white/[0.045] whitespace-nowrap">
            Allocat
          </span>
        </div>

        {/* Top Brand + Editorial Headline */}
        <div className="relative z-10 space-y-10">
          <Link to="/" className="hidden lg:inline-flex items-center gap-3 group">
            <AllocatLogo size="md" variant="inverted" />
            <span className="text-xl font-normal tracking-tight text-white">Allocat</span>
          </Link>

          <div className="space-y-4 max-w-md">
            <h1 className="text-4xl sm:text-[2.75rem] font-normal tracking-[-0.025em] text-white leading-[1.08]">
              Welcome back to a <em className="italic text-teal-200">calmer</em> daily
              budget.
            </h1>
            <p className="text-base sm:text-lg text-teal-50/85 leading-relaxed">
              Pick up right where you left off—your wallets, savings goals, upcoming bills,
              and shared group pots are ready whenever you are.
            </p>
          </div>
        </div>

        {/* Bottom Hairline-Separated Demo Account Section */}
        <div className="relative z-10 border-t border-white/20 pt-7 space-y-5 max-w-md">
          <div className="space-y-2">
            <p className="text-sm italic text-teal-200">Want to look around first?</p>
            <p className="text-[15px] text-teal-50/85 leading-relaxed">
              Try the built-in Demo Account—pre-loaded with everyday spending, savings
              goals, and a shared group pot.
            </p>
          </div>

          {/* Clean Ledger-Style Credentials */}
          <dl className="divide-y divide-white/15 border-y border-white/15 text-[15px]">
            <div className="py-2.5 flex items-baseline justify-between gap-4">
              <dt className="text-teal-100/70">Email</dt>
              <dd className="text-white select-all">{DEMO_ACCOUNT.email}</dd>
            </div>
            <div className="py-2.5 flex items-baseline justify-between gap-4">
              <dt className="text-teal-100/70">Password</dt>
              <dd className="text-teal-200 select-all tabular-nums">
                {DEMO_ACCOUNT.password}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleDemoLogin}
              className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-[15px] text-teal-900 hover:bg-teal-50 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Opening demo...' : 'Open demo account'}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={handleFillDemo}
              className="inline-flex items-center rounded-full border border-white/25 px-4 py-2.5 text-[15px] text-white hover:bg-white/10 transition cursor-pointer"
            >
              Fill form
            </button>

            <button
              type="button"
              onClick={handleCopyDemo}
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm text-teal-100/80 hover:text-white transition cursor-pointer"
              aria-label="Copy demo credentials"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal-200" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Right Pure White Editorial Form Canvas */}
      <main className="order-1 lg:order-2 lg:col-span-7 relative overflow-hidden bg-white flex flex-col justify-between min-h-[calc(100svh-120px)] lg:min-h-dvh">
        {/* Subtle Archival Ledger Grid */}
        <div
          className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-80"
          aria-hidden="true"
        />

        {/* Top Utility Navigation */}
        <div className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-10 lg:px-14 pt-6 sm:pt-8">
          <div className="flex items-center gap-4">
            <Link to="/" className="inline-flex lg:hidden items-center gap-2.5">
              <AllocatLogo size="sm" />
              <span className="text-lg font-normal tracking-tight text-stone-900">
                Allocat
              </span>
            </Link>
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-1.5 text-[15px] text-stone-600 hover:text-teal-800 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to homepage
            </Link>
          </div>

          <div className="flex items-center gap-4 text-[15px]">
            <Link
              to="/"
              className="inline-flex lg:hidden items-center gap-1 text-stone-500 hover:text-teal-800 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <span className="hidden sm:inline text-stone-500">New to Allocat?</span>
            <Link
              to={registerHref}
              className="text-teal-800 underline underline-offset-4 decoration-teal-700/40 hover:decoration-teal-800 transition"
            >
              Create account
            </Link>
          </div>
        </div>

        {/* Centered Editorial Sign-In Form */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 lg:px-14 py-10">
          <div className="anim-editorial-rise w-full max-w-md">
            <div className="space-y-2">
              <h2 className="text-4xl sm:text-[2.75rem] font-normal tracking-[-0.025em] text-stone-900 leading-[1.08]">
                Sign in
              </h2>
              <p className="text-base sm:text-lg text-stone-600 leading-relaxed">
                Enter your email and password to open your workspace.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 border-l-2 border-rose-600 bg-rose-50/90 px-4 py-3 text-[15px] text-rose-900"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-1" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[15px] font-normal text-stone-700 mb-2"
                >
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[15px] font-normal text-stone-700 mb-2"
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
                    className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-4 pr-11 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="group w-full inline-flex items-center justify-center gap-2 rounded-full bg-teal-800 px-6 py-3.5 text-base text-white hover:bg-teal-900 transition cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Signing in...' : 'Sign in'}
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                {/* Mobile quick access to Demo without scrolling */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDemoLogin}
                  className="lg:hidden w-full inline-flex items-center justify-center gap-2 rounded-full border border-teal-800/25 bg-white px-6 py-3 text-base text-teal-900 hover:border-teal-800/50 hover:bg-teal-50/50 transition cursor-pointer disabled:opacity-50"
                >
                  Try the demo account
                </button>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-[15px] text-stone-600">
              <span>Don’t have an account yet?</span>
              <Link
                to={registerHref}
                className="group inline-flex items-center gap-1 text-teal-800 hover:text-teal-900 transition"
              >
                Create a free account
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Quiet Footer Trust Line */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-14 pb-6 sm:pb-8 text-center lg:text-left">
          <p className="text-sm text-stone-500">
            Private on your device · Works offline · No bank connection needed
          </p>
        </div>
      </main>
    </div>
  );
}
