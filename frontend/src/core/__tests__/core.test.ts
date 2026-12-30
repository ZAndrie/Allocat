import { describe, expect, it } from 'vitest';
import {
  calendarDaysBetween,
  computeDualStreaks,
  computeGoalEta,
  computeLeakageRadar,
  computeNetSavingsRate,
  computeSafeToSpend,
  computeSpendingBreakdown,
  computeWeeklyBurnRate,
  evaluateSplitRules,
  formatMoney,
  formatPHP,
  getTrackerPreset,
  pesosToCents,
  simulateBoostEtaDaysSaved,
} from '../index';
import type {
  Account,
  Bucket,
  Category,
  FixedObligation,
  SplitRule,
  Transaction,
} from '../types';

const TS = '2026-12-27T08:00:00.000Z';

function makeAccount(id: string, balanceCents: number): Account {
  return {
    id,
    user_id: 'u1',
    name: 'GCash',
    account_type: 'EWALLET',
    current_balance_cents: balanceCents,
    is_default: true,
    sort_order: 1,
    created_at: TS,
    updated_at: TS,
    deleted_at: null,
  };
}

function makeBucket(
  id: string,
  type: Bucket['bucket_type'],
  balanceCents: number,
  extra?: Partial<Bucket>
): Bucket {
  return {
    id,
    user_id: 'u1',
    name: id,
    bucket_type: type,
    current_balance_cents: balanceCents,
    target_amount_cents: null,
    target_date: null,
    is_locked: type !== 'PERSONAL_SPENDING',
    icon: 'Wallet',
    color: '#0D9488',
    share_token: null,
    created_at: TS,
    updated_at: TS,
    deleted_at: null,
    ...extra,
  };
}

describe('money helpers', () => {
  it('converts pesos to integer centavos without float drift', () => {
    expect(pesosToCents('75.50')).toBe(7550);
    expect(pesosToCents('₱1,234.56')).toBe(123456);
    expect(pesosToCents(0.1 + 0.2)).toBe(30);
    expect(pesosToCents('-25.05')).toBe(-2505);
  });

  it('formats PHP and multi-currency values cleanly', () => {
    expect(formatPHP(12000)).toBe('₱120.00');
    expect(formatPHP(-3000)).toBe('-₱30.00');
    expect(formatPHP(5000, { showSign: true })).toBe('+₱50.00');
    expect(formatMoney(12550, 'USD')).toBe('$125.50');
    expect(formatMoney(5000, 'EUR', { omitDecimalsIfZero: true })).toBe('€50');
    expect(getTrackerPreset('GENERAL').categories.length).toBeGreaterThanOrEqual(5);
    expect(getTrackerPreset('MINIMAL').categories.length).toBe(5);
  });

  it('computes DST-safe calendar day differences', () => {
    expect(calendarDaysBetween('2026-12-27', '2027-01-01')).toBe(5);
    expect(calendarDaysBetween('2026-12-27', '2026-12-27')).toBe(0);
    expect(calendarDaysBetween('2026-12-27', '2026-12-25')).toBe(-2);
  });
});

describe('computeSafeToSpend (Two-Stage Formula 1 & 2)', () => {
  it('reduces intraday remaining 1-for-1 without shrinking the daily ceiling', () => {
    // Opening: ₱1,000 for 5 days => ₱200/day ceiling
    // After ₱100 lunch: liquid cash is ₱900, E_today is ₱100 => ceiling must STAY ₱200, remaining = ₱100
    const lunchTx: Transaction = {
      id: 't1',
      user_id: 'u1',
      transfer_group_id: null,
      transaction_type: 'EXPENSE',
      inflow_type: null,
      amount_cents: 10000,
      account_id: 'a1',
      destination_account_id: null,
      bucket_id: 'b_spend',
      destination_bucket_id: null,
      category_id: 'c_meals',
      debt_id: null,
      is_shared_pot: false,
      note: 'Lunch',
      receipt_local_id: null,
      receipt_remote_url: null,
      occurred_at: '2026-12-27T04:00:00.000Z',
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    };

    const res = computeSafeToSpend({
      todayDateKey: '2026-12-27',
      nextAllowanceDate: '2027-01-01', // 5 days
      rolloverMode: 'SPREAD_REMAINING',
      accounts: [makeAccount('a1', 90000)],
      buckets: [makeBucket('b_spend', 'PERSONAL_SPENDING', 90000)],
      fixedObligations: [],
      transactions: [lunchTx],
    });

    expect(res.dailyCeilingCents).toBe(20000);
    expect(res.spentTodayCents).toBe(10000);
    expect(res.remainingTodayCents).toBe(10000);
    expect(res.rolloverSurplusCents).toBe(10000);
    expect(res.status).toBe('HEALTHY');
  });

  it('strictly isolates Shared Pot funds and shared expenses from personal Safe-to-Spend', () => {
    // Student holds ₱1,300 total in GCash: ₱500 personal + ₱800 Thesis Pot
    // Spends ₱200 from Thesis Pot today => personal ceiling for 5 days must stay ₱100/day
    const thesisExpense: Transaction = {
      id: 't_shared',
      user_id: 'u1',
      transfer_group_id: null,
      transaction_type: 'EXPENSE',
      inflow_type: null,
      amount_cents: 20000,
      account_id: 'a1',
      destination_account_id: null,
      bucket_id: 'b_thesis',
      destination_bucket_id: null,
      category_id: 'c_print',
      debt_id: null,
      is_shared_pot: true,
      note: 'Thesis binding',
      receipt_local_id: null,
      receipt_remote_url: null,
      occurred_at: '2026-12-27T05:00:00.000Z',
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    };

    const res = computeSafeToSpend({
      todayDateKey: '2026-12-27',
      nextAllowanceDate: '2027-01-01',
      rolloverMode: 'SPREAD_REMAINING',
      accounts: [makeAccount('a1', 110000)],
      buckets: [
        makeBucket('b_spend', 'PERSONAL_SPENDING', 50000),
        makeBucket('b_thesis', 'SHARED_POT', 60000),
      ],
      fixedObligations: [],
      transactions: [thesisExpense],
    });

    expect(res.sharedPotsCents).toBe(60000);
    expect(res.spentTodayCents).toBe(0);
    expect(res.dailyCeilingCents).toBe(10000);
    expect(res.remainingTodayCents).toBe(10000);
    expect(res.ledgerDiscrepancyCents).toBe(0);
  });

  it('supports CARRY_TOMORROW rollover mode from Feature A (₱120 + ₱30 = ₱150)', () => {
    const res = computeSafeToSpend({
      todayDateKey: '2026-12-27',
      nextAllowanceDate: '2027-01-15',
      rolloverMode: 'CARRY_TOMORROW',
      cycleBaseDailyCents: 12000,
      yesterdayRolloverCents: 3000,
      accounts: [makeAccount('a1', 231000)],
      buckets: [makeBucket('b_spend', 'PERSONAL_SPENDING', 231000)],
      fixedObligations: [],
      transactions: [],
    });

    expect(res.dailyCeilingCents).toBe(15000);
    expect(res.remainingTodayCents).toBe(15000);
  });

  it('clamps overdue next_allowance_date to 1 day and flags DEFICIT when obligations exceed cash', () => {
    const rent: FixedObligation = {
      id: 'o1',
      user_id: 'u1',
      title: 'Dorm Rent',
      amount_cents: 150000,
      due_date: '2026-12-26',
      recurrence: 'MONTHLY',
      category_id: null,
      is_paid: false,
      paid_transaction_id: null,
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    };

    const res = computeSafeToSpend({
      todayDateKey: '2026-12-27',
      nextAllowanceDate: '2026-12-26', // Overdue!
      rolloverMode: 'SPREAD_REMAINING',
      accounts: [makeAccount('a1', 100000)],
      buckets: [makeBucket('b_spend', 'PERSONAL_SPENDING', 100000)],
      fixedObligations: [rent],
      transactions: [],
    });

    expect(res.daysRemaining).toBe(1);
    expect(res.isCycleOverdue).toBe(true);
    expect(res.spendablePoolCents).toBe(-50000);
    expect(res.dailyCeilingCents).toBe(0);
    expect(res.status).toBe('DEFICIT');
  });

  it('supports flexible no-payday mode cleanly without forcing a countdown', () => {
    const res = computeSafeToSpend({
      todayDateKey: '2026-12-27',
      nextAllowanceDate: null,
      rolloverMode: 'SPREAD_REMAINING',
      accounts: [makeAccount('a1', 250000)], // ₱2,500
      buckets: [
        makeBucket('b_spend', 'PERSONAL_SPENDING', 200000),
        makeBucket('b_save', 'SAVINGS_GOAL', 50000, { is_locked: true }), // ₱500 locked
      ],
      fixedObligations: [],
      transactions: [],
    });

    expect(res.isFlexibleBudget).toBe(true);
    expect(res.isCycleOverdue).toBe(false);
    expect(res.spendablePoolCents).toBe(200000);
    expect(res.dailyCeilingCents).toBe(200000);
    expect(res.remainingTodayCents).toBe(200000);
    expect(res.status).toBe('HEALTHY');
  });
});

describe('evaluateSplitRules (Pay Yourself First)', () => {
  const rules: SplitRule[] = [
    {
      id: 'r1',
      user_id: 'u1',
      rule_name: 'Peer Loan Repayment',
      trigger_type: 'ON_ALLOWANCE_LOGGED',
      split_type: 'FIXED_AMOUNT',
      allocation_value: 5000, // ₱50
      destination_bucket_id: 'b_debt',
      linked_debt_id: null,
      priority_order: 1,
      is_active: true,
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    },
    {
      id: 'r2',
      user_id: 'u1',
      rule_name: 'Emergency Savings',
      trigger_type: 'ON_ALLOWANCE_LOGGED',
      split_type: 'FIXED_AMOUNT',
      allocation_value: 5000, // ₱50
      destination_bucket_id: 'b_save',
      linked_debt_id: null,
      priority_order: 2,
      is_active: true,
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    },
  ];

  it('splits ₱120 daily allowance and emits guardrail warning when leftover < ₱100/day', () => {
    const res = evaluateSplitRules({
      inflowAmountCents: 12000,
      inflowType: 'ALLOWANCE',
      rules,
      allowanceCycle: 'DAILY',
      essentialDailyFloorCents: 10000,
    });

    expect(res.shouldAutoSplit).toBe(true);
    expect(res.totalAllocatedCents).toBe(10000);
    expect(res.remainingPersonalCents).toBe(2000);
    expect(res.wasShortfall).toBe(false);
    expect(res.guardrailWarning).toContain('₱20.00/day');
  });

  it('clamps shortfall in priority order without going negative', () => {
    const res = evaluateSplitRules({
      inflowAmountCents: 7000, // ₱70 < ₱100 total fixed rules
      inflowType: 'ALLOWANCE',
      rules,
      allowanceCycle: 'DAILY',
      essentialDailyFloorCents: 10000,
    });

    expect(res.wasShortfall).toBe(true);
    expect(res.allocations[0].allocatedCents).toBe(5000);
    expect(res.allocations[1].allocatedCents).toBe(2000);
    expect(res.allocations[1].wasCapped).toBe(true);
    expect(res.remainingPersonalCents).toBe(0);
  });

  it('NEVER triggers auto-split on SHARED_COLLECTION inflows', () => {
    const res = evaluateSplitRules({
      inflowAmountCents: 80000,
      inflowType: 'SHARED_COLLECTION',
      rules,
      allowanceCycle: 'WEEKLY',
      essentialDailyFloorCents: 10000,
    });

    expect(res.shouldAutoSplit).toBe(false);
    expect(res.allocations).toHaveLength(0);
    expect(res.remainingPersonalCents).toBe(80000);
  });
});

describe('computeGoalEta (Cold-Start-Safe Formula 3)', () => {
  it('uses bucket age window for new buckets instead of dividing by 30 days', () => {
    const bucket = makeBucket('b_laptop', 'SAVINGS_GOAL', 20000, {
      target_amount_cents: 100000, // ₱1,000 target, ₱800 left
      created_at: '2026-12-26T08:00:00.000Z', // 2 days old on Dec 27
    });

    const contrib: Transaction = {
      id: 't_save',
      user_id: 'u1',
      transfer_group_id: null,
      transaction_type: 'BUCKET_TRANSFER',
      inflow_type: null,
      amount_cents: 20000, // ₱200 across 2 days => ₱100/day pace
      account_id: null,
      destination_account_id: null,
      bucket_id: 'b_spend',
      destination_bucket_id: 'b_laptop',
      category_id: null,
      debt_id: null,
      is_shared_pot: false,
      note: 'Saved',
      receipt_local_id: null,
      receipt_remote_url: null,
      occurred_at: '2026-12-27T08:00:00.000Z',
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    };

    const res = computeGoalEta({
      bucket,
      transactions: [contrib],
      todayDateKey: '2026-12-27',
      windowDays: 30,
    });

    expect(res.etaSource).toBe('ROLLING_ACTUAL');
    expect(res.dailyPaceCents).toBe(10000);
    expect(res.etaDays).toBe(8);
  });

  it('handles zero contributions gracefully without dividing by zero', () => {
    const bucket = makeBucket('b_tour', 'SAVINGS_GOAL', 0, {
      target_amount_cents: 450000,
    });

    const res = computeGoalEta({
      bucket,
      transactions: [],
      todayDateKey: '2026-12-27',
    });

    expect(res.etaSource).toBe('NO_PACE');
    expect(res.etaDays).toBeNull();
  });

  it('calculates exact days saved when channeling a skipped ₱80 coffee into a goal', () => {
    const savedDays = simulateBoostEtaDaysSaved(
      {
        remainingAmountCents: 40000,
        progressPercent: 60,
        dailyPaceCents: 4000, // ₱40/day => 10 days left
        etaDays: 10,
        etaDateKey: '2027-01-06',
        etaSource: 'ROLLING_ACTUAL',
      },
      8000 // ₱80 coffee => 2 days closer!
    );
    expect(savedDays).toBe(2);
  });
});

describe('Phase 2 & 3 analytics (Burn-Rate, Net Savings Rate, Streaks, Leakage Radar)', () => {
  function makeExpense(
    id: string,
    amountCents: number,
    dateIso: string,
    categoryId = 'c_print',
    isShared = false
  ): Transaction {
    return {
      id,
      user_id: 'u1',
      transfer_group_id: null,
      transaction_type: 'EXPENSE',
      inflow_type: null,
      amount_cents: amountCents,
      account_id: 'a1',
      destination_account_id: null,
      bucket_id: isShared ? 'b_shared' : 'b_spend',
      destination_bucket_id: null,
      category_id: categoryId,
      debt_id: null,
      is_shared_pot: isShared,
      note: id,
      receipt_local_id: null,
      receipt_remote_url: null,
      occurred_at: dateIso,
      created_at: dateIso,
      updated_at: dateIso,
      deleted_at: null,
    };
  }

  it('triggers AMBER_WARNING on weekly burn-rate when Day 2 spends ₱450 of ₱1,000 week', () => {
    // Dec 22, 2026 is Tuesday (Day 2 of Mon Dec 21 - Sun Dec 27 week)
    // Daily ceiling ~ ₱142.85 (14285 cents => ~₱1,000/week)
    const txs = [
      makeExpense('e1', 15000, '2026-12-21T09:00:00.000Z'),
      makeExpense('e2', 30000, '2026-12-22T09:00:00.000Z'),
      // Shared expense must be ignored
      makeExpense('e_shared', 50000, '2026-12-22T10:00:00.000Z', 'c_print', true),
    ];

    const burn = computeWeeklyBurnRate({
      todayDateKey: '2026-12-22',
      dailyCeilingCents: 14285,
      transactions: txs,
    });

    expect(burn.actualSpentCents).toBe(45000);
    expect(burn.status).toBe('AMBER_WARNING');
    expect(burn.projectedDepletionDay).toBeLessThanOrEqual(5);
  });

  it('benchmarks Net Savings Rate against 20% while ignoring Shared Pot collections', () => {
    const saveBucket = makeBucket('b_save', 'SAVINGS_GOAL', 25000);
    const txs: Transaction[] = [
      {
        id: 'inc1',
        user_id: 'u1',
        transfer_group_id: null,
        transaction_type: 'INCOME',
        inflow_type: 'ALLOWANCE',
        amount_cents: 80000,
        account_id: 'a1',
        destination_account_id: null,
        bucket_id: 'b_spend',
        destination_bucket_id: null,
        category_id: null,
        debt_id: null,
        is_shared_pot: false,
        note: 'Allowance',
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: '2026-12-25T08:00:00.000Z',
        created_at: TS,
        updated_at: TS,
        deleted_at: null,
      },
      {
        id: 'inc2',
        user_id: 'u1',
        transfer_group_id: null,
        transaction_type: 'INCOME',
        inflow_type: 'ALLOWANCE',
        amount_cents: 20000,
        account_id: 'a1',
        destination_account_id: null,
        bucket_id: 'b_save',
        destination_bucket_id: null,
        category_id: null,
        debt_id: null,
        is_shared_pot: false,
        note: 'Auto-split savings',
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: '2026-12-25T08:00:00.000Z',
        created_at: TS,
        updated_at: TS,
        deleted_at: null,
      },
      {
        id: 'shared_inc',
        user_id: 'u1',
        transfer_group_id: null,
        transaction_type: 'INCOME',
        inflow_type: 'SHARED_COLLECTION',
        amount_cents: 80000,
        account_id: 'a1',
        destination_account_id: null,
        bucket_id: 'b_shared',
        destination_bucket_id: null,
        category_id: null,
        debt_id: null,
        is_shared_pot: true,
        note: 'Thesis collection',
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: '2026-12-25T09:00:00.000Z',
        created_at: TS,
        updated_at: TS,
        deleted_at: null,
      },
    ];

    const rate = computeNetSavingsRate({
      todayDateKey: '2026-12-27',
      lookbackDays: 30,
      transactions: txs,
      buckets: [saveBucket],
    });

    expect(rate.grossPersonalInflowsCents).toBe(100000);
    expect(rate.savedCents).toBe(20000);
    expect(rate.ratePercent).toBe(20);
    expect(rate.meetsTarget).toBe(true);
  });

  it('tracks under-budget and no-spend streaks accurately', () => {
    const txs = [
      makeExpense('d1', 15000, '2026-12-24T12:00:00.000Z'), // Over ₱120 cap
      makeExpense('d2', 9000, '2026-12-25T12:00:00.000Z'), // Under cap
      // Dec 26 & Dec 27: ₱0 spent
    ];

    const streaks = computeDualStreaks({
      todayDateKey: '2026-12-27',
      dailyCeilingCents: 12000,
      transactions: txs,
      profileCreatedAt: '2026-12-24T01:00:00.000Z',
    });

    expect(streaks.underBudgetStreak).toBe(3); // Dec 25, 26, 27
    expect(streaks.noSpendStreak).toBe(2); // Dec 26, 27
  });

  it('detects campus Leakage Radar spike when printing jumps >= 30% above baseline', () => {
    const printCat: Category = {
      id: 'c_print',
      user_id: 'u1',
      domain: 'ACADEMIC_COSTS',
      name: 'Printing & Photocopies',
      financial_nature: 'ACADEMIC',
      icon: 'Printer',
      color: '#6366F1',
      is_system: true,
      sort_order: 1,
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    };

    // Baseline 3 weeks (Dec 1..20): ₱180 total => ₱60/week average
    // Recent 7 days (Dec 21..27): ₱140 across 4 visits (+133% spike!)
    const txs = [
      makeExpense('b1', 6000, '2026-12-03T12:00:00.000Z', 'c_print'),
      makeExpense('b2', 6000, '2026-12-10T12:00:00.000Z', 'c_print'),
      makeExpense('b3', 6000, '2026-12-17T12:00:00.000Z', 'c_print'),
      makeExpense('r1', 3500, '2026-12-22T12:00:00.000Z', 'c_print'),
      makeExpense('r2', 3500, '2026-12-23T12:00:00.000Z', 'c_print'),
      makeExpense('r3', 3500, '2026-12-25T12:00:00.000Z', 'c_print'),
      makeExpense('r4', 3500, '2026-12-27T12:00:00.000Z', 'c_print'),
    ];

    const alerts = computeLeakageRadar({
      todayDateKey: '2026-12-27',
      transactions: txs,
      categories: [printCat],
      buckets: [makeBucket('b_save', 'SAVINGS_GOAL', 50000, { target_amount_cents: 300000 })],
    });

    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0].severity).toBe('SPIKE');
    expect(alerts[0].recentTotalCents).toBe(14000);
    expect(alerts[0].recentVisitCount).toBe(4);
  });

  it('merges expenses with deleted or missing category IDs into one Uncategorized row', () => {
    const foodCat: Category = {
      id: 'c_food',
      user_id: 'u1',
      domain: 'CAMPUS_ESSENTIALS',
      name: 'Food',
      financial_nature: 'ESSENTIAL',
      icon: 'Utensils',
      color: '#10B981',
      is_system: true,
      sort_order: 0,
      created_at: TS,
      updated_at: TS,
      deleted_at: null,
    };

    const breakdown = computeSpendingBreakdown({
      todayDateKey: '2026-12-27',
      lookbackDays: 30,
      categories: [foodCat],
      transactions: [
        makeExpense('t1', 5000, '2026-12-26T12:00:00.000Z', 'c_food'),
        makeExpense('t2', 3000, '2026-12-26T12:00:00.000Z', 'deleted-cat-1'),
        makeExpense('t3', 2000, '2026-12-27T12:00:00.000Z', 'deleted-cat-2'),
      ],
    });

    expect(breakdown.totalExpenseCents).toBe(10000);
    expect(breakdown.byCategory).toHaveLength(2);
    const uncat = breakdown.byCategory.find((c) => c.categoryId === 'uncategorized');
    expect(uncat?.name).toBe('Uncategorized');
    expect(uncat?.totalCents).toBe(5000);
    expect(uncat?.count).toBe(2);
  });
});
