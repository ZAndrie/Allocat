import { z } from 'zod';

export const allowanceCycleSchema = z.enum([
  'DAILY',
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'IRREGULAR',
]);

export const rolloverModeSchema = z.enum(['SPREAD_REMAINING', 'CARRY_TOMORROW']);

export const accountTypeSchema = z.enum(['CASH', 'EWALLET', 'BANK']);

export const bucketTypeSchema = z.enum([
  'PERSONAL_SPENDING',
  'SAVINGS_GOAL',
  'DEBT_PAYOFF',
  'SHARED_POT',
]);

export const inflowTypeSchema = z.enum([
  'ALLOWANCE',
  'EXTRA_INCOME',
  'DEBT_RECEIVED',
  'SHARED_COLLECTION',
]);

export const splitTypeSchema = z.enum(['FIXED_AMOUNT', 'PERCENTAGE']);

export const backupPayloadSchema = z.object({
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string(),
  userProfile: z.array(z.record(z.string(), z.unknown())),
  accounts: z.array(z.record(z.string(), z.unknown())),
  buckets: z.array(z.record(z.string(), z.unknown())),
  categories: z.array(z.record(z.string(), z.unknown())),
  transactions: z.array(z.record(z.string(), z.unknown())),
  splitRules: z.array(z.record(z.string(), z.unknown())),
  quickLogPresets: z.array(z.record(z.string(), z.unknown())),
  fixedObligations: z.array(z.record(z.string(), z.unknown())),
  debts: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  streaks: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  dailySnapshots: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  sharedPotContributors: z.array(z.record(z.string(), z.unknown())).optional().default([]),
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;
