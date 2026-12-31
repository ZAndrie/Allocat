import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import {
  GOOGLE_AUTH_SCOPES,
  preloadGoogleIdentityScript,
  requestGoogleAuthCode,
  warmUpApi,
} from '../../api';
import { LEGAL_POLICY_VERSION } from '../../content/legal';
import { loginWithGoogleAccount, registerAccount } from '../../db';
import { useToast } from '../../context/ToastContext';
import {
  AllocatLogo,
  GoogleAuthButton,
  LegalDocumentModal,
  OptionalTag,
  PasswordStrengthMeter,
  RequiredMark,
  evaluatePasswordStrength,
} from '../../components';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const nextPath = searchParams.get('next') || '/dashboard';
  const loginHref = `/login${
    nextPath !== '/dashboard' ? `?next=${encodeURIComponent(nextPath)}` : ''
  }`;

  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [email, setEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsHighlight, setTermsHighlight] = useState(false);
  const [legalModalDoc, setLegalModalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);

  // Pre-warm Azure Container Apps, Neon PostgreSQL, and Google's sign-in script while the user fills the form
  useEffect(() => {
    warmUpApi();
    preloadGoogleIdentityScript();
  }, []);

  useEffect(() => {
    if (!busy) {
      setWakingServer(false);
      return;
    }
    const timer = window.setTimeout(() => setWakingServer(true), 3000);
    return () => window.clearTimeout(timer);
  }, [busy]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTermsHighlight(false);

    if (!acceptedTerms) {
      setTermsHighlight(true);
      setError('Please read and agree to the Terms of Service and Privacy Policy before registering.');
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
      const account = await registerAccount({
        lastName,
        firstName,
        middleInitial,
        email,
        contactNumber,
        password,
        passwordConfirmation: confirmPassword,
        acceptedTerms: true,
        termsVersion: LEGAL_POLICY_VERSION,
        autoSignIn: false,
      });
      showToast({
        message: 'Account created! Please sign in to continue.',
        tone: 'success',
      });
      const params = new URLSearchParams({
        registered: '1',
        email: account.email,
      });
      if (nextPath !== '/dashboard') {
        params.set('next', nextPath);
      }
      navigate(`/login?${params.toString()}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError(null);
    setTermsHighlight(false);
    if (!acceptedTerms) {
      setTermsHighlight(true);
      setError('Please read and agree to the Terms of Service and Privacy Policy before continuing with Google.');
      return;
    }
    setGoogleBusy(true);
    try {
      const code = await requestGoogleAuthCode(GOOGLE_AUTH_SCOPES);
      const account = await loginWithGoogleAccount(code, {
        acceptedTerms: true,
        termsVersion: LEGAL_POLICY_VERSION,
      });
      showToast({ message: `Welcome, ${account.display_name}!`, tone: 'success' });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-up failed.');
    } finally {
      setGoogleBusy(false);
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
            Give your money a <em className="italic text-[#34D399]">clear</em> place.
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
        <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 lg:px-12 pt-6 sm:pt-7">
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

        {/* Centered Clean Sign-Up Form */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-6">
          <div className="w-full max-w-[29rem]">
            <h2
              style={{ animationDelay: '40ms' }}
              className="anim-editorial-rise text-4xl font-normal tracking-[-0.025em] text-[#18181B] leading-tight"
            >
              Create account
            </h2>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 border-l-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-2.5 text-[15px] text-[#92400E]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-1" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              style={{ animationDelay: '110ms' }}
              className="anim-editorial-rise mt-6 space-y-3.5"
            >
              {/* Name Row: Last Name, First Name, Middle Initial (Optional) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="reg-last-name"
                    className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                  >
                    Last name
                    <RequiredMark />
                  </label>
                  <input
                    id="reg-last-name"
                    type="text"
                    required
                    autoComplete="family-name"
                    placeholder="Dela Cruz"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="reg-first-name"
                    className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                  >
                    First name
                    <RequiredMark />
                  </label>
                  <input
                    id="reg-first-name"
                    type="text"
                    required
                    autoComplete="given-name"
                    placeholder="Juan"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="reg-middle-initial"
                    className="flex items-center gap-1 text-[15px] font-normal text-[#52525B] mb-1.5 whitespace-nowrap"
                  >
                    <span>M.I.</span>
                    <OptionalTag />
                  </label>
                  <input
                    id="reg-middle-initial"
                    type="text"
                    maxLength={2}
                    autoComplete="additional-name"
                    placeholder="e.g., M"
                    value={middleInitial}
                    onChange={(e) =>
                      setMiddleInitial(
                        e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase()
                      )
                    }
                    className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:bg-white focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                >
                  Email
                  <RequiredMark />
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                />
              </div>

              {/* Contact Number */}
              <div>
                <label
                  htmlFor="reg-contact"
                  className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                >
                  Contact number
                  <RequiredMark />
                </label>
                <input
                  id="reg-contact"
                  type="tel"
                  inputMode="tel"
                  required
                  autoComplete="tel"
                  placeholder="0917 123 4567"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                />
              </div>

              {/* Password & Confirm Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                  >
                    Password
                    <RequiredMark />
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPw ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Min. 8 chars (letters & numbers)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-[#D4D4D8] bg-white py-2.5 pl-3.5 pr-10 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#71717A] hover:text-[#18181B] transition cursor-pointer"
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
                    className="block text-[15px] font-medium text-[#18181B] mb-1.5"
                  >
                    Confirm password
                    <RequiredMark />
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/12 focus:outline-none transition"
                  />
                </div>
              </div>

              <PasswordStrengthMeter password={password} variant="light" />

              {/* Required Terms of Service & Privacy Policy Consent */}
              <div
                className={`rounded-xl border px-3.5 py-3 transition ${
                  termsHighlight && !acceptedTerms
                    ? 'border-[#F59E0B] bg-[#FFFBEB] ring-2 ring-[#F59E0B]/20'
                    : acceptedTerms
                      ? 'border-[#10B981]/40 bg-[#ECFDF5]/50'
                      : 'border-[#E4E4E7] bg-[#FAFAFA]'
                }`}
              >
                <label
                  htmlFor="reg-accept-terms"
                  className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#3F3F46] cursor-pointer select-none"
                >
                  <input
                    id="reg-accept-terms"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (e.target.checked) setTermsHighlight(false);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D4D4D8] accent-[#18181B] cursor-pointer"
                  />
                  <span>
                    I have read and agree to the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalModalDoc('terms');
                      }}
                      className="font-medium text-[#18181B] underline underline-offset-4 decoration-[#10B981]/80 hover:text-[#059669] transition cursor-pointer"
                    >
                      Terms of Service
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalModalDoc('privacy');
                      }}
                      className="font-medium text-[#18181B] underline underline-offset-4 decoration-[#10B981]/80 hover:text-[#059669] transition cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                    .<RequiredMark />
                  </span>
                </label>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={busy || !acceptedTerms}
                  className="w-full rounded-full bg-[#18181B] px-6 py-3 text-base text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {busy
                    ? wakingServer
                      ? 'Waking up server...'
                      : 'Creating account...'
                    : 'Create account'}
                </button>
              </div>
            </form>

            <div
              style={{ animationDelay: '160ms' }}
              className="anim-editorial-rise mt-5 space-y-4"
            >
              <div className="flex items-center gap-3 text-xs uppercase tracking-[0.14em] text-[#71717A]">
                <span className="h-px flex-1 bg-[#E4E4E7]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[#E4E4E7]" />
              </div>

              <GoogleAuthButton
                label="Continue with Google"
                busy={googleBusy}
                disabled={busy}
                onClick={() => void handleGoogleSignUp()}
              />

              <p className="text-center text-[15px] text-[#52525B]">
                Already have an account?{' '}
                <Link
                  to={loginHref}
                  className="text-[#18181B] underline underline-offset-4 decoration-[#10B981]/75 hover:text-[#059669] transition"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>

      <LegalDocumentModal
        open={legalModalDoc !== null}
        docType={legalModalDoc ?? 'terms'}
        onSwitchDoc={(doc) => setLegalModalDoc(doc)}
        onClose={() => setLegalModalDoc(null)}
        onAcceptAndClose={() => {
          setAcceptedTerms(true);
          setTermsHighlight(false);
          setError(null);
          setLegalModalDoc(null);
        }}
      />
    </div>
  );
}
