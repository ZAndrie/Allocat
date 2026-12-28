import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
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
            : 'border-transparent bg-[#FAF9F6]/90 backdrop-blur-sm'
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
            <span className="text-[17px] font-bold tracking-tight text-stone-900 whitespace-nowrap">
              Allocat
            </span>
          </button>

          {/* Calm Navigation */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600"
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
                      ? 'text-stone-950 font-semibold'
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
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 transition cursor-pointer"
              >
                Open workspace
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex whitespace-nowrap px-3 py-2 text-sm font-medium text-stone-700 hover:text-stone-950 transition cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center whitespace-nowrap rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 transition cursor-pointer"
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
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-950 transition cursor-pointer"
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
                  className="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 transition cursor-pointer"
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
                    className="flex-1 whitespace-nowrap rounded-full border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-50 transition cursor-pointer"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/register');
                    }}
                    className="flex-1 whitespace-nowrap rounded-full bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 transition cursor-pointer"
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
        {/* Editorial Hero */}
        <section className="bg-[#FAF9F6] pt-14 pb-20 lg:pt-24 lg:pb-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-6 space-y-6">
                <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-[-0.03em] text-stone-900 leading-[1.08]">
                  Know what’s safe to spend today.
                </h1>

                <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-lg">
                  Set aside your savings, upcoming bills, and shared group money first.
                  Allocat gives you one honest daily number—so you never have to do mental
                  math before buying lunch.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {isAuthenticated ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition cursor-pointer"
                      >
                        Open your workspace
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTo('how-it-works')}
                        className="inline-flex items-center rounded-full border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition cursor-pointer"
                      >
                        How it works
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition cursor-pointer"
                      >
                        Get started free
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="inline-flex items-center rounded-full border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition cursor-pointer"
                      >
                        Try the demo
                      </button>
                    </>
                  )}
                </div>

                <p className="text-xs text-stone-500 pt-1">
                  Free personal accounts · Private on your device · No bank connection needed
                </p>
              </div>

              {/* Right Calm Daily Snapshot (Static Visual Example — Zero Clutter) */}
              <div className="lg:col-span-5 lg:col-start-8">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 shadow-[0_12px_36px_rgba(28,25,23,0.06)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-500">Safe to spend today</span>
                    <span className="font-medium text-teal-700">9 days until payday</span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-4xl sm:text-[2.75rem] font-bold tracking-tight text-stone-900 tabular-nums">
                      ₱640
                    </span>
                    <span className="text-sm text-stone-400">left today</span>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div className="h-full w-[80%] rounded-full bg-teal-600" />
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-500 tabular-nums">
                      <span>₱160 spent today</span>
                      <span>₱800 daily limit</span>
                    </div>
                  </div>

                  <div className="mt-6 pt-5 border-t border-stone-100 space-y-3">
                    <div className="text-xs font-medium text-stone-400">
                      Protected before calculating your limit
                    </div>

                    <div className="space-y-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2.5 text-stone-600">
                          <span className="h-2 w-2 rounded-full bg-teal-600" />
                          Savings set aside
                        </span>
                        <span className="font-semibold text-stone-900 tabular-nums">
                          ₱3,000
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2.5 text-stone-600">
                          <span className="h-2 w-2 rounded-full bg-stone-400" />
                          Upcoming bills
                        </span>
                        <span className="font-semibold text-stone-900 tabular-nums">
                          ₱2,500
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2.5 text-stone-600">
                          <span className="h-2 w-2 rounded-full bg-amber-600/80" />
                          Group trip fund (separate)
                        </span>
                        <span className="font-semibold text-stone-900 tabular-nums">
                          ₱2,400
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-5 pt-4 border-t border-stone-100 text-xs text-stone-500 leading-relaxed">
                    Even with <span className="font-medium text-stone-700 tabular-nums">₱14,940</span> across
                    your wallets, only the <span className="font-medium text-stone-700 tabular-nums">₱7,040</span> that’s
                    truly yours to spend shapes your daily limit.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — Unboxed Editorial 3-Step Flow */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-stone-200/80 bg-white py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 space-y-14">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-stone-900 leading-tight">
                Your bank balance doesn’t tell the whole story.
              </h2>
              <p className="text-base text-stone-600 leading-relaxed">
                Looking at one big number makes it easy to accidentally spend money that was
                already meant for rent, savings, or a friend’s share. Allocat keeps it clear
                in three steps.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="border-t border-stone-200 pt-6 space-y-3"
                >
                  <div className="text-xs font-semibold tracking-wider text-teal-700 tabular-nums">
                    {step.number}
                  </div>
                  <h3 className="text-lg font-bold text-stone-900">{step.title}</h3>
                  <p className="text-sm text-stone-600 leading-relaxed">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Everyday Features — Asymmetric Editorial List */}
        <section
          id="features"
          className="scroll-mt-20 border-t border-stone-200/80 bg-[#FAF9F6] py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              {/* Left Narrative + Plain Fit Summary */}
              <div className="lg:col-span-5 space-y-8">
                <div className="space-y-3">
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-stone-900 leading-tight">
                    Made for how people actually spend.
                  </h2>
                  <p className="text-base text-stone-600 leading-relaxed">
                    Whether you receive a monthly salary, freelance payouts, shared household
                    bills, or a weekly allowance, Allocat adjusts to your routine without
                    getting in the way.
                  </p>
                </div>

                <dl className="divide-y divide-stone-200 border-y border-stone-200 text-sm">
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <dt className="font-medium text-stone-500">Currencies</dt>
                    <dd className="text-right font-medium text-stone-900">
                      PHP, USD, EUR, GBP, SGD, AUD, JPY
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <dt className="font-medium text-stone-500">Payday cycles</dt>
                    <dd className="text-right font-medium text-stone-900">
                      Daily, weekly, bi-weekly, monthly, irregular
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <dt className="font-medium text-stone-500">Starter setups</dt>
                    <dd className="text-right font-medium text-stone-900">
                      Everyday, Salaried, Freelance, Student, Minimal
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Right Hairline Feature List */}
              <div className="lg:col-span-7 divide-y divide-stone-200 border-t border-stone-200">
                {FEATURES.map((feature) => (
                  <div key={feature.title} className="py-6 first:pt-0 lg:first:pt-6 space-y-1.5">
                    <h3 className="text-base sm:text-lg font-bold text-stone-900">
                      {feature.title}
                    </h3>
                    <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed">
                      {feature.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Questions — Plain-English Accordion */}
        <section
          id="questions"
          className="scroll-mt-20 border-t border-stone-200/80 bg-white py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              <div className="lg:col-span-4 space-y-2.5">
                <h2 className="text-3xl font-bold tracking-[-0.025em] text-stone-900">
                  Common questions
                </h2>
                <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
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
                        <span className="text-sm sm:text-base font-semibold text-stone-900 group-hover:text-teal-800 transition-colors">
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
                          className="pb-5 pr-8 text-sm sm:text-[15px] text-stone-600 leading-relaxed"
                        >
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Calm Editorial Closing CTA */}
        <section className="border-t border-stone-200/80 bg-[#FAF9F6] py-20 lg:py-24">
          <div className="mx-auto max-w-xl px-5 sm:px-6 text-center space-y-5">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-stone-900">
              Spend with a clearer head.
            </h2>
            <p className="text-base text-stone-600 leading-relaxed">
              Create your free personal account in under a minute, or look around inside the
              built-in demo first.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition cursor-pointer"
                >
                  Open your workspace
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/register')}
                    className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition cursor-pointer"
                  >
                    Create free account
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="inline-flex items-center rounded-full border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition cursor-pointer"
                  >
                    Log in or try demo
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Human Footer */}
      <footer className="border-t border-stone-200/80 bg-white py-9">
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2.5 text-stone-500">
            <BrandMark size="sm" />
            <span className="font-semibold text-stone-900">Allocat</span>
            <span className="hidden sm:inline text-stone-300">·</span>
            <span className="hidden sm:inline text-xs">
              Simple daily budgeting, private on your device.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-stone-600">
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
                className="font-semibold text-teal-700 hover:text-teal-800 transition-colors cursor-pointer"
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
                  className="font-semibold text-teal-700 hover:text-teal-800 transition-colors cursor-pointer"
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
