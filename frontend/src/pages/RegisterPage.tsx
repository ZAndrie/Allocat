import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { loginAsDemoAccount, registerAccount } from '../db';
import { useToast } from '../components/ToastContext';
import { AllocatLogo } from '../components/AllocatLogo';

const HIGHLIGHTS = [
  { number: '01', text: 'One honest daily spending limit' },
  { number: '02', text: 'Savings goals and upcoming bills protected first' },
  { number: '03', text: 'Shared group pots kept neatly apart' },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const nextPath = searchParams.get('next') || '/dashboard';
  const loginHref = `/login${
    nextPath !== '/dashboard' ? `?next=${encodeURIComponent(nextPath)}` : ''
  }`;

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
        message: `Welcome, ${account.display_name}! Let’s set up your workspace.`,
        tone: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  const handleTryDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginAsDemoAccount();
      showToast({
        message: 'Signed in to the Demo Account with sample data ready.',
        tone: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the Demo account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white text-stone-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Allocat Green Editorial Panel */}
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

        {/* Top Brand + Headline + Quiet 01-03 Cadence */}
        <div className="relative z-10 space-y-10">
          <Link to="/" className="hidden lg:inline-flex items-center gap-3 group">
            <AllocatLogo size="md" variant="inverted" />
            <span className="text-xl font-normal tracking-tight text-white">Allocat</span>
          </Link>

          <div className="space-y-4 max-w-md">
            <h1 className="text-4xl sm:text-[2.75rem] font-normal tracking-[-0.025em] text-white leading-[1.08]">
              Give your money a <em className="italic text-teal-200">clear</em> place from
              day one.
            </h1>
            <p className="text-base sm:text-lg text-teal-50/85 leading-relaxed">
              Choose your currency, payday schedule, and the tools you want—everything stays
              private on your device with no bank logins required.
            </p>
          </div>

          <ol className="divide-y divide-white/15 border-y border-white/15 max-w-md">
            {HIGHLIGHTS.map((item) => (
              <li
                key={item.number}
                className="py-3.5 flex items-baseline gap-4 text-[15px] sm:text-base"
              >
                <span className="text-sm italic text-teal-200/85 tabular-nums">
                  {item.number}
                </span>
                <span className="text-teal-50/90">{item.text}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Bottom Hairline-Separated Demo Account Option */}
        <div className="relative z-10 border-t border-white/20 pt-7 space-y-4 max-w-md">
          <div className="space-y-1.5">
            <p className="text-sm italic text-teal-200">Prefer to look around first?</p>
            <p className="text-[15px] text-teal-50/85 leading-relaxed">
              Skip sign-up and explore the built-in Demo Account with sample wallets, goals,
              and a shared group pot.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleTryDemo}
            className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-[15px] text-teal-900 hover:bg-teal-50 transition cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Opening demo...' : 'Try the demo account'}
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </aside>

      {/* Right Pure White Editorial Sign-Up Form Canvas */}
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
            <span className="hidden sm:inline text-stone-500">Already have an account?</span>
            <Link
              to={loginHref}
              className="text-teal-800 underline underline-offset-4 decoration-teal-700/40 hover:decoration-teal-800 transition"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* Centered Editorial Sign-Up Form */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 lg:px-14 py-8">
          <div className="anim-editorial-rise w-full max-w-md">
            <div className="space-y-2">
              <h2 className="text-4xl sm:text-[2.75rem] font-normal tracking-[-0.025em] text-stone-900 leading-[1.08]">
                Create your account
              </h2>
              <p className="text-base sm:text-lg text-stone-600 leading-relaxed">
                Set up your personal workspace in under a minute.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 border-l-2 border-rose-600 bg-rose-50/90 px-4 py-2.5 text-[15px] text-rose-900"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-1" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-[15px] font-normal text-stone-700 mb-1.5"
                >
                  Full name or nickname
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="e.g., Alex Reyes"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-[15px] font-normal text-stone-700 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-[15px] font-normal text-stone-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Min. 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-4 pr-10 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                    >
                      {showPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-[15px] font-normal text-stone-700 mb-1.5"
                  >
                    Confirm password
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
                    className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="group w-full inline-flex items-center justify-center gap-2 rounded-full bg-teal-800 px-6 py-3.5 text-base text-white hover:bg-teal-900 transition cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Creating account...' : 'Create free account'}
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                {/* Mobile quick access to Demo without scrolling */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleTryDemo}
                  className="lg:hidden w-full inline-flex items-center justify-center gap-2 rounded-full border border-teal-800/25 bg-white px-6 py-3 text-base text-teal-900 hover:border-teal-800/50 hover:bg-teal-50/50 transition cursor-pointer disabled:opacity-50"
                >
                  Try the demo account
                </button>
              </div>
            </form>

            <div className="mt-6 pt-5 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-[15px] text-stone-600">
              <span>Already have an account?</span>
              <Link
                to={loginHref}
                className="group inline-flex items-center gap-1 text-teal-800 hover:text-teal-900 transition"
              >
                Sign in instead
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Quiet Footer Trust Line */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-14 pb-6 sm:pb-8 text-center lg:text-left">
          <p className="text-sm text-stone-500">
            Free personal accounts · Private on your device · No bank connection needed
          </p>
        </div>
      </main>
    </div>
  );
}
