import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUp, ChevronDown, Download, Menu, X } from 'lucide-react';
import type { AllocatState } from '../db';
import { BrandMark } from '../components/landing/BrandMark';

interface LandingPageProps {
  state: AllocatState;
}

const NAV_LINKS = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'features', label: 'Features' },
  { id: 'questions', label: 'Questions' },
] as const;

type SectionId = 'top' | (typeof NAV_LINKS)[number]['id'];

const STEPS = [
  {
    number: '01',
    titleStart: 'Set aside what ',
    titleEmphasis: 'matters',
    titleEnd: ' first',
    body: 'When payday or your allowance arrives, tuck away money for savings goals, upcoming bills, and debts before everyday spending begins.',
  },
  {
    number: '02',
    titleStart: 'See one ',
    titleEmphasis: 'honest',
    titleEnd: ' daily limit',
    body: 'What remains is divided across the days until your next income. Spend less today and carry the extra into tomorrow, or sweep it into savings at night.',
  },
  {
    number: '03',
    titleStart: 'Keep group money ',
    titleEmphasis: 'separate',
    titleEnd: '',
    body: 'Holding rent for roommates or collecting for a trip? Track who paid and save receipt photos in a separate pot that never inflates your personal budget.',
  },
];

const FEATURES = [
  {
    title: 'One-tap everyday logging',
    body: 'Save your usual meals, commute, or coffee as quick shortcuts. Record a purchase in two seconds—and undo with one tap if you made a mistake.',
  },
  {
    title: 'Clear weekly spending pace',
    body: 'See whether your week is running ahead of or behind plan, and get a calm heads-up when small everyday treats start adding up.',
  },
  {
    title: 'Simple debt and borrowing tracker',
    body: 'Keep an organized list of money you borrowed and money friends owe you—complete with partial repayments and no awkward guesswork.',
  },
  {
    title: 'Shared group pots with receipt proof',
    body: 'Check off who has paid for shared utilities, trips, or events, attach receipt photos, and download a clean summary to share in your group chat.',
  },
  {
    title: 'Keep only what you actually use',
    body: 'Just want a daily budget and savings jars? Hide debts, streaks, or shared pots anytime so your workspace stays calm and focused.',
  },
  {
    title: 'Your records, always portable',
    body: 'Save a personal backup copy, export your spending history to a spreadsheet, or print a clean PDF summary whenever you need one.',
  },
];

const FAQS = [
  {
    question: 'Do I need to link my bank account?',
    answer:
      'No. You never have to share bank logins or connect external accounts. Everything stays private on your device and continues working even without internet.',
  },
  {
    question: 'Can I try Allocat before creating my own account?',
    answer:
      'Yes. Visit the Log in page and open the built-in Demo Account to explore sample wallets, savings goals, debts, and a shared group pot right away.',
  },
  {
    question: 'What if my income isn’t on a fixed schedule?',
    answer:
      'That works too. Pick a daily, weekly, bi-weekly, monthly, or irregular schedule and update your next payday date whenever your plans change.',
  },
  {
    question: 'How does Allocat keep shared group money separate?',
    answer:
      'Shared pots live in their own separate space. Even if the money sits in your personal wallet or e-wallet, Allocat leaves it out of your daily spending limit automatically.',
  },
  {
    question: 'Can I back up or export my records?',
    answer:
      'Yes. Anytime in Settings, you can save a backup copy, export your history to a spreadsheet, or print a clean PDF summary for yourself or your group.',
  },
];

const FOOTER_PROMISES = [
  'Fits any payday routine',
  'Private on your device',
  'Shared pots kept apart',
  'Free personal accounts',
];

function useScrollReveal(threshold = 0.12) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -36px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, shown };
}

/**
 * Quiet architectural corner ledger bracket — draws delicately on mount.
 */
function CornerBracket({
  corner,
  className,
}: {
  corner: 'tl' | 'tr' | 'bl' | 'br';
  className: string;
}) {
  const paths: Record<'tl' | 'tr' | 'bl' | 'br', string> = {
    tl: 'M 1 13 V 1 H 13',
    tr: 'M 1 1 H 13 V 13',
    bl: 'M 1 1 V 13 H 13',
    br: 'M 13 1 V 13 H 1',
  };

  return (
    <svg
      viewBox="0 0 14 14"
      fill="none"
      className={`pointer-events-none hidden md:block absolute h-3.5 w-3.5 text-[#10B981]/60 ${className}`}
      aria-hidden="true"
    >
      <path
        d={paths[corner]}
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="square"
        className="anim-bracket-draw"
      />
    </svg>
  );
}

function EditorialReveal({
  children,
  className = '',
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const { ref, shown } = useScrollReveal(0.1);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: shown ? `${delayMs}ms` : '0ms' }}
      className={`transition-all duration-700 ease-out ${
        shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Drawing horizontal ledger hairline rule that sweeps smoothly left-to-right on scroll.
 */
function LedgerRule({
  tone = 'light',
  delayMs = 0,
  className = '',
}: {
  tone?: 'light' | 'dark' | 'emerald';
  delayMs?: number;
  className?: string;
}) {
  const { ref, shown } = useScrollReveal(0.05);
  const colorClass =
    tone === 'dark'
      ? 'bg-white/15'
      : tone === 'emerald'
        ? 'bg-[#10B981]/45'
        : 'bg-[#E4E4E7]';

  return (
    <div ref={ref} aria-hidden="true" className={`h-px w-full overflow-hidden ${className}`}>
      <div
        style={{ transitionDelay: shown ? `${delayMs}ms` : '0ms' }}
        className={`h-full w-full origin-left transition-transform duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${colorClass} ${
          shown ? 'scale-x-100' : 'scale-x-0'
        }`}
      />
    </div>
  );
}

export function LandingPage({ state }: LandingPageProps) {
  const navigate = useNavigate();
  const isAuthenticated = state.isAuthenticated;

  const [activeSection, setActiveSection] = useState<SectionId>('top');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [hasScrolled, setHasScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setHasScrolled(window.scrollY > 8);
      if (window.scrollY < 180) {
        setActiveSection('top');
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const ids: SectionId[] = ['how-it-works', 'features', 'questions'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id as SectionId);
        }
      },
      { rootMargin: '-24% 0px -55% 0px', threshold: [0.1, 0.4] }
    );

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen && !installModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setInstallModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, installModalOpen]);

  useEffect(() => {
    if (!installModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [installModalOpen]);

  const scrollTo = (id: SectionId) => {
    setMobileMenuOpen(false);
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setActiveSection('top');
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div id="top" className="min-h-dvh bg-white text-[#18181B] flex flex-col">
      {/* Clean Universal Header — Pure White with Charcoal Black Primary Actions */}
      <header
        className={`sticky top-0 z-40 border-b transition-colors duration-200 ${
          hasScrolled
            ? 'border-[#E4E4E7] bg-white/95 backdrop-blur-md'
            : 'border-[#E4E4E7]/80 bg-white/90 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 sm:px-8 lg:px-12 h-[72px]">
          {/* Brand */}
          <button
            type="button"
            onClick={() => scrollTo('top')}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <BrandMark size="sm" />
            <span className="text-xl font-normal tracking-tight text-[#18181B] whitespace-nowrap">
              Allocat
            </span>
          </button>

          {/* Calm Navigation */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-8 text-[15px] text-[#52525B]"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`relative py-1 whitespace-nowrap transition-colors cursor-pointer ${
                    isActive ? 'text-[#18181B]' : 'hover:text-[#18181B]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left bg-[#10B981] transition-transform duration-300 ease-out ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Clean Actions */}
          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#18181B] px-5 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
              >
                Open workspace
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex whitespace-nowrap px-3 py-2 text-[15px] text-[#52525B] hover:text-[#18181B] transition cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center whitespace-nowrap rounded-full bg-[#18181B] px-5 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                >
                  Get started
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#18181B] hover:bg-[#F4F4F5] transition cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4E4E7] bg-white px-5 py-4 space-y-4">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className="rounded-lg px-3 py-2.5 text-left text-base text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B] transition cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="pt-3 border-t border-[#E4E4E7] flex items-center gap-2.5">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/dashboard');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#18181B] px-4 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                >
                  Open workspace
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/login');
                    }}
                    className="flex-1 whitespace-nowrap rounded-full border border-[#D4D4D8] bg-white px-4 py-2.5 text-[15px] text-[#18181B] hover:bg-[#F4F4F5] transition cursor-pointer"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/register');
                    }}
                    className="flex-1 whitespace-nowrap rounded-full bg-[#18181B] px-4 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                  >
                    Get started
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Section 1 — Pure White: Full-Viewport Centered Editorial Hero */}
        <section className="relative bg-white overflow-hidden min-h-[calc(100svh-72px)] flex items-center">
          {/* Subtle Architectural Ledger Grid */}
          <div
            className="pointer-events-none absolute inset-0 bg-editorial-grid"
            aria-hidden="true"
          />

          {/* Framed Ledger Sheet Container */}
          <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="relative w-full border-x border-[#18181B]/10 py-20 sm:py-28 lg:py-32 px-5 sm:px-10 text-center">
              {/* Architectural Ledger Corner Brackets (Drawing on Mount) */}
              <CornerBracket corner="tl" className="top-5 left-5" />
              <CornerBracket corner="tr" className="top-5 right-5" />
              <CornerBracket corner="bl" className="bottom-5 left-5" />
              <CornerBracket corner="br" className="bottom-5 right-5" />

              <div className="mx-auto max-w-4xl space-y-6">
                <h1
                  style={{ animationDelay: '60ms' }}
                  className="anim-editorial-rise mx-auto max-w-4xl text-5xl sm:text-6xl lg:text-[4.5rem] font-normal tracking-[-0.025em] text-[#18181B] leading-[1.06]"
                >
                  Give your money a{' '}
                  <span className="relative inline-block">
                    <em className="italic text-[#059669]">clear</em>
                    <svg
                      viewBox="0 0 120 12"
                      fill="none"
                      className="pointer-events-none absolute -bottom-1 left-0 w-full h-3 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        d="M 2 9 Q 58 2 118 7"
                        stroke="#10B981"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        className="anim-ink-draw"
                      />
                    </svg>
                  </span>{' '}
                  place.
                </h1>

                <p
                  style={{ animationDelay: '160ms' }}
                  className="anim-editorial-rise mx-auto max-w-xl text-lg sm:text-xl font-normal text-[#52525B] leading-relaxed"
                >
                  Separate your savings, bills, everyday spending, and shared group funds in
                  one calm workspace—so you always know where things stand.
                </p>

                <div
                  style={{ animationDelay: '260ms' }}
                  className="anim-editorial-rise flex flex-wrap items-center justify-center gap-3.5 pt-2"
                >
                  {isAuthenticated ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="group inline-flex items-center gap-2 rounded-full bg-[#18181B] px-7 py-3 text-base text-white hover:bg-[#27272A] transition cursor-pointer"
                      >
                        Open your workspace
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTo('how-it-works')}
                        className="inline-flex items-center rounded-full border border-[#D4D4D8] bg-white px-7 py-3 text-base text-[#18181B] hover:border-[#18181B]/45 hover:bg-[#F4F4F5] transition cursor-pointer"
                      >
                        How it works
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="group inline-flex items-center gap-2 rounded-full bg-[#18181B] px-7 py-3 text-base text-white hover:bg-[#27272A] transition cursor-pointer"
                      >
                        Get started free
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="inline-flex items-center rounded-full border border-[#D4D4D8] bg-white px-7 py-3 text-base text-[#18181B] hover:border-[#18181B]/45 hover:bg-[#F4F4F5] transition cursor-pointer"
                      >
                        Try the demo
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setInstallModalOpen(true)}
                    className="group inline-flex items-center gap-2 rounded-full border border-[#D4D4D8] bg-white px-7 py-3 text-base text-[#18181B] hover:border-[#10B981]/60 hover:bg-[#F4F4F5] transition cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-[#10B981] transition-transform duration-200 group-hover:translate-y-0.5" />
                    Install app
                  </button>
                </div>

                {/* Drawing Emerald-Tinted Ledger Hairline & Footnote */}
                <div className="mx-auto max-w-md pt-4 space-y-3">
                  <div
                    aria-hidden="true"
                    style={{ animationDelay: '360ms' }}
                    className="anim-rule-draw h-px w-full bg-gradient-to-r from-transparent via-[#10B981]/50 to-transparent"
                  />
                  <p
                    style={{ animationDelay: '400ms' }}
                    className="anim-editorial-rise text-sm text-[#71717A]"
                  >
                    Free personal accounts · Private on your device · No bank connection needed
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2 — Charcoal Black: Editorial Typographic How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-20 bg-[#18181B] text-white py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 space-y-14 lg:space-y-16">
            {/* Asymmetric Magazine Header */}
            <EditorialReveal className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
              <h2 className="lg:col-span-7 text-4xl sm:text-5xl lg:text-[3.25rem] font-normal tracking-[-0.025em] text-white leading-[1.08]">
                Your bank balance doesn’t tell the whole story.
              </h2>
              <p className="lg:col-span-5 text-lg text-[#A1A1AA] leading-relaxed lg:pb-1">
                Looking at one big number makes it easy to accidentally spend money already
                meant for rent, savings, or a friend’s share. Allocat keeps it clear in
                three quiet steps.
              </p>
            </EditorialReveal>

            {/* Sweeping Horizontal Editorial Rows with Drawing Ledger Hairlines & Staggered Reveals */}
            <div>
              <LedgerRule tone="dark" />
              <ol>
                {STEPS.map((step, idx) => (
                  <li key={step.number} className="group relative">
                    {/* Subtle Emerald Green Top Highlight Sweep on Hover */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-[#10B981]/85 transition-transform duration-500 ease-out group-hover:scale-x-100"
                    />
                    <EditorialReveal
                      delayMs={idx * 90}
                      className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline py-9 sm:py-11"
                    >
                      <div className="md:col-span-2 text-5xl sm:text-6xl lg:text-[4.5rem] font-normal italic leading-none text-[#10B981]/35 group-hover:text-[#10B981]/85 transition-colors duration-300 tabular-nums select-none">
                        {step.number}
                      </div>
                      <h3 className="md:col-span-5 text-2xl sm:text-3xl lg:text-[2.1rem] font-normal tracking-[-0.015em] text-white leading-[1.15]">
                        {step.titleStart}
                        <em className="italic text-[#34D399]">{step.titleEmphasis}</em>
                        {step.titleEnd}
                      </h3>
                      <p className="md:col-span-5 text-base sm:text-[17px] text-[#D4D4D8] leading-relaxed">
                        {step.body}
                      </p>
                    </EditorialReveal>
                    <LedgerRule tone="dark" delayMs={80 + idx * 80} />
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Section 3 — Pure White with Cool Gray (#F4F4F5) Hover Cards: Everyday Features */}
        <section
          id="features"
          className="scroll-mt-20 bg-white text-[#18181B] py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 space-y-14">
            {/* Balanced Top Band: Headline + Routine Fit Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-end">
              <EditorialReveal className="lg:col-span-7 space-y-4">
                <h2 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-normal tracking-[-0.025em] text-[#18181B] leading-[1.08]">
                  Made for how people actually spend.
                </h2>
                <p className="max-w-2xl text-lg text-[#52525B] leading-relaxed">
                  Whether you receive a monthly salary, freelance payouts, shared household
                  bills, or a weekly allowance, Allocat adjusts to your routine without
                  getting in the way.
                </p>
              </EditorialReveal>

              <EditorialReveal delayMs={100} className="lg:col-span-5">
                <LedgerRule tone="light" />
                <dl className="text-[15px]">
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <dt className="text-[#71717A]">Currencies</dt>
                    <dd className="text-right text-[#18181B]">
                      PHP, USD, EUR, GBP, SGD, AUD, JPY
                    </dd>
                  </div>
                  <LedgerRule tone="light" delayMs={80} />
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <dt className="text-[#71717A]">Payday cycles</dt>
                    <dd className="text-right text-[#18181B]">
                      Daily, weekly, bi-weekly, monthly, irregular
                    </dd>
                  </div>
                  <LedgerRule tone="light" delayMs={160} />
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <dt className="text-[#71717A]">Starter setups</dt>
                    <dd className="text-right text-[#18181B]">
                      Everyday, Salaried, Freelance, Student, Minimal
                    </dd>
                  </div>
                </dl>
                <LedgerRule tone="light" delayMs={220} />
              </EditorialReveal>
            </div>

            {/* Balanced 3x2 Unboxed Editorial Feature Columns with Cool Gray (#F4F4F5) Hover Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 lg:gap-x-8 gap-y-6">
              {FEATURES.map((feature, idx) => (
                <EditorialReveal key={feature.title} delayMs={(idx % 3) * 80}>
                  <div className="group relative h-full rounded-xl p-6 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#F4F4F5] hover:shadow-[0_14px_32px_rgba(24,24,27,0.07)] hover:ring-1 hover:ring-[#18181B]/12 cursor-default">
                    {/* Resting Drawing Ledger Top Rule */}
                    <div className="absolute inset-x-0 top-0 transition-opacity duration-300 group-hover:opacity-0">
                      <LedgerRule tone="light" delayMs={idx * 60} />
                    </div>

                    {/* Expanding Emerald Green Top Accent Bar on Hover */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 rounded-t-xl bg-[#10B981] transition-transform duration-300 ease-out group-hover:scale-x-100"
                    />

                    <div className="space-y-2.5">
                      <div className="text-xs italic text-[#059669] transition-colors duration-300 group-hover:text-[#18181B] tabular-nums">
                        0{idx + 1}
                      </div>
                      <h3 className="text-2xl font-normal tracking-[-0.015em] text-[#18181B] leading-snug">
                        {feature.title}
                      </h3>
                      <p className="text-base text-[#52525B] leading-relaxed group-hover:text-[#27272A] transition-colors duration-300">
                        {feature.body}
                      </p>
                    </div>
                  </div>
                </EditorialReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4 — Charcoal Black: Common Questions */}
        <section
          id="questions"
          className="scroll-mt-20 bg-[#18181B] text-white py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
              <EditorialReveal className="lg:col-span-5 flex flex-col justify-between gap-10">
                <div className="space-y-3.5">
                  <h2 className="text-4xl sm:text-5xl font-normal tracking-[-0.025em] text-white leading-[1.1]">
                    Common questions
                  </h2>
                  <p className="max-w-md text-lg text-[#A1A1AA] leading-relaxed">
                    Straight answers before you get started.
                  </p>
                </div>

                <div className="space-y-4 max-w-md">
                  <LedgerRule tone="dark" delayMs={120} />
                  <div className="pt-2 space-y-3">
                    <div className="text-xl font-normal text-white">
                      Prefer to look around first?
                    </div>
                    <p className="text-base text-[#A1A1AA] leading-relaxed">
                      Open the built-in Demo Account on the login page to explore sample
                      wallets, savings goals, and shared pots—no sign-up needed.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
                      className="group inline-flex items-center gap-1.5 pt-1 text-base text-[#34D399] hover:text-white transition-colors cursor-pointer"
                    >
                      {isAuthenticated ? 'Open your workspace' : 'Try the demo account'}
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </EditorialReveal>

              <EditorialReveal delayMs={100} className="lg:col-span-7">
                <LedgerRule tone="dark" />
                <div>
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    const panelId = `faq-answer-${idx}`;
                    return (
                      <div key={item.question}>
                        <div
                          onMouseEnter={() => setOpenFaq(idx)}
                          className={`relative px-4 -mx-4 rounded-lg transition-colors duration-300 ${
                            isOpen ? 'bg-white/[0.06]' : 'hover:bg-white/[0.035]'
                          }`}
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() => setOpenFaq(isOpen ? null : idx)}
                            className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer group"
                          >
                            <span
                              className={`text-lg sm:text-xl font-normal transition-colors duration-200 ${
                                isOpen ? 'text-white' : 'text-white/90 group-hover:text-white'
                              }`}
                            >
                              {item.question}
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-[#34D399]/80 transition-transform duration-300 ${
                                isOpen ? 'rotate-180 text-[#10B981]' : ''
                              }`}
                            />
                          </button>

                          {/* Smooth CSS Grid Dropdown */}
                          <div
                            id={panelId}
                            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                              isOpen
                                ? 'grid-rows-[1fr] opacity-100'
                                : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="pb-5 pr-8 text-base text-[#D4D4D8] leading-relaxed">
                                {item.answer}
                              </div>
                            </div>
                          </div>
                        </div>
                        <LedgerRule tone="dark" delayMs={60 + idx * 50} />
                      </div>
                    );
                  })}
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>
      </main>

      {/* Compact Editorial Footer — Pure White with Left-Anchored Allocat Watermark */}
      <footer className="relative overflow-hidden bg-white text-[#18181B] border-t border-[#E4E4E7] py-14 lg:py-16">
        {/* True Background Allocat Watermark — Anchored on the Left */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
          <div className="mx-auto flex h-full max-w-7xl items-center justify-start px-5 sm:px-8 lg:px-12">
            <span className="text-[clamp(6.5rem,20vw,16rem)] font-normal tracking-[-0.04em] leading-none text-[#18181B]/[0.045] whitespace-nowrap -ml-2">
              Allocat
            </span>
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          {/* Main Single-Band Directory */}
          <EditorialReveal className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pb-10">
            {/* Left Statement + Direct Actions */}
            <div className="lg:col-span-5 space-y-5">
              <h2 className="max-w-md text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[#18181B] leading-[1.12]">
                A <em className="italic text-[#059669]">calmer</em> way to manage your
                money.
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="group inline-flex items-center gap-2 rounded-full bg-[#18181B] px-6 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                  >
                    Open your workspace
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/register')}
                      className="group inline-flex items-center gap-2 rounded-full bg-[#18181B] px-6 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                    >
                      Get started free
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="inline-flex items-center rounded-full border border-[#D4D4D8] bg-white/90 px-6 py-2.5 text-[15px] text-[#18181B] hover:border-[#18181B]/45 hover:bg-[#F4F4F5] transition cursor-pointer"
                    >
                      Try the demo
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Right Clean 3-Column Typographic Lists */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
              {/* Explore */}
              <div className="space-y-3.5">
                <h3 className="text-sm italic text-[#059669]">Explore</h3>
                <ul className="space-y-2.5 text-[15px] text-[#52525B]">
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollTo('top')}
                      className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                    >
                      Overview
                    </button>
                  </li>
                  {NAV_LINKS.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => scrollTo(item.id)}
                        className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Account */}
              <div className="space-y-3.5">
                <h3 className="text-sm italic text-[#059669]">Account</h3>
                <ul className="space-y-2.5 text-[15px] text-[#52525B]">
                  {isAuthenticated ? (
                    <>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/dashboard')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Daily dashboard
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/analytics')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Spending pace
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/wallets')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Wallets &amp; pots
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/settings')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Settings
                        </button>
                      </li>
                    </>
                  ) : (
                    <>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/register')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Create free account
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/login')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Sign in
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/login')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Try the demo
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenFaq(0);
                            scrollTo('questions');
                          }}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-[#18181B] cursor-pointer"
                        >
                          Your privacy
                        </button>
                      </li>
                    </>
                  )}
                </ul>
              </div>

              {/* Everyday Promise */}
              <div className="col-span-2 sm:col-span-1 space-y-3.5">
                <h3 className="text-sm italic text-[#059669]">Our promise</h3>
                <ul className="space-y-2.5 text-[15px] text-[#52525B]">
                  {FOOTER_PROMISES.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </EditorialReveal>

          <LedgerRule tone="light" />

          {/* Bottom Legal & Back-to-Top Row */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#71717A]">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1">
              <span>© {new Date().getFullYear()} Allocat.</span>
              <span className="hidden sm:inline text-[#D4D4D8]">·</span>
              <span>Give your money a clear place.</span>
            </div>

            <button
              type="button"
              onClick={() => scrollTo('top')}
              className="group inline-flex items-center gap-1.5 text-[#52525B] hover:text-[#18181B] transition-colors cursor-pointer shrink-0"
            >
              Back to top
              <ArrowUp className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </footer>

      {/* Install App Placeholder Modal */}
      {installModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-modal-title"
          onClick={() => setInstallModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/50 backdrop-blur-[2px] p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ animationDuration: '240ms' }}
            className="anim-editorial-rise relative w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white px-7 py-9 sm:px-9 sm:py-10 text-center shadow-[0_24px_64px_rgba(24,24,27,0.2)]"
          >
            <button
              type="button"
              onClick={() => setInstallModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="flex flex-col items-center">
              <BrandMark size="lg" />

              <p className="mt-5 text-sm italic text-[#059669]">App installation</p>

              <h2
                id="install-modal-title"
                className="mt-1.5 text-3xl sm:text-4xl font-normal tracking-[-0.02em] text-[#18181B] leading-tight"
              >
                Coming soon.
              </h2>

              <p className="mt-3.5 max-w-sm text-base text-[#52525B] leading-relaxed">
                A dedicated way to install Allocat right on your phone and desktop is on
                the way. For now, you can use everything right here in your browser.
              </p>

              <div className="mt-7 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setInstallModalOpen(false)}
                  className="inline-flex items-center rounded-full bg-[#18181B] px-8 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
