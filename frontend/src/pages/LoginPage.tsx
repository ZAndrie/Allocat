import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { loginAccount, loginAsDemoAccount } from '../db';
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
        message: 'Signed in to the Demo Account.',
        tone: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the Demo account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF9F5] text-[#1C1B18] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Banknote Forest Green Brand Panel — Quiet & Minimal */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#14532D] text-[#FAF9F5] px-12 xl:px-14 py-10 flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-6 -left-3 overflow-hidden"
        >
          <span className="text-[clamp(6rem,15vw,11.5rem)] font-normal tracking-[-0.04em] leading-none text-[#FAF9F5]/[0.05] whitespace-nowrap">
            Allocat
          </span>
        </div>

        <Link to="/" className="relative z-10 inline-flex items-center gap-3 w-fit">
          <AllocatLogo size="md" variant="inverted" />
          <span className="text-xl font-normal tracking-tight text-[#FAF9F5]">Allocat</span>
        </Link>

        <div className="relative z-10 max-w-sm space-y-5">
          <div
            aria-hidden="true"
            style={{ animationDelay: '120ms' }}
            className="anim-rule-draw h-px w-14 bg-[#DFC27D]/75"
          />
          <h1
            style={{ animationDelay: '80ms' }}
            className="anim-editorial-rise text-4xl xl:text-[2.85rem] font-normal tracking-[-0.025em] text-white leading-[1.1]"
          >
            A <em className="italic text-[#DFC27D]">calmer</em> way to manage your money.
          </h1>
        </div>

        <p className="relative z-10 text-sm text-[#E6EFE8]/60">
          © {new Date().getFullYear()} Allocat
        </p>
      </aside>

      {/* Right Warm Ivory Paper Form Canvas */}
      <main className="lg:col-span-7 relative overflow-hidden bg-[#FAF9F5] flex flex-col min-h-dvh">
        <div
          className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-80"
          aria-hidden="true"
        />

        {/* Minimal Top Navigation */}
        <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 lg:px-12 pt-6 sm:pt-8">
          <Link to="/" className="inline-flex lg:hidden items-center gap-2.5">
            <AllocatLogo size="sm" />
            <span className="text-lg font-normal tracking-tight text-[#1C1B18]">
              Allocat
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[15px] text-[#5C5950] hover:text-[#14532D] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to homepage
          </Link>
        </div>

        {/* Centered Clean Sign-In Form */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-8">
          <div className="w-full max-w-sm">
            <h2
              style={{ animationDelay: '40ms' }}
              className="anim-editorial-rise text-4xl font-normal tracking-[-0.025em] text-[#1C1B18] leading-tight"
            >
              Sign in
            </h2>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 border-l-2 border-rose-700 bg-rose-50 px-4 py-2.5 text-[15px] text-rose-900"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700 mt-1" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              style={{ animationDelay: '110ms' }}
              className="anim-editorial-rise mt-7 space-y-5"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[15px] font-normal text-[#45423B] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD7C9] bg-white px-4 py-3 text-base text-[#1C1B18] placeholder:text-[#9A9488] focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/12 focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[15px] font-normal text-[#45423B] mb-1.5"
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
                    className="w-full rounded-xl border border-[#DDD7C9] bg-white py-3 pl-4 pr-11 text-base text-[#1C1B18] placeholder:text-[#9A9488] focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/12 focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#8B8579] hover:text-[#1C1B18] transition cursor-pointer"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#14532D] px-6 py-3 text-base text-[#FAF9F5] hover:bg-[#0F3F22] transition cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div
              style={{ animationDelay: '180ms' }}
              className="anim-editorial-rise"
            >
              <div className="my-5 flex items-center gap-3 text-sm text-[#8B8579]">
                <span
                  style={{ animationDelay: '220ms' }}
                  className="anim-rule-draw h-px flex-1 bg-[#E5E0D5]"
                />
                <span>or</span>
                <span
                  style={{ animationDelay: '220ms' }}
                  className="anim-rule-draw h-px flex-1 bg-[#E5E0D5]"
                />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleDemoLogin}
                className="w-full rounded-full border border-[#14532D]/25 bg-white px-6 py-3 text-base text-[#14532D] hover:border-[#14532D]/50 hover:bg-[#14532D]/[0.04] transition cursor-pointer disabled:opacity-50"
              >
                Continue with demo account
              </button>

              <p className="mt-7 text-center text-[15px] text-[#5C5950]">
                Don’t have an account?{' '}
                <Link
                  to={registerHref}
                  className="text-[#14532D] underline underline-offset-4 decoration-[#C8A253]/70 hover:decoration-[#14532D] transition"
                >
                  Create one
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
