import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

interface StepItem {
  number: string;
  title: string;
  body: string;
  folioLabel: string;
}

const STEPS: StepItem[] = [
  {
    number: '01',
    title: 'Set aside what matters first',
    body: 'When payday or your allowance arrives, tuck away money for savings goals, upcoming bills, and debts before everyday spending begins.',
    folioLabel: 'Payday allocation slip',
  },
  {
    number: '02',
    title: 'See one honest daily limit',
    body: 'What remains is divided across the days until your next income. Spend less today and carry the extra into tomorrow, or sweep it into savings at night.',
    folioLabel: 'Daily spending allowance',
  },
  {
    number: '03',
    title: 'Keep group money out of your budget',
    body: 'Holding rent for roommates or collecting for a trip? Track who paid and save receipt photos in a separate pot that never inflates your personal budget.',
    folioLabel: 'Separate group pot',
  },
];

function FolioStepOne() {
  return (
    <div className="anim-editorial-rise space-y-6">
      <div className="flex items-baseline justify-between border-b border-stone-200 pb-4">
        <div>
          <div className="text-sm text-stone-500">Incoming payday</div>
          <div className="mt-1 text-4xl sm:text-[2.6rem] font-normal tracking-tight text-stone-900 tabular-nums leading-none">
            ₱18,000
          </div>
        </div>
        <span className="text-sm italic text-teal-800">Sorted automatically</span>
      </div>

      {/* Subtle Architectural Routing Fork */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between text-base">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-teal-700" />
            <div>
              <div className="text-stone-900">Savings jar</div>
              <div className="text-xs text-stone-500">20% set aside first</div>
            </div>
          </div>
          <span className="text-lg text-stone-900 tabular-nums">₱3,600</span>
        </div>

        <div className="flex items-center justify-between text-base border-t border-stone-100 pt-3.5">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-stone-400" />
            <div>
              <div className="text-stone-900">Upcoming bills</div>
              <div className="text-xs text-stone-500">Rent &amp; internet reserved</div>
            </div>
          </div>
          <span className="text-lg text-stone-900 tabular-nums">₱5,400</span>
        </div>

        <div className="flex items-center justify-between text-base border-t border-stone-200 pt-4">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-stone-900" />
            <div>
              <div className="text-stone-900">Yours to spend</div>
              <div className="text-xs text-stone-500">Divided across 14 days</div>
            </div>
          </div>
          <span className="text-2xl text-teal-800 tabular-nums">₱9,000</span>
        </div>
      </div>

      <p className="border-t border-stone-100 pt-4 text-sm italic text-stone-500">
        Your goals and bills are protected before the first purchase of the week.
      </p>
    </div>
  );
}

function FolioStepTwo() {
  const radius = 64;
  const circumference = Math.PI * radius;
  const remainingRatio = 0.7;
  const dashOffset = circumference * (1 - remainingRatio);

  return (
    <div className="anim-editorial-rise space-y-6">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-stone-500">Safe to spend today</span>
        <span className="text-sm italic text-teal-800">14 days to payday</span>
      </div>

      {/* Minimalist Architectural Dial */}
      <div className="flex flex-col items-center pt-1 pb-2">
        <svg
          viewBox="0 0 160 88"
          className="w-48 overflow-visible"
          aria-hidden="true"
        >
          <path
            d="M 16 78 A 64 64 0 0 1 144 78"
            fill="none"
            stroke="#E7E5E4"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M 16 78 A 64 64 0 0 1 144 78"
            fill="none"
            stroke="#0F766E"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="-mt-11 text-center">
          <div className="text-4xl sm:text-[2.75rem] font-normal tracking-tight text-stone-900 tabular-nums leading-none">
            ₱452
          </div>
          <div className="mt-1.5 text-sm text-stone-500 tabular-nums">
            left of ₱642 today
          </div>
        </div>
      </div>

      <div className="divide-y divide-stone-100 border-y border-stone-200 text-[15px]">
        <div className="flex items-center justify-between py-3">
          <span className="text-stone-500">Spent so far today</span>
          <span className="text-stone-900 tabular-nums">₱190</span>
        </div>
        <div className="flex items-center justify-between py-3">
          <span className="text-stone-500">Leftover at night</span>
          <span className="italic text-teal-800">Carry forward or save</span>
        </div>
      </div>

      <p className="text-sm italic text-stone-500">
        One clear number each morning—no spreadsheets or guesswork required.
      </p>
    </div>
  );
}

function FolioStepThree() {
  const members = [
    { name: 'Jamie Cruz', amount: '₱1,000', paid: true },
    { name: 'Alex Reyes', amount: '₱1,000', paid: true },
    { name: 'Mika Santos', amount: '₱1,000', paid: true },
    { name: 'Devon Lim', amount: '₱500 / ₱1,000', paid: false },
  ];

  return (
    <div className="anim-editorial-rise space-y-5">
      <div className="flex items-baseline justify-between border-b border-dashed border-stone-300 pb-4">
        <div>
          <div className="text-sm text-stone-500">Group pot · Kept separate</div>
          <div className="mt-0.5 text-2xl font-normal text-stone-900">
            Weekend Trip Fund
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-normal text-stone-900 tabular-nums">₱3,500</div>
          <div className="text-xs text-stone-500">3 of 4 settled</div>
        </div>
      </div>

      <ul className="divide-y divide-stone-100 text-[15px]">
        {members.map((m) => (
          <li key={m.name} className="flex items-center justify-between py-2.5">
            <span className="text-stone-800">{m.name}</span>
            <span className="flex items-center gap-3 tabular-nums">
              <span className="text-stone-600">{m.amount}</span>
              {m.paid ? (
                <span className="inline-flex items-center gap-1 text-xs text-teal-800">
                  <Check className="h-3.5 w-3.5" />
                  Paid
                </span>
              ) : (
                <span className="text-xs italic text-stone-400">Partial</span>
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="border-t border-dashed border-stone-300 pt-3.5 flex items-center justify-between text-sm">
        <span className="italic text-stone-500">Effect on your personal budget</span>
        <span className="text-base text-teal-800 tabular-nums">₱0 mixed in</span>
      </div>
    </div>
  );
}

export function HowItWorksSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STEPS[activeIdx];

  const handlePrev = () => {
    setActiveIdx((prev) => (prev - 1 + STEPS.length) % STEPS.length);
  };

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % STEPS.length);
  };

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 space-y-12 lg:space-y-14">
      {/* Section Header */}
      <div className="max-w-2xl space-y-3.5">
        <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-normal tracking-[-0.02em] text-white leading-[1.12]">
          Your bank balance doesn’t tell the whole story.
        </h2>
        <p className="text-lg text-teal-50/85 leading-relaxed">
          Looking at one big number makes it easy to accidentally spend money that was
          already meant for rent, savings, or a friend’s share. Allocat keeps it clear in
          three steps.
        </p>
      </div>

      {/* Editorial Two-Column Walkthrough */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left: Interactive Chapter List */}
        <div
          role="tablist"
          aria-label="How Allocat works"
          className="lg:col-span-6 divide-y divide-white/15 border-y border-white/15"
        >
          {STEPS.map((step, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={step.number}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveIdx(idx)}
                className={`group relative w-full py-6 pl-5 pr-2 text-left transition-colors duration-300 cursor-pointer ${
                  isActive ? 'text-white' : 'text-teal-100/60 hover:text-teal-50/90'
                }`}
              >
                {/* Crisp Left Editorial Active Hairline */}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-5 bottom-5 w-[2px] transition-all duration-300 ${
                    isActive
                      ? 'bg-white opacity-100'
                      : 'bg-white/25 opacity-0 group-hover:opacity-60'
                  }`}
                />

                <div className="flex items-baseline gap-4">
                  <span
                    className={`text-xl tabular-nums transition-colors duration-300 ${
                      isActive ? 'text-teal-200' : 'text-teal-200/50'
                    }`}
                  >
                    {step.number}
                  </span>
                  <div className="space-y-2">
                    <h3
                      className={`text-2xl sm:text-[1.65rem] font-normal leading-snug transition-colors duration-300 ${
                        isActive ? 'text-white' : 'text-white/70 group-hover:text-white/95'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p
                      className={`text-base leading-relaxed transition-colors duration-300 ${
                        isActive ? 'text-teal-50/90' : 'text-teal-100/55'
                      }`}
                    >
                      {step.body}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Tactile Stacked Archival Paper Folio */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto max-w-lg lg:max-w-none">
            {/* Subtle Stacked Paper Sheet Backing */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 translate-x-2.5 translate-y-2.5 rounded-xl border border-white/15 bg-teal-900/45"
            />

            {/* Foreground White Archival Ledger Card */}
            <div className="relative rounded-xl bg-white p-7 sm:p-9 text-stone-900 shadow-[0_22px_50px_rgba(6,38,35,0.32)]">
              {/* Folio Header Bar */}
              <div className="mb-6 flex items-center justify-between border-b border-stone-200 pb-3.5 text-xs text-stone-500">
                <span className="italic">{current.folioLabel}</span>
                <span className="tabular-nums">
                  Step {current.number} of 0{STEPS.length}
                </span>
              </div>

              {/* Dynamic Visual Stage */}
              <div key={current.number} className="min-h-[290px]">
                {activeIdx === 0 && <FolioStepOne />}
                {activeIdx === 1 && <FolioStepTwo />}
                {activeIdx === 2 && <FolioStepThree />}
              </div>

              {/* Quiet Step Pagination Controls */}
              <div className="mt-6 flex items-center justify-between border-t border-stone-100 pt-4">
                <div className="flex items-center gap-2">
                  {STEPS.map((s, idx) => (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      aria-label={`View step ${s.number}: ${s.title}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === activeIdx
                          ? 'w-7 bg-teal-800'
                          : 'w-2 bg-stone-300 hover:bg-stone-400'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous step"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 text-stone-600 hover:border-teal-700 hover:text-teal-800 transition cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next step"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 text-stone-600 hover:border-teal-700 hover:text-teal-800 transition cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
