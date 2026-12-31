import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { apiResetPassword } from '../../api';
import { useToast } from '../../context/ToastContext';
import {
  AllocatLogo,
  PasswordStrengthMeter,
  RequiredMark,
  evaluatePasswordStrength,
} from '../../components';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const token = searchParams.get('token') || '';
  const emailFromLink = searchParams.get('email') || '';

  const [email, setEmail] = useState(emailFromLink);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const missingToken = token.trim().length < 32;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (missingToken) {
      setError('This reset link is incomplete or invalid. Please request a fresh one.');
      return;
    }

    const pwCheck = evaluatePasswordStrength(password);
    if (!pwCheck.isValid) {
      setError('Password must be at least 8 characters and include both letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await apiResetPassword({
        email: email.trim(),
        token: token.trim(),
        password,
        passwordConfirmation: confirmPassword,
      });
      showToast({
        message: 'Password updated! Sign in with your new password.',
        tone: 'success',
      });
      const qs = new URLSearchParams({ reset: '1', email: email.trim() });
      navigate(`/login?${qs.toString()}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white text-[#18181B] grid grid-cols-1 lg:grid-cols-12">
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
          <div className="h-px w-14 bg-[#10B981]/85" aria-hidden="true" />
          <h1 className="text-4xl xl:text-[2.7rem] font-normal tracking-[-0.025em] text-white leading-[1.1]">
            Choose a fresh, <em className="italic text-[#34D399]">strong</em> password.
          </h1>
        </div>

        <p className="relative z-10 text-sm text-[#A1A1AA]/75">
          © {new Date().getFullYear()} Allocat
        </p>
      </aside>

      <main className="lg:col-span-7 relative overflow-hidden bg-white flex flex-col min-h-dvh">
        <div
          className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-80"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 lg:px-12 pt-6 sm:pt-8">
          <Link to="/" className="inline-flex lg:hidden items-center gap-2.5">
            <AllocatLogo size="sm" />
            <span className="text-lg font-normal tracking-tight text-[#18181B]">Allocat</span>
          </Link>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-[15px] text-[#52525B] hover:text-[#18181B] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>

        <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-8">
          <div className="w-full max-w-sm space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[#18181B] leading-tight">
                Reset password
              </h2>
              <p className="text-sm text-[#52525B]">
                Resetting your password will sign out all other active devices automatically.
              </p>
            </div>

            {missingToken && (
              <div
                role="alert"
                className="flex items-start gap-2.5 border-l-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-0.5" />
                <div>
                  This password reset link is missing or invalid.{' '}
                  <Link to="/forgot-password" className="font-semibold underline">
                    Request a new link
                  </Link>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 border-l-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-2.5 text-sm text-[#92400E]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                >
                  Email
                  <RequiredMark />
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-4 py-2.5 text-base text-[#18181B] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-password"
                  className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                >
                  New password
                  <RequiredMark />
                </label>
                <div className="relative">
                  <input
                    id="reset-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Min. 8 chars (letters & numbers)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white py-2.5 pl-4 pr-10 text-base text-[#18181B] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#71717A] hover:text-[#18181B] transition cursor-pointer"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm"
                  className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                >
                  Confirm new password
                  <RequiredMark />
                </label>
                <input
                  id="reset-confirm"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-4 py-2.5 text-base text-[#18181B] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                />
              </div>

              <PasswordStrengthMeter password={password} variant="light" />

              <button
                type="submit"
                disabled={busy || missingToken}
                className="w-full rounded-full bg-[#18181B] px-6 py-3 text-base text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-45"
              >
                {busy ? 'Updating password...' : 'Update password'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
