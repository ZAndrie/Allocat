import { useEffect, useState } from 'react';

interface AllocationSlice {
  id: string;
  label: string;
  share: number;
  barColor: string;
  activeText: string;
  note: string;
}

const SLICES: AllocationSlice[] = [
  {
    id: 'spending',
    label: 'Everyday spending',
    share: 48,
    barColor: 'bg-stone-900',
    activeText: 'text-stone-950',
    note: 'Divided calmly across the days until your next payday.',
  },
  {
    id: 'savings',
    label: 'Savings',
    share: 22,
    barColor: 'bg-teal-700',
    activeText: 'text-teal-800',
    note: 'Set aside first, protected from everyday impulse spending.',
  },
  {
    id: 'bills',
    label: 'Upcoming bills',
    share: 18,
    barColor: 'bg-stone-500',
    activeText: 'text-stone-900',
    note: 'Rent and utilities held back so due dates never catch you off guard.',
  },
  {
    id: 'shared',
    label: 'Shared pots',
    share: 12,
    barColor: 'bg-amber-700/80',
    activeText: 'text-amber-900',
    note: 'Trip and roommate collections kept apart from your personal budget.',
  },
];

/**
 * A razor-thin architectural hairline partition that quietly illustrates
 * Allocat's core idea: dividing one balance into clear, calm places.
 */
export function AllocationRibbon() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLICES.length);
    }, 3600);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  const active = SLICES[activeIndex];

  return (
    <div
      className="mx-auto w-full max-w-[44rem] pt-5 sm:pt-7"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Animated Proportional Hairline Rule */}
      <div
        className="anim-rule-expand flex h-[3px] w-full items-center gap-[3px]"
        aria-hidden="true"
      >
        {SLICES.map((slice, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <div
              key={slice.id}
              style={{ width: `${slice.share}%` }}
              className={`h-full transition-all duration-500 ease-out ${slice.barColor} ${
                isCurrent ? 'opacity-100 scale-y-150' : 'opacity-25 hover:opacity-50'
              }`}
            />
          );
        })}
      </div>

      {/* Drafting Ticks & Interactive Ledger Labels */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-y-2.5 gap-x-3 text-left">
        {SLICES.map((slice, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <button
              key={slice.id}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onFocus={() => {
                setIsPaused(true);
                setActiveIndex(idx);
              }}
              onBlur={() => setIsPaused(false)}
              onClick={() => setActiveIndex(idx)}
              aria-pressed={isCurrent}
              className="group flex items-baseline gap-1.5 border-l border-stone-300/90 pl-2.5 py-0.5 text-left transition-colors cursor-pointer"
            >
              <span
                className={`text-sm whitespace-nowrap transition-colors duration-300 ${
                  isCurrent
                    ? `${slice.activeText} underline underline-offset-4 decoration-stone-300`
                    : 'text-stone-500 group-hover:text-stone-800'
                }`}
              >
                {slice.label}
              </span>
              <span
                className={`text-xs tabular-nums transition-opacity duration-300 ${
                  isCurrent ? 'text-stone-600 opacity-100' : 'text-stone-400 opacity-70'
                }`}
              >
                {slice.share}%
              </span>
            </button>
          );
        })}
      </div>

      {/* Calm Single-Line Editorial Whisper */}
      <p
        key={active.id}
        className="mt-3 min-h-[1.5rem] text-sm italic text-stone-500 transition-opacity duration-300"
      >
        {active.note}
      </p>
    </div>
  );
}
