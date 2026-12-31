import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { apiForgotPassword } from '../../api';
import { AllocatLogo, RequiredMark } from '../../components';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiForgotPassword(email.trim());
      setSentMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white text-[#18181B] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Charcoal Brand Panel */}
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
            Get back into your <em className="italic text-[#34D399]">workspace</em> safely.
          </h1>
        </div>

        <p className="relative z-10 text-sm text-[#A1A1AA]/75">
          © {new Date().getFullYear()} Allocat
        </p>
      </aside>

      {/* Right White Canvas */}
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
            <div className="space-y-2">
              <h2 className="text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[#18181B] leading-tight">
                Forgot password
              </h2>
              <p className="text-sm text-[#52525B] leading-relaxed">
                Enter the email address on your account and we’ll send a secure link to choose a new password.
              </p>
            </div>

            {sentMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-[#10B981]/30 bg-[#ECFDF5] px-4 py-3 text-sm text-[#065F46]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669] mt-0.5" />
                <div className="space-y-1">
                  <p>{sentMessage}</p>
                  <p className="text-xs text-[#047857]">
                    Check your inbox and spam folder. Reset links expire after 60 minutes.
                  </p>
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
                  htmlFor="forgot-email"
                  className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                >
                  Email
                  <RequiredMark />
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-4 py-3 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] px-6 py-3 text-base text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-50"
              >
                <Mail className="h-4 w-4" />
                {busy ? 'Sending reset link...' : 'Send reset link'}
              </button>
            </form>

            <p className="text-center text-sm text-[#52525B]">
              Remembered your password?{' '}
              <Link
                to="/login"
                className="text-[#18181B] underline underline-offset-4 decoration-[#10B981]/75 hover:text-[#059669] transition"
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
