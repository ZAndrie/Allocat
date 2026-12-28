import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import type { AllocatState } from '../db';
import { BrandMark } from '../components/landing/BrandMark';
import { AllocationRibbon } from '../components/landing/AllocationRibbon';

interface LandingPageProps {
  state: AllocatState;
}

const NAV_LINKS = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'features', label: 'Features' },
  { id: 'questions', label: 'Questions' },
] as const;

type SectionId = 'top' | 'pillars' | (typeof NAV_LINKS)[number]['id'];

const HERO_GRID_ITEMS = [
  {
    heading: 'One daily number',
    detail:
      'Your true spending limit after savings and upcoming bills are already set aside.',
  },
  {
    heading: 'Separate group pots',
    detail:
      'Hold trip, rent, or shared collections apart so they never mix with your budget.',
  },
  {
    heading: 'Private on your device',
    detail:
      'Works even without internet, stays under your control, and never asks for bank logins.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Set aside what matters first',
    body: 'When payday or your allowance arrives, tuck away money for savings goals, upcoming bills, and debts before everyday spending begins.',
  },
  {
    number: '02',
    title: 'See one honest daily limit',
    body: 'What remains is divided across the days until your next income. Spend less today and carry the extra into tomorrow, or sweep it into savings at night.',
  },
  {
    number: '03',
    title: 'Keep group money out of your budget',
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

function RegistrationMark({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 13 13"
      fill="none"
      className={`pointer-events-none hidden md:block absolute h-3 w-3 text-stone-300 anim-editorial-fade ${className}`}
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
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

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
    <div id="top" className="min-h-dvh bg-[#FAF9F6] text-stone-900 flex flex-col">
      {/* Clean Universal Header */}
      <header
        className={`sticky top-0 z-40 border-b transition-colors duration-200 ${
          hasScrolled
            ? 'border-stone-200/90 bg-[#FAF9F6]/95 backdrop-blur-md'
            : 'border-stone-200/60 bg-[#FAF9F6]/90 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 sm:px-6 lg:px-8 h-[72px]">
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
                      ? 'text-stone-950 underline underline-offset-8 decoration-stone-400'
                      : 'hover:text-stone-950'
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
                className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-stone-900 px-5 py-2.5 text-[15px] text-white hover:bg-stone-800 transition cursor-pointer"
              >
                Open workspace
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex whitespace-nowrap px-3 py-2 text-[15px] text-stone-700 hover:text-stone-950 transition cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center whitespace-nowrap rounded-full bg-stone-900 px-5 py-2.5 text-[15px] text-white hover:bg-stone-800 transition cursor-pointer"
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
                  className="rounded-lg px-3 py-2.5 text-left text-base text-stone-700 hover:bg-stone-50 hover:text-stone-950 transition cursor-pointer"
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
                  className="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-stone-900 px-4 py-2.5 text-[15px] text-white hover:bg-stone-800 transition cursor-pointer"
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
                    className="flex-1 whitespace-nowrap rounded-full bg-stone-900 px-4 py-2.5 text-[15px] text-white hover:bg-stone-800 transition cursor-pointer"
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
        {/* Full-Viewport Centered Editorial Hero with Architectural Ledger Grid & Motion */}
        <section className="relative bg-[#FAF9F6] overflow-hidden min-h-[calc(100svh-72px)] flex flex-col justify-between">
          {/* Subtle Archival Ledger Paper Grid */}
          <div
            className="pointer-events-none absolute inset-0 bg-editorial-grid"
            aria-hidden="true"
          />

          {/* Framed Ledger Sheet Container */}
          <div className="relative mx-auto flex-1 flex items-center w-full max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="relative w-full border-x border-stone-200/75 py-16 sm:py-20 lg:py-24 px-5 sm:px-10 text-center">
              {/* Quiet Architectural Registration Marks */}
              <RegistrationMark className="top-5 left-5" />
              <RegistrationMark className="top-5 right-5" />
              <RegistrationMark className="bottom-5 left-5" />
              <RegistrationMark className="bottom-5 right-5" />

              <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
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
                  className="anim-editorial-rise flex flex-wrap items-center justify-center gap-3.5 pt-1"
                >
                  {isAuthenticated ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="group inline-flex items-center gap-2 rounded-full bg-teal-700 px-7 py-3 text-base text-white hover:bg-teal-800 transition cursor-pointer"
                      >
                        Open your workspace
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTo('how-it-works')}
                        className="inline-flex items-center rounded-full border border-stone-300 bg-white px-7 py-3 text-base text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition cursor-pointer"
                      >
                        How it works
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="group inline-flex items-center gap-2 rounded-full bg-teal-700 px-7 py-3 text-base text-white hover:bg-teal-800 transition cursor-pointer"
                      >
                        Get started free
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="inline-flex items-center rounded-full border border-stone-300 bg-white px-7 py-3 text-base text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition cursor-pointer"
                      >
                        Try the demo
                      </button>
                    </>
                  )}
                </div>

                <p
                  style={{ animationDelay: '340ms' }}
                  className="anim-editorial-rise text-sm text-stone-500"
                >
                  Free personal accounts · Private on your device · No bank connection needed
                </p>

                {/* Concept-Driven Animated Hairline Allocation Rule */}
                <div
                  style={{ animationDelay: '400ms' }}
                  className="anim-editorial-rise"
                >
                  <AllocationRibbon />
                </div>
              </div>
            </div>
          </div>

          {/* Quiet Minimalist Scroll Hairline Cue */}
          <div className="relative hidden sm:flex justify-center pb-5">
            <button
              type="button"
              onClick={() => scrollTo('pillars')}
              aria-label="Scroll to overview"
              className="group flex flex-col items-center gap-1.5 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
            >
              <span className="h-6 w-px bg-stone-400 anim-scroll-line" />
            </button>
          </div>
        </section>

        {/* Dedicated 3-Pillar Overview Section */}
        <section
          id="pillars"
          className="scroll-mt-20 border-t border-stone-200/90 bg-white py-16 lg:py-20"
        >
          <EditorialReveal className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-stone-200 border border-stone-200">
              {HERO_GRID_ITEMS.map((item) => (
                <div
                  key={item.heading}
                  className="p-7 sm:p-9 space-y-2.5 transition-colors duration-300 hover:bg-[#FAF9F6]/70"
                >
                  <h2 className="text-2xl sm:text-[1.75rem] font-normal tracking-[-0.015em] text-stone-900 leading-snug">
                    {item.heading}
                  </h2>
                  <p className="text-base text-stone-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </EditorialReveal>
        </section>

        {/* How It Works — Architectural 3-Column Hairline Grid */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-stone-200/90 bg-[#FAF9F6] py-20 lg:py-24"
        >
          <EditorialReveal className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3.5">
              <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-normal tracking-[-0.02em] text-stone-900 leading-[1.12]">
                Your bank balance doesn’t tell the whole story.
              </h2>
              <p className="text-lg text-stone-600 leading-relaxed">
                Looking at one big number makes it easy to accidentally spend money that was
                already meant for rent, savings, or a friend’s share. Allocat keeps it clear
                in three steps.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-stone-200 border border-stone-200 bg-white">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="p-7 sm:p-9 space-y-3.5 transition-colors duration-300 hover:bg-[#FAF9F6]/60"
                >
                  <div className="text-3xl font-normal text-teal-800/80 tabular-nums">
                    {step.number}
                  </div>
                  <h3 className="text-2xl font-normal text-stone-900 leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-base text-stone-600 leading-relaxed">{step.body}</p>
                </div>
              ))}
            </div>
          </EditorialReveal>
        </section>

        {/* Everyday Features — Asymmetric Editorial Grid */}
        <section
          id="features"
          className="scroll-mt-20 border-t border-stone-200/90 bg-white py-20 lg:py-24"
        >
          <EditorialReveal className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              {/* Left Narrative + Plain Fit Summary */}
              <div className="lg:col-span-5 space-y-8">
                <div className="space-y-3.5">
                  <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-normal tracking-[-0.02em] text-stone-900 leading-[1.12]">
                    Made for how people actually spend.
                  </h2>
                  <p className="text-lg text-stone-600 leading-relaxed">
                    Whether you receive a monthly salary, freelance payouts, shared household
                    bills, or a weekly allowance, Allocat adjusts to your routine without
                    getting in the way.
                  </p>
                </div>

                <dl className="divide-y divide-stone-200 border-y border-stone-200 text-[15px]">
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

              {/* Right Hairline Feature List */}
              <div className="lg:col-span-7 divide-y divide-stone-200 border-y border-stone-200">
                {FEATURES.map((feature) => (
                  <div key={feature.title} className="py-6 space-y-2">
                    <h3 className="text-2xl font-normal text-stone-900 leading-snug">
                      {feature.title}
                    </h3>
                    <p className="text-base text-stone-600 leading-relaxed">
                      {feature.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </EditorialReveal>
        </section>

        {/* Questions — Plain-English Accordion */}
        <section
          id="questions"
          className="scroll-mt-20 border-t border-stone-200/90 bg-[#FAF9F6] py-20 lg:py-24"
        >
          <EditorialReveal className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              <div className="lg:col-span-4 space-y-3">
                <h2 className="text-3xl sm:text-4xl font-normal tracking-[-0.02em] text-stone-900">
                  Common questions
                </h2>
                <p className="text-lg text-stone-600 leading-relaxed">
                  Straight answers before you get started.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-stone-200 border-y border-stone-200">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  const panelId = `faq-answer-${idx}`;
                  return (
                    <div key={item.question}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer group"
                      >
                        <span className="text-lg sm:text-xl font-normal text-stone-900 group-hover:text-teal-800 transition-colors">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-teal-700' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div
                          id={panelId}
                          className="pb-5 pr-8 text-base text-stone-600 leading-relaxed"
                        >
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </EditorialReveal>
        </section>

        {/* Calm Editorial Closing CTA */}
        <section className="border-t border-stone-200/90 bg-white py-20 lg:py-24">
          <EditorialReveal className="mx-auto max-w-2xl px-5 sm:px-6 text-center space-y-5">
            <h2 className="text-4xl sm:text-5xl font-normal tracking-[-0.025em] text-stone-900">
              Spend with a clearer head.
            </h2>
            <p className="text-lg text-stone-600 leading-relaxed">
              Create your free personal account in under a minute, or look around inside the
              built-in demo first.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="group inline-flex items-center gap-2 rounded-full bg-teal-700 px-7 py-3 text-base text-white hover:bg-teal-800 transition cursor-pointer"
                >
                  Open your workspace
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/register')}
                    className="group inline-flex items-center gap-2 rounded-full bg-teal-700 px-7 py-3 text-base text-white hover:bg-teal-800 transition cursor-pointer"
                  >
                    Create free account
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="inline-flex items-center rounded-full border border-stone-300 bg-white px-7 py-3 text-base text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition cursor-pointer"
                  >
                    Log in or try demo
                  </button>
                </>
              )}
            </div>
          </EditorialReveal>
        </section>
      </main>

      {/* Quiet Human Footer */}
      <footer className="border-t border-stone-200/90 bg-[#FAF9F6] py-9">
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-stone-500">
            <BrandMark size="sm" />
            <span className="text-lg text-stone-900">Allocat</span>
            <span className="hidden sm:inline text-stone-300">·</span>
            <span className="hidden sm:inline text-sm">
              Simple daily budgeting, private on your device.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-stone-600">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className="hover:text-stone-950 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="text-teal-800 hover:text-teal-900 transition-colors cursor-pointer"
              >
                Open workspace
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hover:text-stone-950 transition-colors cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="text-teal-800 hover:text-teal-900 transition-colors cursor-pointer"
                >
                  Get started
                </button>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
