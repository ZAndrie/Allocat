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
 * Seeds a rich, realistic 2-week everyday personal finance dataset so every
 * Allocat feature (Safe-to-Spend, Quick-Log, Goals + ETA, Debts, Streaks,
 * Weekly Burn-Rate, Net Savings Rate, Spending Radar, and Isolated Shared Group Pot)
 * is immediately testable live.
 */
export async function seedFullDemoData(targetUserId?: string): Promise<void> {
  const todayKey = toLocalDateKey();

  const profile = await completeOnboarding({
    userId: targetUserId,
    displayName: 'Alex Reyes',
    currencyCode: 'PHP',
    trackerPreset: 'GENERAL',
    savingsTargetPercent: 20,
    allowanceCycle: 'WEEKLY',
    nextAllowanceDate: nextCycleDateKey(todayKey, 'WEEKLY'),
    rolloverMode: 'SPREAD_REMAINING',
    simpleWalletMode: false,
    startingCashCents: 120000, // ₱1,200 Cash
    startingGcashCents: 380000, // ₱3,800 GCash
    startingMayaCents: 150000, // ₱1,500 Maya
    initialEmergencyFundCents: 150000, // ₱1,500 Emergency Fund
    enableStarterSplitRule: true,
    starterSplitAmountCents: 50000, // ₱500/cycle auto-save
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

  const foodCat = catByName('food');
  const transitCat = catByName('transit');
  const workCat = catByName('work');
  const coffeeCat = catByName('coffee');
  const internetCat = catByName('internet');
  const billsCat = catByName('bills');

  // Create Travel / Tech Upgrade goal bucket & fund it over recent days so live ETA activates
  const travelBucket = await createBucket({
    name: 'Travel & Getaway Fund',
    bucketType: 'SAVINGS_GOAL',
    targetAmountCents: 1200000, // ₱12,000
    targetDate: addDaysToDateKey(todayKey, 120),
    icon: 'Compass',
    color: '#4F46E5',
  });

  await db.buckets.update(travelBucket.id, {
    created_at: new Date(`${addDaysToDateKey(todayKey, -10)}T08:00:00`).toISOString(),
  });

  // Historical income inflows (10 days ago + 3 days ago)
  await logIncomeWithSplit({
    amountCents: 350000,
    inflowType: 'ALLOWANCE',
    accountId: gcash.id,
    applySplitRules: true,
    updateNextAllowanceDate: false,
    note: 'Weekly budget / payout (2 weeks ago)',
    occurredAt: new Date(`${addDaysToDateKey(todayKey, -10)}T09:00:00`).toISOString(),
  });

  await logIncomeWithSplit({
    amountCents: 350000,
    inflowType: 'ALLOWANCE',
    accountId: gcash.id,
    applySplitRules: true,
    updateNextAllowanceDate: false,
    note: 'Weekly income drop',
    occurredAt: new Date(`${addDaysToDateKey(todayKey, -3)}T09:00:00`).toISOString(),
  });

  await transferBetweenBuckets({
    fromBucketId: spendBucket.id,
    toBucketId: travelBucket.id,
    amountCents: 100000, // ₱1,000 saved over 10 days => ₱100/day pace
    note: 'Saved for Travel & Getaway Fund',
  });
  await transferBetweenBuckets({
    fromBucketId: spendBucket.id,
    toBucketId: emergencyBucket.id,
    amountCents: 8500,
    isSweep: true,
    note: 'End-of-Day Pocket Sweep',
  });

  const isoDay = (offset: number, hour = 11) =>
    new Date(`${addDaysToDateKey(todayKey, offset)}T${String(hour).padStart(2, '0')}:30:00`).toISOString();

  // Baseline coffee/social history (2–3 weeks ago) so recent 7-day spike triggers Spending Radar
  await logExpense({ amountCents: 9000, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Afternoon coffee', occurredAt: isoDay(-19) });
  await logExpense({ amountCents: 11000, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Weekend cafe snack', occurredAt: isoDay(-12) });

  // Recent 7-day everyday expenses
  await logExpense({ amountCents: 6000, categoryId: transitCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Daily commute roundtrip', occurredAt: isoDay(-5, 8) });
  await logExpense({ amountCents: 16500, categoryId: foodCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Lunch & merienda', occurredAt: isoDay(-5, 12) });
  await logExpense({ amountCents: 14500, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Specialty iced coffee', occurredAt: isoDay(-4, 15) });
  await logExpense({ amountCents: 28000, categoryId: foodCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Midweek groceries', occurredAt: isoDay(-3, 18) });
  await logExpense({ amountCents: 16000, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Coffee & pastry catch-up', occurredAt: isoDay(-2, 16) });
  await logExpense({ amountCents: 9900, categoryId: internetCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Mobile data promo', occurredAt: isoDay(-1, 9) });
  await logExpense({ amountCents: 15500, categoryId: coffeeCat, accountId: gcash.id, bucketId: spendBucket.id, note: 'Cafe hangout with friends', occurredAt: isoDay(-1, 17) });
  await logExpense({ amountCents: 6000, categoryId: transitCat, accountId: cash.id, bucketId: spendBucket.id, note: 'Morning transit', occurredAt: isoDay(0, 8) });

  // Upcoming Fixed Obligation
  await createFixedObligation({
    title: 'Fiber Internet Bill',
    amountCents: 80000,
    dueDate: addDaysToDateKey(todayKey, 4),
    recurrence: 'MONTHLY',
    categoryId: internetCat,
  });

  // Bi-Directional Debts (1 I Owe + 1 Owed to Me)
  const peerLoan = await createDebt({
    direction: 'OWED_BY_ME',
    counterpartyName: 'Marco (Shared Gear)',
    principalCents: 120000,
    targetDueDate: addDaysToDateKey(todayKey, 10),
    note: 'Split equipment advance',
    createLinkedPayoffBucket: true,
  });

  if (peerLoan.linked_bucket_id) {
    await createSplitRule({
      ruleName: 'Debt Auto-Repayment',
      splitType: 'FIXED_AMOUNT',
      allocationValue: 25000,
      destinationBucketId: peerLoan.linked_bucket_id,
      linkedDebtId: peerLoan.id,
    });
  }

  await recordDebtRepayment({
    debtId: peerLoan.id,
    amountCents: 40000,
    accountId: gcash.id,
    bucketId: spendBucket.id,
    fallbackCategoryId: workCat,
    note: 'First repayment to Marco',
  });

  await createDebt({
    direction: 'OWED_TO_ME',
    counterpartyName: 'Jamie',
    principalCents: 35000,
    targetDueDate: addDaysToDateKey(todayKey, 5),
    note: 'Covered group dinner share',
  });

  // Isolated Shared Group Pot (Weekend Trip / Group Event — universal!)
  const groupPot = await createBucket({
    name: 'Weekend Outing Group Pot',
    bucketType: 'SHARED_POT',
    targetAmountCents: 200000,
    targetDate: addDaysToDateKey(todayKey, 12),
    icon: 'Users',
    color: '#7C3AED',
  });

  const c1 = await addSharedPotContributor({ bucketId: groupPot.id, memberName: 'Alex (You)', expectedCents: 50000 });
  const c2 = await addSharedPotContributor({ bucketId: groupPot.id, memberName: 'Bea Santos', expectedCents: 50000 });
  const c3 = await addSharedPotContributor({ bucketId: groupPot.id, memberName: 'Carlo Reyes', expectedCents: 50000 });
  await addSharedPotContributor({ bucketId: groupPot.id, memberName: 'Dana Cruz', expectedCents: 50000 });

  await recordContributorPayment({ contributorId: c1.id, amountCents: 50000, accountId: gcash.id });
  await recordContributorPayment({ contributorId: c2.id, amountCents: 50000, accountId: gcash.id });
  await recordContributorPayment({ contributorId: c3.id, amountCents: 50000, accountId: gcash.id });

  await logExpense({
    amountCents: 45000,
    categoryId: billsCat,
    accountId: gcash.id,
    bucketId: groupPot.id,
    note: 'Resort reservation deposit (Group Pot)',
    occurredAt: isoDay(-1, 16),
  });
}
