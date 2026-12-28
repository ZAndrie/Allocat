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

function RegistrationMark({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 13 13"
      fill="none"
      className={`pointer-events-none hidden md:block absolute h-3 w-3 text-teal-700/35 anim-editorial-fade ${className}`}
      aria-hidden="true"
    >
      <path d="M6.5 0V13M0 6.5H13" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

function EditorialReveal({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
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
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${
        shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
      } ${className}`}
    >
      {children}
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
    <div id="top" className="min-h-dvh bg-white text-stone-900 flex flex-col">
      {/* Clean Universal Header — White */}
      <header
        className={`sticky top-0 z-40 border-b transition-colors duration-200 ${
          hasScrolled
            ? 'border-stone-200/90 bg-white/95 backdrop-blur-md'
            : 'border-stone-200/70 bg-white/90 backdrop-blur-sm'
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
            <span className="text-xl font-normal tracking-tight text-stone-900 whitespace-nowrap">
              Allocat
            </span>
          </button>

          {/* Calm Navigation */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-8 text-[15px] text-stone-600"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'text-teal-800 underline underline-offset-8 decoration-teal-700/60'
                      : 'hover:text-teal-800'
                  }`}
                >
                  {item.label}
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
                className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-teal-800 px-5 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
              >
                Open workspace
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex whitespace-nowrap px-3 py-2 text-[15px] text-stone-700 hover:text-teal-800 transition cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center whitespace-nowrap rounded-full bg-teal-800 px-5 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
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
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 transition cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-5 py-4 space-y-4">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className="rounded-lg px-3 py-2.5 text-left text-base text-stone-700 hover:bg-teal-50/70 hover:text-teal-900 transition cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="pt-3 border-t border-stone-100 flex items-center gap-2.5">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/dashboard');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-teal-800 px-4 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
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
                    className="flex-1 whitespace-nowrap rounded-full border border-stone-300 bg-white px-4 py-2.5 text-[15px] text-stone-800 hover:bg-stone-50 transition cursor-pointer"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/register');
                    }}
                    className="flex-1 whitespace-nowrap rounded-full bg-teal-800 px-4 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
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
        {/* Section 1 — White: Full-Viewport Centered Editorial Hero */}
        <section className="relative bg-white overflow-hidden min-h-[calc(100svh-72px)] flex items-center">
          {/* Subtle Archival Ledger Paper Grid */}
          <div
            className="pointer-events-none absolute inset-0 bg-editorial-grid"
            aria-hidden="true"
          />

          {/* Framed Ledger Sheet Container */}
          <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="relative w-full border-x border-teal-700/15 py-20 sm:py-28 lg:py-32 px-5 sm:px-10 text-center">
              {/* Quiet Architectural Registration Marks */}
              <RegistrationMark className="top-5 left-5" />
              <RegistrationMark className="top-5 right-5" />
              <RegistrationMark className="bottom-5 left-5" />
              <RegistrationMark className="bottom-5 right-5" />

              <div className="mx-auto max-w-4xl space-y-6">
                <h1
                  style={{ animationDelay: '60ms' }}
                  className="anim-editorial-rise mx-auto max-w-4xl text-5xl sm:text-6xl lg:text-[4.5rem] font-normal tracking-[-0.025em] text-stone-900 leading-[1.06]"
                >
                  Give your money a{' '}
                  <span className="relative inline-block">
                    <em className="italic text-teal-800">clear</em>
                    <svg
                      viewBox="0 0 120 12"
                      fill="none"
                      className="pointer-events-none absolute -bottom-1 left-0 w-full h-3 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        d="M 2 9 Q 58 2 118 7"
                        stroke="#0F766E"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        className="anim-ink-draw"
                      />
                    </svg>
                  </span>{' '}
                  place.
                </h1>

                <p
                  style={{ animationDelay: '160ms' }}
                  className="anim-editorial-rise mx-auto max-w-xl text-lg sm:text-xl font-normal text-stone-600 leading-relaxed"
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
                        className="group inline-flex items-center gap-2 rounded-full bg-teal-800 px-7 py-3 text-base text-white hover:bg-teal-900 transition cursor-pointer"
                      >
                        Open your workspace
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTo('how-it-works')}
                        className="inline-flex items-center rounded-full border border-teal-800/25 bg-white px-7 py-3 text-base text-teal-900 hover:border-teal-800/50 hover:bg-teal-50/50 transition cursor-pointer"
                      >
                        How it works
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="group inline-flex items-center gap-2 rounded-full bg-teal-800 px-7 py-3 text-base text-white hover:bg-teal-900 transition cursor-pointer"
                      >
                        Get started free
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="inline-flex items-center rounded-full border border-teal-800/25 bg-white px-7 py-3 text-base text-teal-900 hover:border-teal-800/50 hover:bg-teal-50/50 transition cursor-pointer"
                      >
                        Try the demo
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setInstallModalOpen(true)}
                    className="group inline-flex items-center gap-2 rounded-full border border-teal-800/25 bg-white px-7 py-3 text-base text-teal-900 hover:border-teal-800/50 hover:bg-teal-50/50 transition cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-teal-800 transition-transform duration-200 group-hover:translate-y-0.5" />
                    Install app
                  </button>
                </div>

                <p
                  style={{ animationDelay: '340ms' }}
                  className="anim-editorial-rise text-sm text-stone-500 pt-1"
                >
                  Free personal accounts · Private on your device · No bank connection needed
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2 — Allocat Green: Editorial Typographic How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-20 bg-teal-800 text-white py-20 lg:py-28"
        >
          <EditorialReveal className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 space-y-14 lg:space-y-16">
            {/* Asymmetric Magazine Header */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
              <h2 className="lg:col-span-7 text-4xl sm:text-5xl lg:text-[3.25rem] font-normal tracking-[-0.025em] text-white leading-[1.08]">
                Your bank balance doesn’t tell the whole story.
              </h2>
              <p className="lg:col-span-5 text-lg text-teal-50/85 leading-relaxed lg:pb-1">
                Looking at one big number makes it easy to accidentally spend money already
                meant for rent, savings, or a friend’s share. Allocat keeps it clear in
                three quiet steps.
              </p>
            </div>

            {/* Sweeping Horizontal Editorial Rows — Oversized Numerals & Size-Driven Hierarchy */}
            <ol className="divide-y divide-white/20 border-y border-white/20">
              {STEPS.map((step) => (
                <li
                  key={step.number}
                  className="group grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline py-9 sm:py-11 transition-colors duration-300"
                >
                  <div className="md:col-span-2 text-5xl sm:text-6xl lg:text-[4.5rem] font-normal italic leading-none text-white/25 group-hover:text-white/50 transition-colors duration-300 tabular-nums select-none">
                    {step.number}
                  </div>
                  <h3 className="md:col-span-5 text-2xl sm:text-3xl lg:text-[2.1rem] font-normal tracking-[-0.015em] text-white leading-[1.15]">
                    {step.titleStart}
                    <em className="italic text-teal-200">{step.titleEmphasis}</em>
                    {step.titleEnd}
                  </h3>
                  <p className="md:col-span-5 text-base sm:text-[17px] text-teal-50/85 leading-relaxed">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </EditorialReveal>
        </section>

        {/* Section 3 — White: Everyday Features (Balanced Full-Width Editorial Layout) */}
        <section
          id="features"
          className="scroll-mt-20 bg-white text-stone-900 py-20 lg:py-28"
        >
          <EditorialReveal className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 space-y-14">
            {/* Balanced Top Band: Headline + Routine Fit Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-end">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-normal tracking-[-0.025em] text-stone-900 leading-[1.08]">
                  Made for how people actually spend.
                </h2>
                <p className="max-w-2xl text-lg text-stone-600 leading-relaxed">
                  Whether you receive a monthly salary, freelance payouts, shared household
                  bills, or a weekly allowance, Allocat adjusts to your routine without
                  getting in the way.
                </p>
              </div>

              <dl className="lg:col-span-5 divide-y divide-stone-200 border-y border-stone-200 text-[15px]">
                <div className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-stone-500">Currencies</dt>
                  <dd className="text-right text-stone-900">
                    PHP, USD, EUR, GBP, SGD, AUD, JPY
                  </dd>
                </div>
                <div className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-stone-500">Payday cycles</dt>
                  <dd className="text-right text-stone-900">
                    Daily, weekly, bi-weekly, monthly, irregular
                  </dd>
                </div>
                <div className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-stone-500">Starter setups</dt>
                  <dd className="text-right text-stone-900">
                    Everyday, Salaried, Freelance, Student, Minimal
                  </dd>
                </div>
              </dl>
            </div>

            {/* Balanced 3x2 Unboxed Editorial Feature Columns with Luminous Hover */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 lg:gap-x-8 gap-y-6">
              {FEATURES.map((feature, idx) => (
                <div
                  key={feature.title}
                  className="group relative rounded-xl border-t border-stone-200 p-6 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-transparent hover:bg-teal-50/75 hover:shadow-[0_12px_32px_rgba(15,118,110,0.11)] hover:ring-1 hover:ring-teal-700/20 cursor-default"
                >
                  {/* Animated Top Teal Highlight Bar */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 rounded-t-xl bg-teal-700 transition-transform duration-300 ease-out group-hover:scale-x-100"
                  />

                  <div className="space-y-2.5">
                    <div className="text-xs italic text-teal-800/70 transition-colors duration-300 group-hover:text-teal-700 tabular-nums">
                      0{idx + 1}
                    </div>
                    <h3 className="text-2xl font-normal tracking-[-0.015em] text-stone-900 leading-snug transition-colors duration-300 group-hover:text-teal-900">
                      {feature.title}
                    </h3>
                    <p className="text-base text-stone-600 leading-relaxed transition-colors duration-300 group-hover:text-stone-800">
                      {feature.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </EditorialReveal>
        </section>

        {/* Section 4 — Allocat Green: Common Questions */}
        <section
          id="questions"
          className="scroll-mt-20 bg-teal-800 text-white py-20 lg:py-28"
        >
          <EditorialReveal className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between gap-10">
                <div className="space-y-3.5">
                  <h2 className="text-4xl sm:text-5xl font-normal tracking-[-0.025em] text-white leading-[1.1]">
                    Common questions
                  </h2>
                  <p className="max-w-md text-lg text-teal-50/85 leading-relaxed">
                    Straight answers before you get started.
                  </p>
                </div>

                <div className="border-t border-white/20 pt-6 space-y-3 max-w-md">
                  <div className="text-xl font-normal text-white">
                    Prefer to look around first?
                  </div>
                  <p className="text-base text-teal-50/80 leading-relaxed">
                    Open the built-in Demo Account on the login page to explore sample
                    wallets, savings goals, and shared pots—no sign-up needed.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
                    className="group inline-flex items-center gap-1.5 pt-1 text-base text-teal-200 hover:text-white transition-colors cursor-pointer"
                  >
                    {isAuthenticated ? 'Open your workspace' : 'Try the demo account'}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 divide-y divide-white/20 border-y border-white/20">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  const panelId = `faq-answer-${idx}`;
                  return (
                    <div
                      key={item.question}
                      onMouseEnter={() => setOpenFaq(idx)}
                      className={`relative px-4 -mx-4 rounded-lg transition-colors duration-300 ${
                        isOpen ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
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
                          className={`h-4 w-4 shrink-0 text-teal-200/80 transition-transform duration-300 ${
                            isOpen ? 'rotate-180 text-white' : ''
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
                          <div className="pb-5 pr-8 text-base text-teal-50/90 leading-relaxed">
                            {item.answer}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </EditorialReveal>
        </section>

      </main>

      {/* Compact Modern Editorial Footer with Architectural Allocat Backdrop */}
      <footer className="relative overflow-hidden bg-white text-stone-900 border-t border-stone-200 py-14 lg:py-16">
        {/* True Background Allocat Watermark — Anchored on the Left */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
          <div className="mx-auto flex h-full max-w-7xl items-center justify-start px-5 sm:px-8 lg:px-12">
            <span className="text-[clamp(6.5rem,20vw,16rem)] font-normal tracking-[-0.04em] leading-none text-teal-800/[0.055] whitespace-nowrap -ml-2">
              Allocat
            </span>
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          {/* Main Single-Band Directory (Zero Boxes, Pure Editorial Typography) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pb-10 border-b border-stone-200/90">
            {/* Left Statement + Direct Actions */}
            <div className="lg:col-span-5 space-y-5">
              <h2 className="max-w-md text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-stone-900 leading-[1.12]">
                A <em className="italic text-teal-800">calmer</em> way to manage your
                money.
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="group inline-flex items-center gap-2 rounded-full bg-teal-800 px-6 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
                  >
                    Open your workspace
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/register')}
                      className="group inline-flex items-center gap-2 rounded-full bg-teal-800 px-6 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
                    >
                      Get started free
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="inline-flex items-center rounded-full border border-teal-800/25 bg-white/80 px-6 py-2.5 text-[15px] text-teal-900 hover:border-teal-800/50 hover:bg-teal-50/60 transition cursor-pointer"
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
                <h3 className="text-sm italic text-teal-800">Explore</h3>
                <ul className="space-y-2.5 text-[15px] text-stone-600">
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollTo('top')}
                      className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                    >
                      Overview
                    </button>
                  </li>
                  {NAV_LINKS.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => scrollTo(item.id)}
                        className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Account */}
              <div className="space-y-3.5">
                <h3 className="text-sm italic text-teal-800">Account</h3>
                <ul className="space-y-2.5 text-[15px] text-stone-600">
                  {isAuthenticated ? (
                    <>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/dashboard')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                        >
                          Daily dashboard
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/analytics')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                        >
                          Spending pace
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/wallets')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                        >
                          Wallets &amp; pots
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/settings')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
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
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                        >
                          Create free account
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/login')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
                        >
                          Sign in
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate('/login')}
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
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
                          className="inline-block transition-all duration-200 hover:translate-x-0.5 hover:text-teal-800 cursor-pointer"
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
                <h3 className="text-sm italic text-teal-800">Our promise</h3>
                <ul className="space-y-2.5 text-[15px] text-stone-600">
                  {FOOTER_PROMISES.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Legal & Back-to-Top Row */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-stone-500">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1">
              <span>© {new Date().getFullYear()} Allocat.</span>
              <span className="hidden sm:inline text-stone-300">·</span>
              <span>Give your money a clear place.</span>
            </div>

            <button
              type="button"
              onClick={() => scrollTo('top')}
              className="group inline-flex items-center gap-1.5 text-stone-600 hover:text-teal-800 transition-colors cursor-pointer shrink-0"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ animationDuration: '240ms' }}
            className="anim-editorial-rise relative w-full max-w-md rounded-2xl border border-stone-200 bg-white px-7 py-9 sm:px-9 sm:py-10 text-center shadow-[0_24px_64px_rgba(17,94,89,0.18)]"
          >
            <button
              type="button"
              onClick={() => setInstallModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="flex flex-col items-center">
              <BrandMark size="lg" />

              <p className="mt-5 text-sm italic text-teal-800">App installation</p>

              <h2
                id="install-modal-title"
                className="mt-1.5 text-3xl sm:text-4xl font-normal tracking-[-0.02em] text-stone-900 leading-tight"
              >
                Coming soon.
              </h2>

              <p className="mt-3.5 max-w-sm text-base text-stone-600 leading-relaxed">
                A dedicated way to install Allocat right on your phone and desktop is on
                the way. For now, you can use everything right here in your browser.
              </p>

              <div className="mt-7 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setInstallModalOpen(false)}
                  className="inline-flex items-center rounded-full bg-teal-800 px-8 py-2.5 text-[15px] text-white hover:bg-teal-900 transition cursor-pointer"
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
