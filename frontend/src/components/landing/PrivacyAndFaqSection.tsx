import { useState } from 'react';
import {
  ChevronDown,
  CloudCog,
  Cpu,
  Database,
  Download,
  HelpCircle,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';

const ARCHITECTURE_PILLARS = [
  {
    icon: Database,
    title: '100% Local-First Offline Storage',
    description:
      'Every quick-log, safe-to-spend recalculation, and split rule runs in 0 ms against local browser IndexedDB (Dexie.js)—working smoothly even with zero internet.',
  },
  {
    icon: KeyRound,
    title: 'Per-Account Isolation & Salted Auth',
    description:
      'Credentials use salted SHA-256 hashing and every table is strictly scoped per account ID, keeping wallets, goals, debts, and shared pots private.',
  },
  {
    icon: Cpu,
    title: 'Exact Integer Centavo Math',
    description:
      'Allocat stores and calculates all money in integer minor units instead of imprecise floating-point decimals—eliminating rounding drift across ledgers.',
  },
  {
    icon: Download,
    title: 'Full Portability & Cloud-Sync Ready',
    description:
      'Export 1-click JSON backups, CSV ledgers, or printable PDF digests anytime. Built on a sync-ready schema prepared for future Laravel + Neon cloud sync.',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Is my financial data sent to a third-party server or bank aggregator?',
    answer:
      'No. Allocat is local-first by design: your accounts, budgets, transactions, and compressed receipt photos stay inside your browser’s IndexedDB storage. You never have to link bank credentials, and you can export or wipe your local data anytime.',
  },
  {
    question: 'How can I explore Allocat before registering my own account?',
    answer:
      'Head to the Log In page to access the built-in Demo Testing Account (demo@allocat.ph). It comes pre-loaded with two weeks of realistic transactions, savings goals, debt entries, and an isolated Shared Group Pot so you can test every workflow immediately.',
  },
  {
    question: 'How does Allocat prevent me from spending group or roommate money?',
    answer:
      'Allocat separates physical funding sources (Cash, E-Wallets, Bank Accounts) from earmarked purposes (Buckets). Any funds placed in a Shared Group Pot are strictly excluded from your Daily Safe-to-Spend cap, personal burn-rate chart, and Net Savings Rate.',
  },
  {
    question: 'Does it work if my income is irregular, freelance, or weekly?',
    answer:
      'Yes. You can choose Daily, Weekly, Bi-Weekly, Monthly, or Irregular cycles and set any target date for your next income drop. Choose between spreading surplus evenly across remaining days or carrying today’s unused budget into tomorrow.',
  },
  {
    question: 'Which currencies and customization options are included?',
    answer:
      'Allocat supports 7 currencies (PHP ₱, USD $, EUR €, GBP £, SGD S$, AUD A$, JPY ¥), 5 starter lifestyle presets, customizable savings rate benchmarks, editable categories and quick-log chips, and live on/off toggles for all 6 tracker modules.',
  },
  {
    question: 'Can I back up my ledger or share proof of group expenses?',
    answer:
      'Yes. From Settings you can download a full JSON backup and restore it anytime, export clean CSV ledgers for spreadsheets, or generate printable PDF digests for both personal period reviews and Shared Group Pot audits.',
  },
];

export function PrivacyAndFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <>
      {/* Privacy & Local-First Architecture Section */}
      <section
        id="privacy"
        className="scroll-mt-20 border-t border-slate-200/80 bg-white py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Privacy &amp; Architecture
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Engineered for financial accuracy and local-first privacy
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Fast enough to log a coffee in two seconds without signal, strict enough to
                protect every centavo you allocate.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 self-start lg:self-auto rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
              <CloudCog className="h-4 w-4 text-teal-600" />
              PWA Installable · Works Offline
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {ARCHITECTURE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5 space-y-3 hover:border-teal-200 hover:bg-white hover:shadow-sm transition"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900">{pillar.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section
        id="faq"
        className="scroll-mt-20 border-t border-slate-200/80 bg-[#F7F9FB] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
                <HelpCircle className="h-3.5 w-3.5" />
                Common Questions
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Answers before you start
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Everything you need to know about privacy, multi-currency setups, isolated
                shared pots, and trying the Demo account.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-slate-200/80 rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openIdx === idx;
                const panelId = `faq-panel-${idx}`;
                return (
                  <div key={item.question} className="px-5 sm:px-6">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4.5 text-left cursor-pointer group"
                    >
                      <span className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-teal-600' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={panelId}
                        className="pb-5 pr-6 text-xs sm:text-sm text-slate-600 leading-relaxed"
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
    </>
  );
}
