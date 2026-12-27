import { cycleLengthDays } from './money';
import type { AllowanceCycle, InflowType, SplitRule } from './types';

export interface SplitAllocation {
  ruleId: string;
  ruleName: string;
  destinationBucketId: string;
  linkedDebtId: string | null;
  requestedCents: number;
  allocatedCents: number;
  wasCapped: boolean;
}

export interface SplitEvaluationInput {
  inflowAmountCents: number;
  inflowType: InflowType;
  rules: SplitRule[];
  applySplitsToNonAllowance?: boolean;
  allowanceCycle: AllowanceCycle;
  essentialDailyFloorCents: number;
}

export interface SplitEvaluationResult {
  shouldAutoSplit: boolean;
  allocations: SplitAllocation[];
  totalAllocatedCents: number;
  remainingPersonalCents: number;
  wasShortfall: boolean;
  projectedDailyPersonalCents: number;
  guardrailWarning: string | null;
}

/**
 * Evaluates active "Pay Yourself First" auto-split rules for an incoming deposit.
 *
 * Invariants:
 * - SHARED_COLLECTION inflows NEVER trigger personal split rules.
 * - Rules evaluate in ascending `priority_order`, clamping to remaining inflow
 *   so liquid cash never goes negative.
 * - Emits a non-blocking guardrail warning if remaining daily spending falls
 *   below `essentialDailyFloorCents`.
 */
export function evaluateSplitRules(
  input: SplitEvaluationInput
): SplitEvaluationResult {
  const days = cycleLengthDays(input.allowanceCycle);

  // Strict co-mingling rule: shared pot collections NEVER trigger personal splits
  if (input.inflowType === 'SHARED_COLLECTION') {
    return {
      shouldAutoSplit: false,
      allocations: [],
      totalAllocatedCents: 0,
      remainingPersonalCents: input.inflowAmountCents,
      wasShortfall: false,
      projectedDailyPersonalCents: 0,
      guardrailWarning: null,
    };
  }

  const shouldAutoSplit =
    input.inflowType === 'ALLOWANCE' || Boolean(input.applySplitsToNonAllowance);

  if (!shouldAutoSplit || input.inflowAmountCents <= 0) {
    const projectedDaily = Math.floor(
      Math.max(0, input.inflowAmountCents) / days
    );
    return {
      shouldAutoSplit: false,
      allocations: [],
      totalAllocatedCents: 0,
      remainingPersonalCents: Math.max(0, input.inflowAmountCents),
      wasShortfall: false,
      projectedDailyPersonalCents: projectedDaily,
      guardrailWarning: null,
    };
  }

  const activeRules = input.rules
    .filter(
      (r) =>
        !r.deleted_at &&
        r.is_active &&
        r.trigger_type === 'ON_ALLOWANCE_LOGGED'
    )
    .sort((a, b) => a.priority_order - b.priority_order);

  let remaining = input.inflowAmountCents;
  let wasShortfall = false;
  const allocations: SplitAllocation[] = [];

  for (const rule of activeRules) {
    const requestedCents =
      rule.split_type === 'FIXED_AMOUNT'
        ? Math.max(0, Math.round(rule.allocation_value))
        : Math.floor((input.inflowAmountCents * rule.allocation_value) / 10_000);

    if (requestedCents <= 0) continue;

    const allocatedCents = Math.min(requestedCents, remaining);
    const wasCapped = allocatedCents < requestedCents;
    if (wasCapped) {
      wasShortfall = true;
    }

    if (allocatedCents > 0) {
      remaining -= allocatedCents;
      allocations.push({
        ruleId: rule.id,
        ruleName: rule.rule_name,
        destinationBucketId: rule.destination_bucket_id,
        linkedDebtId: rule.linked_debt_id,
        requestedCents,
        allocatedCents,
        wasCapped,
      });
    }
  }

  const totalAllocatedCents = input.inflowAmountCents - remaining;
  const projectedDailyPersonalCents = Math.floor(remaining / days);

  let guardrailWarning: string | null = null;
  if (
    allocations.length > 0 &&
    input.essentialDailyFloorCents > 0 &&
    projectedDailyPersonalCents < input.essentialDailyFloorCents
  ) {
    const dailyPesos = (projectedDailyPersonalCents / 100).toFixed(2);
    const floorPesos = (input.essentialDailyFloorCents / 100).toFixed(2);
    guardrailWarning = `These split rules leave ₱${dailyPesos}/day for spending, which is below your essential daily baseline of ₱${floorPesos}/day.`;
  }

  return {
    shouldAutoSplit: true,
    allocations,
    totalAllocatedCents,
    remainingPersonalCents: remaining,
    wasShortfall,
    projectedDailyPersonalCents,
    guardrailWarning,
  };
}
