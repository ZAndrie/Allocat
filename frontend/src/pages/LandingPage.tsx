import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Gauge,
  Globe,
  GraduationCap,
  HandCoins,
  Home as HomeIcon,
  Laptop,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Radar,
  ShieldCheck,
  Sliders,
  Sparkles,
  Split,
  UserPlus,
  Users,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { CurrencyCode } from '../core';
import { logoutAccount, type AllocatState } from '../db';
import { useToast } from '../components/ToastContext';
import { BrandMark } from '../components/landing/BrandMark';
import { SafeToSpendSimulator } from '../components/landing/SafeToSpendSimulator';
import { WorkspacePreviewSection } from '../components/landing/WorkspacePreviewSection';
import { PrivacyAndFaqSection } from '../components/landing/PrivacyAndFaqSection';

interface LandingPageProps {
  state: AllocatState;
}

const NAV_SECTIONS = [
  { id: 'top', label: 'Overview' },
  { id: 'preview', label: 'Preview' },
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'who-its-for', label: 'Who It’s For' },
  { id: 'faq', label: 'FAQ' },
] as const;

type NavSectionId = (typeof NAV_SECTIONS)[number]['id'];

const CAPABILITY_METRICS = [
  {
    icon: Globe,
    value: '7 Currencies',
    label: 'PHP, USD, EUR, GBP, SGD, AUD, JPY',
  },
  {
    icon: Layers,
    value: '5 Starter Presets',
    label: 'Personal, Pro, Freelancer, Student & Minimal',
  },
  {
    icon: Sliders,
    value: '6 Toggleable Modules',
    label: 'Enable only the tools your workflow needs',
  },
  {
    icon: WifiOff,
    value: '0 ms Offline-First',
    label: 'Local IndexedDB storage with full exports',
  },
];

const FEATURE_CARDS = [
  {
    icon: Gauge,
    badge: 'Daily Clarity',
    color: 'bg-teal-600',
    accent: 'group-hover:border-teal-300',
    title: 'Daily Safe-to-Spend Engine',
    description:
      'Turns your remaining balance, locked savings, and upcoming bills into one clear daily spending cap—with flexible rollover and End-of-Day Pocket Sweeps.',
    highlights: ['Spread or Carry rollover', 'Live overcommitment alerts'],
  },
  {
    icon: Split,
    badge: 'Automation',
    color: 'bg-amber-500',
    accent: 'group-hover:border-amber-300',
    title: 'Pay-Yourself-First Auto-Splits',
    description:
      'Automatically partition incoming paychecks, payouts, or allowances into savings goals and debt jars before spendable cash even hits your daily budget.',
    highlights: ['Percentage or fixed rules', 'Essential daily floor guardrail'],
  },
  {
    icon: BarChart3,
    badge: 'Analytics',
    color: 'bg-indigo-600',
    accent: 'group-hover:border-indigo-300',
    title: 'Burn-Rate & Spending Radar',
    description:
      'Track weekly cumulative spend against your planned curve, benchmark your Net Savings Rate, catch micro-expense spikes early, and export period PDF digests.',
    highlights: ['7d / 30d / 4-month windows', 'Anomaly & leakage detection'],
  },
  {
    icon: Users,
    badge: 'Zero Co-Mingling',
    color: 'bg-violet-600',
    accent: 'group-hover:border-violet-300',
    title: 'Isolated Shared Group Pots',
    description:
      'Hold group trip, roommate utility, event, or project collections in walled-off pots with member checklists, compressed receipt photos, and PDF/CSV proof.',
    highlights: ['Excluded from personal cap', 'Shareable group reports'],
  },
  {
    icon: HandCoins,
    badge: 'Bi-Directional',
    color: 'bg-rose-600',
    accent: 'group-hover:border-rose-300',
    title: 'Debt & Borrowing Ledger',
    description:
      'Keep clear records of both money you owe and money owed to you—with partial repayment tracking and automatic links to your Pay-Yourself-First split rules.',
    highlights: ['Owed by Me & Owed to Me', 'Auto-split debt payoff link'],
  },
  {
    icon: Sliders,
    badge: 'Flexible Setup',
    color: 'bg-slate-800',
    accent: 'group-hover:border-slate-400',
    title: 'Fully Customizable Tracker',
    description:
      'Choose from 7 currencies, 5 starter presets, custom categories, quick-log chips, savings benchmarks, and toggle individual modules on or off anytime.',
    highlights: ['1-click custom quick-logs', 'JSON backup & CSV ledger'],
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: UserPlus,
    title: 'Create Account & Pick Your Preset',
    body: 'Sign up in seconds, choose your currency and lifestyle preset (Personal, Professional, Freelancer, Student, or Minimal), and toggle only the modules you want.',
  },
  {
    step: '02',
    icon: Zap,
    title: 'Allocate Income & Capture Fast',
    body: 'Log incoming paydays or allowances with automatic Pay-Yourself-First splits, then record everyday expenses in 1 click using custom quick-log presets.',
  },
  {
    step: '03',
    icon: Radar,
    title: 'Track Pace, Goals & Group Proof',
    body: 'Monitor your live Daily Safe-to-Spend gauge, check Analytics & Spending Radar for leaks, and export clean PDF/CSV reports whenever you need them.',
  },
];

const AUDIENCE_CARDS = [
  {
    icon: Briefcase,
    presetTag: 'Bi-Weekly / Monthly',
    title: 'Salaried & Professionals',
    detail:
      'Pace bi-weekly or monthly paydays, reserve fixed bills upfront, and stay ahead of your customizable Net Savings Rate target.',
  },
  {
    icon: Laptop,
    presetTag: 'Irregular Payouts',
    title: 'Freelancers & Creators',
    detail:
      'Smooth out irregular client payouts across custom target dates without guessing what is safe to spend each day.',
  },
  {
    icon: HomeIcon,
    presetTag: 'Multi-Wallet + Pots',
    title: 'Households & Roommates',
    detail:
      'Track balances across cash, e-wallets, and banks while keeping shared utility, rent, or trip pots strictly isolated.',
  },
  {
    icon: GraduationCap,
    presetTag: 'Weekly + Streaks',
    title: 'Students & Young Adults',
    detail:
      'Capture everyday expenses in seconds with 1-click presets, streak habits, 9 PM Pocket Sweeps, and protected group project funds.',
  },
];

export function LandingPage({ state }: LandingPageProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(
    state.currencyCode || 'PHP'
  );
  const [activeSection, setActiveSection] = useState<NavSectionId>('top');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  const isAuthenticated = state.isAuthenticated;

  useEffect(() => {
    const handleScroll = () => {
      setHasScrolled(window.scrollY > 12);
      if (window.scrollY < 160) {
        setActiveSection('top');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    const sectionIds: NavSectionId[] = [
      'top',
      'preview',
      'features',
      'how-it-works',
      'who-its-for',
      'faq',
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.id as NavSectionId;
          if (sectionIds.includes(id)) {
            setActiveSection(id);
          }
        }
      },
      {
        rootMargin: '-22% 0px -55% 0px',
        threshold: [0.1, 0.35, 0.6],
      }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      window.removeEventListener('scroll', handleScroll);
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

  const handleSignOut = async () => {
    await logoutAccount();
    setMobileMenuOpen(false);
    showToast({
      message: 'Signed out. System features are now locked behind login.',
      tone: 'info',
    });
  };

  const scrollTo = (id: NavSectionId | 'privacy') => {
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
    <div id="top" className="min-h-dvh bg-[#F7F9FB] text-slate-900 flex flex-col">
      {/* Public Informational Sticky Header — Auth-Gated, No Internal Workspace Tabs */}
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-200 ${
          hasScrolled
            ? 'border-slate-200/90 bg-white/92 backdrop-blur-lg shadow-xs shadow-slate-900/[0.03]'
            : 'border-slate-200/70 bg-white/85 backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16">
          {/* Brand */}
          <button
            type="button"
            onClick={() => scrollTo('top')}
            className="flex items-center gap-2.5 cursor-pointer text-left shrink-0"
          >
            <BrandMark size="md" />
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Allocat
              </span>
              <span className="hidden sm:inline-block rounded-full bg-teal-50 border border-teal-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                Personal Finance
              </span>
            </div>
          </button>

          {/* Desktop Informational Scroll-Spy Navigation */}
          <nav
            aria-label="Homepage sections"
            className="hidden lg:flex items-center gap-1 rounded-xl bg-slate-100/80 p-1 text-xs font-semibold text-slate-600"
          >
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => scrollTo(sec.id)}
                  className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 font-bold shadow-2xs ring-1 ring-slate-200/80'
                      : 'hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </nav>

          {/* Desktop Auth Actions + Mobile Menu Trigger */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <span className="hidden xl:inline-block text-xs font-semibold text-slate-500 mr-1">
                  Signed in as{' '}
                  <strong className="text-slate-800">
                    {state.authAccount?.display_name}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">Open Workspace</span>
                  <span className="sm:hidden">Workspace</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition cursor-pointer"
                >
                  <LogIn className="h-4 w-4 text-teal-600" />
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  Get Started
                </button>
              </>
            )}

            {/* Mobile & Tablet Nav Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200/80 bg-white px-4 pt-3 pb-4 shadow-lg space-y-3">
            <nav
              aria-label="Mobile homepage sections"
              className="grid grid-cols-2 sm:grid-cols-3 gap-1.5"
            >
              {NAV_SECTIONS.map((sec) => {
                const isActive = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollTo(sec.id)}
                    className={`rounded-xl px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200/80'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/dashboard');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Open Workspace
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/register');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
                  >
                    <UserPlus className="h-4 w-4 shrink-0" />
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/login');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2.5 text-xs font-bold text-teal-900 hover:bg-teal-100 transition cursor-pointer"
                  >
                    <LogIn className="h-4 w-4 shrink-0 text-teal-600" />
                    Log In / Demo
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Refined Fintech Light Hero Section */}
        <section className="relative overflow-hidden bg-[#F7F9FB]">
          {/* Subtle Architectural Grid & Ambient Teal Glow */}
          <div
            className="pointer-events-none absolute inset-0 bg-fintech-grid opacity-70"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-[420px] w-[760px] rounded-full bg-teal-400/[0.09] blur-3xl"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-bold text-teal-800 shadow-2xs">
                  <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                  Dynamic &amp; Customizable Personal Finance System
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-slate-900 leading-[1.08]">
                  Allocate every unit.{' '}
                  <span className="bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
                    Know what’s safe to spend today.
                  </span>
                </h1>

                <p className="text-base sm:text-[17px] text-slate-600 leading-relaxed max-w-xl">
                  <strong className="font-bold text-slate-900">Allocat</strong> turns
                  multi-wallet balances, locked savings, upcoming bills, and shared group
                  funds into one honest daily spending cap—tailored to your currency, income
                  cycle, and habits.
                </p>

                {/* Auth-Gated Primary & Secondary CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {isAuthenticated ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition cursor-pointer"
                      >
                        Continue to My Workspace
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTo('preview')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                      >
                        Explore Preview
                      </button>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="inline-flex items-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-slate-900/10 hover:bg-slate-800 transition cursor-pointer"
                      >
                        Create Free Account
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50/90 px-5 py-3.5 text-sm font-bold text-teal-900 hover:bg-teal-100 transition cursor-pointer"
                      >
                        <LogIn className="h-4 w-4 text-teal-600" />
                        Log In / Demo Account
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollTo('preview')}
                        className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3.5 text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-white/80 transition cursor-pointer"
                      >
                        See Live Preview
                      </button>
                    </>
                  )}
                </div>

                {/* Trust Guarantees */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-teal-600" />
                    Account-Protected Workspace
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-600" />
                    No Bank Login Required
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-600" />
                    Private Local-First Storage
                  </span>
                </div>
              </div>

              {/* Right Column: Interactive Multi-Currency & Preset Simulator */}
              <div className="lg:col-span-6">
                <SafeToSpendSimulator
                  currencyCode={currencyCode}
                  onCurrencyChange={setCurrencyCode}
                />
              </div>
            </div>

            {/* 4-Metric System Capability Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {CAPABILITY_METRICS.map((metric) => {
                const Icon = metric.icon;
                return (
                  <div
                    key={metric.value}
                    className="rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-xs p-4 shadow-2xs flex items-start gap-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900">
                        {metric.value}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                        {metric.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive Read-Only Workspace Preview Section */}
        <WorkspacePreviewSection
          currencyCode={currencyCode}
          isAuthenticated={isAuthenticated}
          onPrimaryAction={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
        />

        {/* Core Features Showcase Section (Informational — No Direct Unauthenticated Links) */}
        <section
          id="features"
          className="scroll-mt-20 border-t border-slate-200/80 bg-[#F7F9FB] py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Inside the System
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Six core finance tools working together in one workspace
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every module lives privately inside your signed-in workspace and can be
                toggled on or off anytime to match your exact budgeting style.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <article
                    key={card.title}
                    className={`group rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4 ${card.accent}`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-xs ${card.color}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-slate-50 border border-slate-200/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          {card.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        {card.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {card.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                      {card.highlights.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600"
                        >
                          <CheckCircle2 className="h-3 w-3 text-teal-600 shrink-0" />
                          {item}
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-slate-200/80 bg-white py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                How It Works
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Up and running in three simple steps
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Start with a clean preset or test-drive the pre-loaded Demo account in under
                thirty seconds.
              </p>
            </div>

            <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Subtle Desktop Step Connector Line */}
              <div
                className="hidden md:block pointer-events-none absolute top-11 left-[16%] right-[16%] h-px bg-gradient-to-r from-teal-200 via-teal-300 to-teal-200"
                aria-hidden="true"
              />

              {HOW_IT_WORKS_STEPS.map((item) => {
                const StepIcon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="relative rounded-2xl border border-slate-200/90 bg-slate-50/70 p-6 space-y-3.5 hover:bg-white hover:shadow-sm transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-xs font-extrabold text-white shadow-xs">
                        {item.step}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-slate-200/80 text-teal-700">
                        <StepIcon className="h-4.5 w-4.5" />
                      </div>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Who It's For Section */}
        <section
          id="who-its-for"
          className="scroll-mt-20 border-t border-slate-200/80 bg-[#F7F9FB] py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Built for Everyone
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  One dynamic finance system—adapted to how you actually earn and spend
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 self-start lg:self-auto rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-800">
                <Sliders className="h-3.5 w-3.5 text-teal-600" />
                Plus a Minimal / Custom preset with 5 clean categories
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {AUDIENCE_CARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md hover:border-teal-200 transition space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {item.presetTag}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Privacy & Architecture + Interactive FAQ */}
        <PrivacyAndFaqSection />

        {/* Final Auth-Gated Conversion Banner */}
        <section className="bg-[#F7F9FB] pb-16 lg:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-8 sm:p-11 text-white shadow-xl shadow-slate-900/15 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
              <div
                className="pointer-events-none absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative max-w-xl space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
                  <ShieldCheck className="h-4 w-4" />
                  Private, Offline-First &amp; Ready to Test
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Ready to take control of your daily cashflow?
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Create your own private account in seconds or explore every dashboard,
                  chart, and isolated group pot inside the built-in Demo Testing Account on
                  the Login page.
                </p>
              </div>
              <div className="relative flex flex-wrap items-center gap-3 shrink-0">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-teal-400 transition cursor-pointer shadow-sm"
                  >
                    Open My Workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/register')}
                      className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-teal-400 transition cursor-pointer shadow-sm"
                    >
                      Create Free Account
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/20 transition cursor-pointer"
                    >
                      <LogIn className="h-4 w-4 text-teal-300" />
                      Sign In / Demo
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Structured Multi-Column Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-100">
            {/* Brand Column */}
            <div className="md:col-span-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandMark size="sm" />
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  Allocat
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed max-w-sm">
                A dynamic, customizable, local-first personal finance web system for daily
                Safe-to-Spend pacing, Pay-Yourself-First auto-splits, analytics, and
                strictly isolated shared group pots.
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                Local-First IndexedDB · Integer Centavo Precision
              </div>
            </div>

            {/* Explore Links */}
            <div className="md:col-span-3 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Explore
              </h3>
              <ul className="space-y-2 text-xs font-semibold text-slate-600">
                {NAV_SECTIONS.map((sec) => (
                  <li key={sec.id}>
                    <button
                      type="button"
                      onClick={() => scrollTo(sec.id)}
                      className="hover:text-teal-700 transition cursor-pointer"
                    >
                      {sec.label}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => scrollTo('privacy')}
                    className="hover:text-teal-700 transition cursor-pointer"
                  >
                    Privacy &amp; Architecture
                  </button>
                </li>
              </ul>
            </div>

            {/* Account Links (Auth-Gated) */}
            <div className="md:col-span-3 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Account
              </h3>
              <ul className="space-y-2 text-xs font-semibold text-slate-600">
                {isAuthenticated ? (
                  <>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="hover:text-teal-700 transition cursor-pointer"
                      >
                        Open My Workspace
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="hover:text-rose-600 transition cursor-pointer"
                      >
                        Sign Out
                      </button>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="hover:text-teal-700 transition cursor-pointer"
                      >
                        Create Free Account
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="hover:text-teal-700 transition cursor-pointer"
                      >
                        Log In &amp; Demo Account
                      </button>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div className="font-semibold text-slate-700">
              Allocat — Personal Finance &amp; Safe-to-Spend Web System
            </div>
            <div>Offline-First PWA · Ready for Laravel + Neon Cloud Sync</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
