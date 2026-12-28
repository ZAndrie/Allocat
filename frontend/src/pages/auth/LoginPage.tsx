import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { loginAccount, loginAsDemoAccount } from '../../db';
import { useToast } from '../../context/ToastContext';
import { AllocatLogo, FieldHint, RequiredMark } from '../../components';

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
    <div className="min-h-dvh bg-white text-[#18181B] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Charcoal Black Brand Panel — Quiet & Minimal */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#18181B] text-white px-12 xl:px-14 py-10 flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-6 -left-3 overflow-hidden"
        >
          <span className="text-[clamp(6rem,15vw,11.5rem)] font-normal tracking-[-0.04em] leading-none text-white/[0.045] whitespace-nowrap">
            Allocat
          </span>
        </div>

        <Link to="/" className="relative z-10 inline-flex items-center gap-3 w-fit">
          <AllocatLogo size="md" variant="inverted" />
          <span className="text-xl font-normal tracking-tight text-white">Allocat</span>
        </Link>

        <div className="relative z-10 max-w-sm space-y-5">
          <div
            aria-hidden="true"
            style={{ animationDelay: '120ms' }}
            className="anim-rule-draw h-px w-14 bg-[#10B981]/85"
          />
          <h1
            style={{ animationDelay: '80ms' }}
            className="anim-editorial-rise text-4xl xl:text-[2.85rem] font-normal tracking-[-0.025em] text-white leading-[1.1]"
          >
            A <em className="italic text-[#34D399]">calmer</em> way to manage your money.
          </h1>
        </div>

        <p className="relative z-10 text-sm text-[#A1A1AA]/75">
          © {new Date().getFullYear()} Allocat
        </p>
      </aside>

      {/* Right Pure White Form Canvas */}
      <main className="lg:col-span-7 relative overflow-hidden bg-white flex flex-col min-h-dvh">
        <div
          className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-80"
          aria-hidden="true"
        />

        {/* Minimal Top Navigation */}
        <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 lg:px-12 pt-6 sm:pt-8">
          <Link to="/" className="inline-flex lg:hidden items-center gap-2.5">
            <AllocatLogo size="sm" />
            <span className="text-lg font-normal tracking-tight text-[#18181B]">
              Allocat
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[15px] text-[#52525B] hover:text-[#18181B] transition-colors"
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
              className="anim-editorial-rise text-4xl font-normal tracking-[-0.025em] text-[#18181B] leading-tight"
            >
              Sign in
            </h2>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 border-l-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-2.5 text-[15px] text-[#92400E]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-1" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              style={{ animationDelay: '110ms' }}
              className="anim-editorial-rise mt-7 space-y-5"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-[15px] font-medium text-[#18181B]"
                  >
                    Email
                    <RequiredMark />
                  </label>
                  <FieldHint>Your registered email</FieldHint>
                </div>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-4 py-3 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-[15px] font-medium text-[#18181B]"
                  >
                    Password
                    <RequiredMark />
                  </label>
                  <FieldHint>Account password</FieldHint>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white py-3 pl-4 pr-11 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#71717A] hover:text-[#18181B] transition cursor-pointer"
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
                className="w-full rounded-full bg-[#18181B] px-6 py-3 text-base text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div
              style={{ animationDelay: '180ms' }}
              className="anim-editorial-rise"
            >
              <div className="my-5 flex items-center gap-3 text-sm text-[#71717A]">
                <span
                  style={{ animationDelay: '220ms' }}
                  className="anim-rule-draw h-px flex-1 bg-[#E4E4E7]"
                />
                <span>or</span>
                <span
                  style={{ animationDelay: '220ms' }}
                  className="anim-rule-draw h-px flex-1 bg-[#E4E4E7]"
                />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleDemoLogin}
                className="w-full rounded-full border border-[#D4D4D8] bg-white px-6 py-3 text-base text-[#18181B] hover:border-[#10B981]/65 hover:bg-[#F4F4F5] transition cursor-pointer disabled:opacity-50"
              >
                Continue with demo account
              </button>

              <p className="mt-7 text-center text-[15px] text-[#52525B]">
                Don’t have an account?{' '}
                <Link
                  to={registerHref}
                  className="text-[#18181B] underline underline-offset-4 decoration-[#10B981]/75 hover:text-[#059669] transition"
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
