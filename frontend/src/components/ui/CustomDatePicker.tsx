import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface QuickDatePreset {
  label: string;
  daysFromToday: number;
}

interface CustomDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  clearable?: boolean;
  quickPresets?: QuickDatePreset[];
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseDateKey(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function toKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatReadable(key: string): string {
  const dt = parseDateKey(key);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function addDaysFromToday(days: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

export function CustomDatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  disabled = false,
  size = 'md',
  className = '',
  clearable = false,
  quickPresets,
}: CustomDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => parseDateKey(value), [value]);
  const todayKey = useMemo(() => toKey(new Date()), []);

  const [viewYear, setViewYear] = useState(
    () => selectedDate?.getFullYear() ?? new Date().getFullYear()
  );
  const [viewMonth, setViewMonth] = useState(
    () => selectedDate?.getMonth() ?? new Date().getMonth()
  );

  useEffect(() => {
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [selectedDate]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        key: toKey(new Date(viewYear, viewMonth, day)),
        day,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToggle = () => {
    if (disabled) return;
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceRight = window.innerWidth - rect.left;
      setOpenUpward(spaceBelow < 260 && rect.top > spaceBelow);
      setAlignRight(spaceRight < 252 && rect.right > 240);
    }
    setOpen((prev) => !prev);
  };

  const sizePadding = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

  return (
    <div ref={rootRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        style={{
          backgroundColor: 'var(--ws-surface, #ffffff)',
          color: value ? 'var(--ws-text, #18181b)' : 'var(--ws-text-muted, #71717a)',
          borderColor: open ? 'var(--ws-accent, #059669)' : 'var(--ws-border, #e4e4e7)',
          boxShadow: open ? '0 0 0 2px var(--ws-accent-soft, rgba(16,185,129,0.14))' : undefined,
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border text-left transition cursor-pointer disabled:opacity-50 ${sizePadding}`}
      >
        <span className="truncate font-medium tabular-nums">
          {value ? formatReadable(value) : placeholder}
        </span>
        <CalendarIcon
          className="h-4 w-4 shrink-0"
          style={{ color: open ? 'var(--ws-accent, #059669)' : 'var(--ws-text-muted, #71717a)' }}
        />
      </button>

      {open && (
        <div
          style={{
            backgroundColor: 'var(--ws-surface, #ffffff)',
            borderColor: 'var(--ws-border, #e4e4e7)',
            color: 'var(--ws-text, #18181b)',
          }}
          className={`absolute z-50 w-60 max-w-[calc(100vw-2rem)] rounded-xl border p-2.5 shadow-xl ${
            alignRight ? 'right-0' : 'left-0'
          } ${openUpward ? 'bottom-full mb-1' : 'top-full mt-1'}`}
        >
          {/* Month Header */}
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              style={{
                borderColor: 'var(--ws-border, #e4e4e7)',
                color: 'var(--ws-text, #18181b)',
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md border hover:opacity-80 transition cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="text-xs font-semibold tracking-tight">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              style={{
                borderColor: 'var(--ws-border, #e4e4e7)',
                color: 'var(--ws-text, #18181b)',
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md border hover:opacity-80 transition cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Weekday Row */}
          <div className="grid grid-cols-7 gap-0.5 mb-0.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[9px] font-semibold uppercase tracking-wider py-0.5"
                style={{ color: 'var(--ws-text-muted, #71717a)' }}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarDays.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-6.5" />;
              }
              const isSelected = cell.key === value;
              const isToday = cell.key === todayKey;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    onChange(cell.key);
                    setOpen(false);
                  }}
                  style={
                    isSelected
                      ? {
                          backgroundColor: 'var(--ws-accent, #059669)',
                          color: '#ffffff',
                        }
                      : isToday
                      ? {
                          borderColor: 'var(--ws-accent, #059669)',
                          color: 'var(--ws-accent, #059669)',
                        }
                      : {
                          color: 'var(--ws-text, #18181b)',
                        }
                  }
                  className={`h-6.5 w-full rounded-md text-[11px] font-medium tabular-nums transition cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'font-bold shadow-xs'
                      : isToday
                      ? 'border font-bold'
                      : 'hover:opacity-75'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts */}
          <div
            className="mt-2 pt-2 border-t flex flex-wrap items-center gap-1"
            style={{ borderColor: 'var(--ws-border, #e4e4e7)' }}
          >
            {(
              quickPresets ?? [
                { label: 'Today', daysFromToday: 0 },
                { label: 'In 7 days', daysFromToday: 7 },
                { label: 'In 14 days', daysFromToday: 14 },
              ]
            ).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onChange(addDaysFromToday(preset.daysFromToday));
                  setOpen(false);
                }}
                style={{
                  backgroundColor: 'var(--ws-surface-muted, #f4f4f5)',
                  color: 'var(--ws-text, #18181b)',
                }}
                className="rounded-full px-2 py-0.5 text-[10px] font-medium hover:opacity-85 transition cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
            {clearable && value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                style={{ color: 'var(--ws-text-muted, #71717a)' }}
                className="ml-auto text-[10px] underline underline-offset-2 hover:opacity-80 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
