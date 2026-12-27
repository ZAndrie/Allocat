import { addDaysToDateKey, nextCycleDateKey, toLocalDateKey } from '../core';
import { db } from './database';
import {
  addSharedPotContributor,
  completeOnboarding,
  createBucket,
  createDebt,
  createFixedObligation,
  createSplitRule,
  logExpense,
  logIncomeWithSplit,
  recordContributorPayment,
  recordDebtRepayment,
  transferBetweenBuckets,
} from './repository';

/**
 * Seeds a rich, realistic 2-week Filipino college student profile so every
 * Phase 1, 2, and 3 feature (Safe-to-Spend, Goals + ETA, Debts, Streaks,
 * Weekly Burn-Rate, 20% Net Savings Rate, Leakage Radar, and Isolated Shared Pot)
 * is immediately testable live on Vercel.
 */
export async function seedFullDemoData(targetUserId?: string): Promise<void> {
  const todayKey = toLocalDateKey();

  const profile = await completeOnboarding({
    userId: targetUserId,
    displayName: 'Alex Reyes',
    allowanceCycle: 'WEEKLY',
    nextAllowanceDate: nextCycleDateKey(todayKey, 'WEEKLY'),
    rolloverMode: 'SPREAD_REMAINING',
    simpleWalletMode: false,
    startingCashCents: 65000, // ₱650 Cash
    startingGcashCents: 145000, // ₱1,450 GCash
    startingMayaCents: 40000, // ₱400 Maya
    initialEmergencyFundCents: 60000, // ₱600 Emergency Fund
    enableStarterSplitRule: true,
    starterSplitAmountCents: 20000, // ₱200/wk Emergency Fund
  });

  const [accounts, buckets, categories] = await Promise.all([
    db.accounts.where('user_id').equals(profile.id).toArray(),
    db.buckets.where('user_id').equals(profile.id).toArray(),
    db.categories.where('user_id').equals(profile.id).toArray(),
  ]);

  const cash = accounts.find((a) => a.name === 'Cash on Hand') ?? accounts[0];
  const gcash = accounts.find((a) => a.name === 'GCash') ?? accounts[0];
  const spendBucket = buckets.find((b) => b.bucket_type === 'PERSONAL_SPENDING')!;
  const emergencyBucket = buckets.find((b) => b.bucket_type === 'SAVINGS_GOAL')!;

  const catByName = (part: string) =>
    categories.find((c) => c.name.toLowerCase().includes(part.toLowerCase()))?.id ??
    categories[0].id;

  const mealsCat = catByName('meals');
  const fareCat = catByName('fare');
  const printCat = catByName('printing');
  const coffeeCat = catByName('coffee');
  const dataCat = catByName('mobile data');

  // Create Laptop Upgrade goal bucket & fund it over recent days so live ETA activates
  const laptopBucket = await createBucket({
    name: 'Laptop Upgrade',
    bucketType: 'SAVINGS_GOAL',
    targetAmountCents: 2500000, // ₱25,000
    targetDate: addDaysToDateKey(todayKey, 180),
    icon: 'Laptop',
    color: '#4F46E5',
  });

  // Backdate Laptop bucket creation 10 days ago for realistic rolling ETA
  await db.buckets.update(laptopBucket.id, {
    created_at: new Date(`${addDaysToDateKey(todayKey, -10)}T08:00:00`).toISOString(),
  });

  // Seed historical allowance inflow 10 days ago + 3 days ago (for 20% savings rate!)
  await logIncomeWithSplit({
    amountCents: 120000,
    inflowType: 'ALLOWANCE',
    accountId: gcash.id,
    applySplitRules: true,
    updateNextAllowanceDate: false,
    note: 'Weekly allowance (2 weeks ago)',
    occurredAt: new Date(`${addDaysToDateKey(todayKey, -10)}T09:00:00`).toISOString(),
  });

  await logIncomeWithSplit({
    amountCents: 120000,
    inflowType: 'ALLOWANCE',
    accountId: gcash.id,
    applySplitRules: true,
    updateNextAllowanceDate: false,
    note: 'Weekly allowance drop',
    occurredAt: new Date(`${addDaysToDateKey(todayKey, -3)}T09:00:00`).toISOString(),
  });

  // Transfer some savings toward Laptop Upgrade & do a historical Pocket Sweep
  await transferBetweenBuckets({
    fromBucketId: spendBucket.id,
    toBucketId: laptopBucket.id,
    amountCents: 50000, // ₱500 saved over 10 days => ₱50/day pace
    note: 'Saved for Laptop Upgrade',
  });
  await transferBetweenBuckets({
    fromBucketId: spendBucket.id,
    toBucketId: emergencyBucket.id,
    amountCents: 4500, // ₱45 pocket sweep
    isSweep: true,
    note: '9 PM Pocket Sweep',
  });

  // Historical baseline printing (15-20 days ago) so recent 7-day printing spike triggers Leakage Radar!
  const isoDay = (offset: number, hour = 11) =>
    new Date(`${addDaysToDateKey(todayKey, offset)}T${String(hour).padStart(2, '0')}:30:00`).toISOString();

  await logExpense({ amountCents: 3000, categoryId: printCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Lab handout print', occurredAt: isoDay(-18) });
  await logExpense({ amountCents: 2500, categoryId: printCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Quiz photocopy', occurredAt: isoDay(-12) });

  // Recent 7-day expenses (printing spike + coffee + regular fares & meals)
  await logExpense({ amountCents: 3000, categoryId: fareCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Jeepney roundtrip', occurredAt: isoDay(-5, 8) });
  await logExpense({ amountCents: 7500, categoryId: mealsCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Campus lunch', occurredAt: isoDay(-5, 12) });
  await logExpense({ amountCents: 4000, categoryId: printCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Thesis chapter 1 draft', occurredAt: isoDay(-4, 14) });
  await logExpense({ amountCents: 9500, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Iced coffee study sesh', occurredAt: isoDay(-3, 15) });
  await logExpense({ amountCents: 3500, categoryId: printCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Survey questionnaires', occurredAt: isoDay(-2, 10) });
  await logExpense({ amountCents: 9000, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Milk tea after exam', occurredAt: isoDay(-2, 16) });
  await logExpense({ amountCents: 2500, categoryId: dataCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Mobile data pass', occurredAt: isoDay(-1, 9) });
  await logExpense({ amountCents: 4500, categoryId: printCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Color charts & binding draft', occurredAt: isoDay(-1, 13) });
  // Today's light spending so user sees gauge partially used with surplus left
  await logExpense({ amountCents: 3000, categoryId: fareCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Morning jeepney fare', occurredAt: isoDay(0, 8) });

  // Fixed Obligation
  await createFixedObligation({
    title: 'Class Org Fee',
    amountCents: 15000,
    dueDate: addDaysToDateKey(todayKey, 4),
    recurrence: 'ONCE',
    categoryId: catByName('org fees'),
  });

  // Bi-Directional Debts (1 I Owe + 1 Owed to Me)
  const peerLoan = await createDebt({
    direction: 'OWED_BY_ME',
    counterpartyName: 'Marco (Thesis Partner)',
    principalCents: 40000,
    targetDueDate: addDaysToDateKey(todayKey, 10),
    note: 'Shared Arduino sensor kit advance',
    createLinkedPayoffBucket: true,
  });

  if (peerLoan.linked_bucket_id) {
    await createSplitRule({
      ruleName: 'Peer Loan Auto-Repay',
      splitType: 'FIXED_AMOUNT',
      allocationValue: 10000, // ₱100/allowance
      destinationBucketId: peerLoan.linked_bucket_id,
      linkedDebtId: peerLoan.id,
    });
  }

  await recordDebtRepayment({
    debtId: peerLoan.id,
    amountCents: 15000,
    accountId: gcash.id,
    bucketId: spendBucket.id,
    fallbackCategoryId: catByName('lab'),
    note: 'First micro-repayment to Marco',
  });

  await createDebt({
    direction: 'OWED_TO_ME',
    counterpartyName: 'Jamie',
    principalCents: 12000,
    targetDueDate: addDaysToDateKey(todayKey, 5),
    note: 'Covered lunch during org meeting',
  });

  // Isolated Shared Group Pot with 4 Classmates (3 paid, 1 unpaid) + 1 Group Expense
  const thesisPot = await createBucket({
    name: 'Thesis Binding Pot',
    bucketType: 'SHARED_POT',
    targetAmountCents: 80000,
    targetDate: addDaysToDateKey(todayKey, 12),
    icon: 'Users',
    color: '#7C3AED',
  });

  const c1 = await addSharedPotContributor({ bucketId: thesisPot.id, memberName: 'Alex (You)', expectedCents: 20000 });
  const c2 = await addSharedPotContributor({ bucketId: thesisPot.id, memberName: 'Bea Santos', expectedCents: 20000 });
  const c3 = await addSharedPotContributor({ bucketId: thesisPot.id, memberName: 'Carlo Reyes', expectedCents: 20000 });
  await addSharedPotContributor({ bucketId: thesisPot.id, memberName: 'Dana Cruz', expectedCents: 20000 });

  await recordContributorPayment({ contributorId: c1.id, amountCents: 20000, accountId: gcash.id });
  await recordContributorPayment({ contributorId: c2.id, amountCents: 20000, accountId: gcash.id });
  await recordContributorPayment({ contributorId: c3.id, amountCents: 20000, accountId: gcash.id });

  await logExpense({
    amountCents: 18000,
    categoryId: printCat,
    accountId: gcash.id,
    bucketId: thesisPot.id,
    note: 'Initial hardbound proof copy (Group Pot)',
    occurredAt: isoDay(-1, 16),
  });
}
