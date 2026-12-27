import { addDaysToDateKey, calendarDaysBetween, cycleLengthDays, toLocalDateKey } from './money';
import type { AllowanceCycle, Bucket, SplitRule, Transaction } from './types';

export type GoalEtaSource = 'REACHED' | 'ROLLING_ACTUAL' | 'PROJECTED_SPLIT' | 'NO_PACE';

export interface GoalEtaInput {
  bucket: Bucket;
  transactions: Transaction[];
  todayDateKey: string;
  windowDays?: number; // Default 14
  splitRules?: SplitRule[];
  allowanceCycle?: AllowanceCycle;
  typicalAllowanceCents?: number;
}

export interface GoalEtaResult {
  remainingAmountCents: number;
  progressPercent: number;
  dailyPaceCents: number;
  etaDays: number | null;
  etaDateKey: string | null;
  etaSource: GoalEtaSource;
}

/**
 * Formula 3: Cold-Start-Safe Goal Completion ETA.
 *
 * Protects against:
 * - Zero-division when no contributions exist yet
 * - Artificial ETA inflation on brand-new buckets (caps window at bucket age)
 * - Falls back to projected active split rules if no historical contributions yet
 */
export function computeGoalEta(input: GoalEtaInput): GoalEtaResult {
  const target = input.bucket.target_amount_cents ?? 0;
  const current = Math.max(0, input.bucket.current_balance_cents);
  const remainingAmountCents = Math.max(0, target - current);
  const progressPercent =
    target <= 0 ? 0 : Math.min(100, Math.round((current / target) * 100));

  if (target > 0 && current >= target) {
    return {
      remainingAmountCents: 0,
      progressPercent: 100,
      dailyPaceCents: 0,
      etaDays: 0,
      etaDateKey: input.todayDateKey,
      etaSource: 'REACHED',
    };
  }

  const windowDays = input.windowDays ?? 14;
  const createdDateKey = toLocalDateKey(input.bucket.created_at);
  const bucketAgeDays = Math.max(
    1,
    calendarDaysBetween(createdDateKey, input.todayDateKey) + 1
  );
  const effectiveWindowDays = Math.max(1, Math.min(windowDays, bucketAgeDays));
  const cutoffDateKey = addDaysToDateKey(input.todayDateKey, -(effectiveWindowDays - 1));

  let netContributionsCents = 0;
  for (const tx of input.transactions) {
    if (tx.deleted_at) continue;
    const txDateKey = toLocalDateKey(tx.occurred_at);
    if (txDateKey < cutoffDateKey || txDateKey > input.todayDateKey) continue;

    const isInflowToBucket =
      (tx.transaction_type === 'INCOME' && tx.bucket_id === input.bucket.id) ||
      ((tx.transaction_type === 'BUCKET_TRANSFER' || tx.transaction_type === 'SWEEP') &&
        tx.destination_bucket_id === input.bucket.id);

    const isOutflowFromBucket =
      (tx.transaction_type === 'EXPENSE' && tx.bucket_id === input.bucket.id) ||
      ((tx.transaction_type === 'BUCKET_TRANSFER' || tx.transaction_type === 'SWEEP') &&
        tx.bucket_id === input.bucket.id);

    if (isInflowToBucket) netContributionsCents += tx.amount_cents;
    if (isOutflowFromBucket) netContributionsCents -= tx.amount_cents;
  }

  const dailyActualPaceCents = Math.floor(netContributionsCents / effectiveWindowDays);

  if (dailyActualPaceCents > 0 && target > 0) {
    const etaDays = Math.ceil(remainingAmountCents / dailyActualPaceCents);
    return {
      remainingAmountCents,
      progressPercent,
      dailyPaceCents: dailyActualPaceCents,
      etaDays,
      etaDateKey: addDaysToDateKey(input.todayDateKey, etaDays),
      etaSource: 'ROLLING_ACTUAL',
    };
  }

  // Fallback: check if active split rules target this bucket
  const matchingRules = (input.splitRules ?? []).filter(
    (r) =>
      !r.deleted_at &&
      r.is_active &&
      r.destination_bucket_id === input.bucket.id
  );

  if (matchingRules.length > 0 && target > 0) {
    const cycleDays = cycleLengthDays(input.allowanceCycle ?? 'WEEKLY');
    let projectedPerCycleCents = 0;

    for (const rule of matchingRules) {
      if (rule.split_type === 'FIXED_AMOUNT') {
        projectedPerCycleCents +=
          rule.trigger_type === 'SCHEDULED_DAILY'
            ? rule.allocation_value * cycleDays
            : rule.allocation_value;
      } else if (input.typicalAllowanceCents && input.typicalAllowanceCents > 0) {
        projectedPerCycleCents += Math.floor(
          (input.typicalAllowanceCents * rule.allocation_value) / 10_000
        );
      }
    }

    const projectedDailyCents = Math.floor(projectedPerCycleCents / cycleDays);
    if (projectedDailyCents > 0) {
      const etaDays = Math.ceil(remainingAmountCents / projectedDailyCents);
      return {
        remainingAmountCents,
        progressPercent,
        dailyPaceCents: projectedDailyCents,
        etaDays,
        etaDateKey: addDaysToDateKey(input.todayDateKey, etaDays),
        etaSource: 'PROJECTED_SPLIT',
      };
    }
  }

  return {
    remainingAmountCents,
    progressPercent,
    dailyPaceCents: 0,
    etaDays: null,
    etaDateKey: null,
    etaSource: 'NO_PACE',
  };
}

/**
 * Feature C Live Impact helper: previews how many days closer a goal moves
 * if the student channels a skipped discretionary purchase (e.g., ₱80 iced coffee)
 * directly into the goal bucket right now.
 */
export function simulateBoostEtaDaysSaved(
  currentEta: GoalEtaResult,
  boostCents: number
): number {
  if (
    boostCents <= 0 ||
    currentEta.etaDays === null ||
    currentEta.etaDays <= 0 ||
    currentEta.dailyPaceCents <= 0
  ) {
    return 0;
  }
  const newRemaining = Math.max(0, currentEta.remainingAmountCents - boostCents);
  const newEtaDays = Math.ceil(newRemaining / currentEta.dailyPaceCents);
  return Math.max(0, currentEta.etaDays - newEtaDays);
}

