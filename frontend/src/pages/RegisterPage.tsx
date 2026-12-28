import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { registerAccount } from '../db';
import { useToast } from '../components/ToastContext';
import { AllocatLogo } from '../components/AllocatLogo';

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
        message: `Welcome, ${account.display_name}!`,
        tone: 'success',
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white text-stone-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Allocat Green Brand Panel — Quiet & Minimal */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-teal-800 text-white px-12 xl:px-14 py-10 flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-6 -left-3 overflow-hidden"
        >
          <span className="text-[clamp(6rem,15vw,11.5rem)] font-normal tracking-[-0.04em] leading-none text-white/[0.05] whitespace-nowrap">
            Allocat
          </span>
        </div>

        <Link to="/" className="relative z-10 inline-flex items-center gap-3 w-fit">
          <AllocatLogo size="md" variant="inverted" />
          <span className="text-xl font-normal tracking-tight text-white">Allocat</span>
        </Link>

        <div className="relative z-10 max-w-sm">
          <h1 className="text-4xl xl:text-[2.85rem] font-normal tracking-[-0.025em] text-white leading-[1.1]">
            Give your money a <em className="italic text-teal-200">clear</em> place.
          </h1>
        </div>

        <p className="relative z-10 text-sm text-teal-100/65">
          © {new Date().getFullYear()} Allocat
        </p>
      </aside>

      {/* Right Pure White Form Canvas */}
      <main className="lg:col-span-7 relative overflow-hidden bg-white flex flex-col min-h-dvh">
        <div
          className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-75"
          aria-hidden="true"
        />

        {/* Minimal Top Navigation */}
        <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 lg:px-12 pt-6 sm:pt-8">
          <Link to="/" className="inline-flex lg:hidden items-center gap-2.5">
            <AllocatLogo size="sm" />
            <span className="text-lg font-normal tracking-tight text-stone-900">
              Allocat
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[15px] text-stone-600 hover:text-teal-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to homepage
          </Link>
        </div>

        {/* Centered Clean Sign-Up Form */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-8">
          <div className="anim-editorial-rise w-full max-w-sm">
            <h2 className="text-4xl font-normal tracking-[-0.025em] text-stone-900 leading-tight">
              Create account
            </h2>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 border-l-2 border-rose-600 bg-rose-50 px-4 py-2.5 text-[15px] text-rose-900"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-1" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-[15px] font-normal text-stone-700 mb-1.5"
                >
                  Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Your name"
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
                  Email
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      placeholder="Min. 6 chars"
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
                    placeholder="Repeat"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-800 focus:ring-2 focus:ring-teal-800/12 focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-full bg-teal-800 px-6 py-3 text-base text-white hover:bg-teal-900 transition cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Creating account...' : 'Create account'}
                </button>
              </div>
            </form>

            <p className="mt-7 text-center text-[15px] text-stone-600">
              Already have an account?{' '}
              <Link
                to={loginHref}
                className="text-teal-800 underline underline-offset-4 decoration-teal-700/40 hover:decoration-teal-800 transition"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
