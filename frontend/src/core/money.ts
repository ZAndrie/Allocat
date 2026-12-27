import type { AllowanceCycle } from './types';

/**
 * Safely converts a peso string or number into integer centavos
 * without floating-point precision drift.
 */
export function pesosToCents(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0;
    return Math.round(input * 100);
  }
  const cleaned = input.replace(/[₱,\s]/g, '').trim();
  if (!cleaned) return 0;

  const isNegative = cleaned.startsWith('-');
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;
  const match = unsigned.match(/^(\d*)(?:\.(\d*))?$/);
  if (!match) return 0;

  const wholePart = match[1] ? parseInt(match[1], 10) : 0;
  const fracRaw = (match[2] ?? '').slice(0, 2).padEnd(2, '0');
  const fracPart = parseInt(fracRaw || '0', 10);

  const total = wholePart * 100 + fracPart;
  return isNegative ? -total : total;
}

export function centsToPesos(cents: number): number {
  return cents / 100;
}

export function centsToInputString(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const sign = cents < 0 ? '-' : '';
  return frac === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(frac).padStart(2, '0')}`;
}

export function formatPHP(
  cents: number,
  options?: { showSign?: boolean; omitDecimalsIfZero?: boolean }
): string {
  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const pesos = absCents / 100;
  const hasDecimals = absCents % 100 !== 0;

  const formatted = new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: options?.omitDecimalsIfZero && !hasDecimals ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(pesos);

  if (isNegative) return `-₱${formatted}`;
  if (options?.showSign && cents > 0) return `+₱${formatted}`;
  return `₱${formatted}`;
}

/**
 * Returns local calendar date key `YYYY-MM-DD`.
 */
export function toLocalDateKey(input: Date | string = new Date()): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses `YYYY-MM-DD` at UTC noon to guarantee DST-safe calendar day differences.
 */
function parseDateKeyToUtcNoonMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  return Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

/**
 * Signed calendar days between two `YYYY-MM-DD` keys (`to - from`).
 */
export function calendarDaysBetween(fromDateKey: string, toDateKey: string): number {
  const diffMs = parseDateKeyToUtcNoonMs(toDateKey) - parseDateKeyToUtcNoonMs(fromDateKey);
  return Math.round(diffMs / 86_400_000);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const ms = parseDateKeyToUtcNoonMs(dateKey) + days * 86_400_000;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function cycleLengthDays(cycle: AllowanceCycle): number {
  switch (cycle) {
    case 'DAILY':
      return 1;
    case 'WEEKLY':
      return 7;
    case 'BIWEEKLY':
      return 14;
    case 'MONTHLY':
      return 30;
    case 'IRREGULAR':
      return 7;
  }
}

export function nextCycleDateKey(fromDateKey: string, cycle: AllowanceCycle): string {
  return addDaysToDateKey(fromDateKey, cycleLengthDays(cycle));
}

export function formatShortDate(dateKey: string): string {
  const ms = parseDateKeyToUtcNoonMs(dateKey);
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ms));
}
