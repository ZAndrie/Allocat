import {
  DEFAULT_TRACKER_MODULES,
  backupPayloadSchema,
  calendarDaysBetween,
  computeSafeToSpend,
  evaluateSplitRules,
  getTrackerPreset,
  INCOME_CATEGORIES,
  nextCycleDateKey,
  toLocalDateKey,
  type Account,
  type AccountType,
  type AllowanceCycle,
  type Bucket,
  type BucketType,
  type Category,
  type CategoryDomain,
  type ColorThemeId,
  type ContributorStatus,
  type CurrencyCode,
  type Debt,
  type DebtDirection,
  type FinancialNature,
  type FixedObligation,
  type InflowType,
  type ManageableEntityType,
  type ObligationRecurrence,
  type QuickLogPreset,
  type RolloverMode,
  type SharedPotContributor,
  type SplitRule,
  type SplitType,
  type SyncOutboxItem,
  type TrackerModulesConfig,
  type TrackerPresetId,
  type Transaction,
  type UserProfile,
} from '../core';
import { apiSyncHardDelete, apiSyncReset, isApiConfigured } from '../api';
import { db } from './database';
import { scheduleBackgroundSync } from './sync';

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

async function queueSync(
  entityType: string,
  entityId: string,
  operation: 'UPSERT' | 'DELETE',
  payload: unknown
): Promise<void> {
  await db.syncOutbox.add({
    entity_type: entityType,
    entity_id: entityId,
    operation,
    payload_json: JSON.stringify(payload),
    created_at: nowIso(),
    synced_at: null,
  });
  scheduleBackgroundSync();
}

async function getActiveUserId(): Promise<string | null> {
  const session = await db.authSession.get('current');
  return session?.user_id ?? null;
}

async function getProfileByUid(uid: string | null): Promise<UserProfile | undefined> {
  if (uid) return db.userProfile.get(uid);
  return (await db.userProfile.toArray())[0];
}

export async function clearUserFinancialData(userId: string): Promise<void> {
  const userBuckets = await db.buckets.where('user_id').equals(userId).toArray();
  const bucketIds = userBuckets.map((b) => b.id);

  await db.transaction(
    'rw',
    [
      db.userProfile,
      db.accounts,
      db.buckets,
      db.categories,
      db.transactions,
      db.splitRules,
      db.quickLogPresets,
      db.fixedObligations,
      db.debts,
      db.streaks,
      db.dailySnapshots,
      db.sharedPotContributors,
    ],
    async () => {
      await db.userProfile.delete(userId);
      await db.accounts.where('user_id').equals(userId).delete();
      await db.buckets.where('user_id').equals(userId).delete();
      await db.categories.where('user_id').equals(userId).delete();
      await db.transactions.where('user_id').equals(userId).delete();
      await db.splitRules.where('user_id').equals(userId).delete();
      await db.quickLogPresets.where('user_id').equals(userId).delete();
      await db.fixedObligations.where('user_id').equals(userId).delete();
      await db.debts.where('user_id').equals(userId).delete();
      await db.streaks.where('user_id').equals(userId).delete();
      await db.dailySnapshots.where('user_id').equals(userId).delete();
      if (bucketIds.length > 0) {
        await db.sharedPotContributors.where('bucket_id').anyOf(bucketIds).delete();
      }
    }
  );
}

export interface OnboardingParams {
  userId?: string;
  displayName: string;
  currencyCode?: CurrencyCode;
  trackerPreset?: TrackerPresetId;
  colorTheme?: ColorThemeId;
  savingsTargetPercent?: number;
  enabledModules?: TrackerModulesConfig;
  allowanceCycle: AllowanceCycle;
  nextAllowanceDate: string | null; // YYYY-MM-DD or null for flexible mode
  rolloverMode: RolloverMode;
  simpleWalletMode: boolean;
  startingCashCents: number;
  startingGcashCents: number;
  startingMayaCents: number;
  initialEmergencyFundCents: number;
  enableStarterSplitRule: boolean;
  starterSplitAmountCents: number;
}

export async function completeOnboarding(params: OnboardingParams): Promise<UserProfile> {
  const ts = nowIso();
  const userId = params.userId ?? (await getActiveUserId()) ?? newId();
  const todayKey = toLocalDateKey();

  const totalStartingCents =
    params.startingCashCents +
    (params.simpleWalletMode ? 0 : params.startingGcashCents + params.startingMayaCents);

  const lockedEmergencyCents = Math.min(
    Math.max(0, params.initialEmergencyFundCents),
    Math.max(0, totalStartingCents)
  );
  const personalSpendCents = Math.max(0, totalStartingCents - lockedEmergencyCents);

  const normalizedNextDate =
    params.nextAllowanceDate && params.nextAllowanceDate.trim().length > 0
      ? params.nextAllowanceDate.trim()
      : null;
  const days = normalizedNextDate
    ? Math.max(1, calendarDaysBetween(todayKey, normalizedNextDate))
    : 1;
  const cycleBaseDailyCents = normalizedNextDate
    ? Math.floor(personalSpendCents / days)
    : null;

  const spendingBucketId = newId();
  const emergencyBucketId = newId();

  const accounts: Account[] = params.simpleWalletMode
    ? [
        {
          id: newId(),
          user_id: userId,
          name: 'Main Pocket',
          account_type: 'CASH',
          current_balance_cents: Math.max(0, params.startingCashCents),
          is_default: true,
          sort_order: 1,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        },
      ]
    : [
        {
          id: newId(),
          user_id: userId,
          name: 'Cash on Hand',
          account_type: 'CASH',
          current_balance_cents: Math.max(0, params.startingCashCents),
          is_default: true,
          sort_order: 1,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        },
        {
          id: newId(),
          user_id: userId,
          name: 'E-Wallet',
          account_type: 'EWALLET',
          current_balance_cents: Math.max(0, params.startingGcashCents),
          is_default: false,
          sort_order: 2,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        },
        {
          id: newId(),
          user_id: userId,
          name: 'Bank',
          account_type: 'BANK',
          current_balance_cents: Math.max(0, params.startingMayaCents),
          is_default: false,
          sort_order: 3,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        },
      ];

  const buckets: Bucket[] = [
    {
      id: spendingBucketId,
      user_id: userId,
      name: 'Daily Spend',
      bucket_type: 'PERSONAL_SPENDING',
      current_balance_cents: personalSpendCents,
      target_amount_cents: null,
      target_date: null,
      is_locked: false,
      icon: 'Wallet',
      color: '#0D9488',
      share_token: null,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
    {
      id: emergencyBucketId,
      user_id: userId,
      name: 'Emergency Fund',
      bucket_type: 'SAVINGS_GOAL',
      current_balance_cents: lockedEmergencyCents,
      target_amount_cents: null,
      target_date: null,
      is_locked: true,
      icon: 'ShieldCheck',
      color: '#4F46E5',
      share_token: null,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    },
  ];

  const presetDef = getTrackerPreset(params.trackerPreset ?? 'GENERAL');
  const categories: Category[] = [...presetDef.categories, ...INCOME_CATEGORIES].map((tpl) => ({
    id: newId(),
    user_id: userId,
    domain: tpl.domain,
    name: tpl.name,
    financial_nature: tpl.financial_nature,
    icon: tpl.icon,
    color: tpl.color,
    is_system: true,
    sort_order: tpl.sort_order,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  }));

  // Do not pre-seed mock quick-log amounts; users create their own shortcuts as needed.
  const presets: QuickLogPreset[] = [];

  const splitRules: SplitRule[] =
    params.enableStarterSplitRule && params.starterSplitAmountCents > 0
      ? [
          {
            id: newId(),
            user_id: userId,
            rule_name: 'Pay Yourself First (Emergency)',
            trigger_type: 'ON_ALLOWANCE_LOGGED',
            split_type: 'FIXED_AMOUNT',
            allocation_value: params.starterSplitAmountCents,
            destination_bucket_id: emergencyBucketId,
            linked_debt_id: null,
            priority_order: 1,
            is_active: true,
            created_at: ts,
            updated_at: ts,
            deleted_at: null,
          },
        ]
      : [];

  const profile: UserProfile = {
    id: userId,
    display_name: params.displayName.trim() || 'User',
    currency_code: params.currencyCode ?? 'PHP',
    tracker_preset: params.trackerPreset ?? 'GENERAL',
    color_theme: params.colorTheme ?? 'charcoal-emerald',
    savings_target_percent: params.savingsTargetPercent ?? 20,
    enabled_modules: params.enabledModules ?? DEFAULT_TRACKER_MODULES,
    allowance_cycle: params.allowanceCycle,
    next_allowance_date: normalizedNextDate,
    rollover_mode: params.rolloverMode,
    essential_daily_floor_cents: presetDef.defaultEssentialFloorCents,
    sweep_prompt_hour: 21,
    default_sweep_bucket_id: emergencyBucketId,
    simple_wallet_mode: params.simpleWalletMode,
    cycle_base_daily_cents: cycleBaseDailyCents,
    yesterday_rollover_cents: 0,
    last_rollover_date: todayKey,
    onboarding_completed: true,
    created_at: ts,
    updated_at: ts,
  };

  await clearUserFinancialData(userId);

  await db.transaction(
    'rw',
    [
      db.userProfile,
      db.accounts,
      db.buckets,
      db.categories,
      db.quickLogPresets,
      db.splitRules,
      db.syncOutbox,
    ],
    async () => {
      await db.userProfile.put(profile);
      await db.accounts.bulkPut(accounts);
      await db.buckets.bulkPut(buckets);
      await db.categories.bulkPut(categories);
      await db.quickLogPresets.bulkPut(presets);
      if (splitRules.length > 0) {
        await db.splitRules.bulkPut(splitRules);
      }

      await queueSync('user_profile', profile.id, 'UPSERT', profile);
      for (const acc of accounts) {
        await queueSync('accounts', acc.id, 'UPSERT', acc);
      }
      for (const bucket of buckets) {
        await queueSync('buckets', bucket.id, 'UPSERT', bucket);
      }
      for (const cat of categories) {
        await queueSync('categories', cat.id, 'UPSERT', cat);
      }
      for (const preset of presets) {
        await queueSync('quick_log_presets', preset.id, 'UPSERT', preset);
      }
      for (const rule of splitRules) {
        await queueSync('split_rules', rule.id, 'UPSERT', rule);
      }
    }
  );

  return profile;
}

export async function logExpense(input: {
  amountCents: number;
  categoryId: string;
  accountId: string;
  bucketId: string;
  note?: string;
  occurredAt?: string;
  receiptLocalId?: string | null;
  receiptRemoteUrl?: string | null;
}): Promise<Transaction> {
  if (input.amountCents <= 0) {
    throw new Error('Expense amount must be greater than zero.');
  }

  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.buckets, db.transactions, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      const account = await db.accounts.get(input.accountId);
      const bucket = await db.buckets.get(input.bucketId);
      if (!profile || !account || !bucket) {
        throw new Error('Account or bucket not found.');
      }

      const ts = nowIso();
      const tx: Transaction = {
        id: newId(),
        user_id: profile.id,
        transfer_group_id: null,
        transaction_type: 'EXPENSE',
        inflow_type: null,
        amount_cents: input.amountCents,
        account_id: account.id,
        destination_account_id: null,
        bucket_id: bucket.id,
        destination_bucket_id: null,
        category_id: input.categoryId,
        debt_id: null,
        is_shared_pot: bucket.bucket_type === 'SHARED_POT',
        note: input.note?.trim() || null,
        receipt_local_id: input.receiptLocalId ?? null,
        receipt_remote_url: input.receiptRemoteUrl ?? null,
        occurred_at: input.occurredAt ?? ts,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      const updatedAccount: Account = {
        ...account,
        current_balance_cents: account.current_balance_cents - input.amountCents,
        updated_at: ts,
      };
      const updatedBucket: Bucket = {
        ...bucket,
        current_balance_cents: bucket.current_balance_cents - input.amountCents,
        updated_at: ts,
      };

      await db.transactions.put(tx);
      await db.accounts.put(updatedAccount);
      await db.buckets.put(updatedBucket);

      await queueSync('transactions', tx.id, 'UPSERT', tx);
      await queueSync('accounts', updatedAccount.id, 'UPSERT', updatedAccount);
      await queueSync('buckets', updatedBucket.id, 'UPSERT', updatedBucket);

      return tx;
    }
  );
}

export async function logMultiEntryExpenses(items: Array<{
  amountCents: number;
  categoryId: string;
  accountId: string;
  bucketId: string;
  note?: string;
  occurredAt?: string;
}>): Promise<Transaction[]> {
  const validItems = items.filter((i) => i.amountCents > 0);
  if (validItems.length === 0) {
    throw new Error('Add at least one item with an amount greater than ₱0.');
  }

  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.buckets, db.transactions, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      if (!profile) throw new Error('Profile not found.');

      const groupId = validItems.length > 1 ? newId() : null;
      const ts = nowIso();
      const created: Transaction[] = [];

      for (const item of validItems) {
        const account = await db.accounts.get(item.accountId);
        const bucket = await db.buckets.get(item.bucketId);
        if (!account || !bucket) continue;

        const tx: Transaction = {
          id: newId(),
          user_id: profile.id,
          transfer_group_id: groupId,
          transaction_type: 'EXPENSE',
          inflow_type: null,
          amount_cents: item.amountCents,
          account_id: account.id,
          destination_account_id: null,
          bucket_id: bucket.id,
          destination_bucket_id: null,
          category_id: item.categoryId,
          debt_id: null,
          is_shared_pot: bucket.bucket_type === 'SHARED_POT',
          note: item.note?.trim() || null,
          receipt_local_id: null,
          receipt_remote_url: null,
          occurred_at: item.occurredAt ?? ts,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };

        const updatedAccount: Account = {
          ...account,
          current_balance_cents: account.current_balance_cents - item.amountCents,
          updated_at: ts,
        };
        const updatedBucket: Bucket = {
          ...bucket,
          current_balance_cents: bucket.current_balance_cents - item.amountCents,
          updated_at: ts,
        };

        await db.transactions.put(tx);
        await db.accounts.put(updatedAccount);
        await db.buckets.put(updatedBucket);

        await queueSync('transactions', tx.id, 'UPSERT', tx);
        await queueSync('accounts', updatedAccount.id, 'UPSERT', updatedAccount);
        await queueSync('buckets', updatedBucket.id, 'UPSERT', updatedBucket);
        created.push(tx);
      }

      return created;
    }
  );
}

export async function logIncomeWithSplit(input: {
  amountCents: number;
  inflowType: InflowType;
  accountId: string;
  categoryId?: string | null;
  targetBucketId?: string; // Required when inflowType === 'SHARED_COLLECTION'
  applySplitRules: boolean;
  updateNextAllowanceDate?: boolean;
  customNextAllowanceDate?: string;
  note?: string;
  occurredAt?: string;
}): Promise<{ createdTransactions: Transaction[]; totalSplitCents: number }> {
  if (input.amountCents <= 0) {
    throw new Error('Income amount must be greater than zero.');
  }

  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [
      db.userProfile,
      db.accounts,
      db.buckets,
      db.splitRules,
      db.transactions,
      db.fixedObligations,
      db.syncOutbox,
    ],
    async () => {
      const profile = await getProfileByUid(uid);
      const account = await db.accounts.get(input.accountId);
      if (!profile || !account) throw new Error('Account not found.');

      const allBuckets = (
        await db.buckets.where('user_id').equals(profile.id).toArray()
      ).filter((b) => !b.deleted_at);
      const personalBucket = allBuckets.find(
        (b) => b.bucket_type === 'PERSONAL_SPENDING'
      );
      if (!personalBucket) throw new Error('Personal Spending bucket not found.');

      const ts = nowIso();
      const occurredAt = input.occurredAt ?? ts;

      // Update physical account once with full incoming cash
      await db.accounts.put({
        ...account,
        current_balance_cents: account.current_balance_cents + input.amountCents,
        updated_at: ts,
      });

      const createdTransactions: Transaction[] = [];

      // Isolated Shared Collection path: NEVER triggers personal auto-split
      if (input.inflowType === 'SHARED_COLLECTION') {
        const sharedBucket = allBuckets.find(
          (b) => b.id === input.targetBucketId && b.bucket_type === 'SHARED_POT'
        );
        if (!sharedBucket) {
          throw new Error('Select a Shared Group Pot bucket for shared collections.');
        }

        const tx: Transaction = {
          id: newId(),
          user_id: profile.id,
          transfer_group_id: null,
          transaction_type: 'INCOME',
          inflow_type: 'SHARED_COLLECTION',
          amount_cents: input.amountCents,
          account_id: account.id,
          destination_account_id: null,
          bucket_id: sharedBucket.id,
          destination_bucket_id: null,
          category_id: null,
          debt_id: null,
          is_shared_pot: true,
          note: input.note?.trim() || `Collection → ${sharedBucket.name}`,
          receipt_local_id: null,
          receipt_remote_url: null,
          occurred_at: occurredAt,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };

        await db.buckets.put({
          ...sharedBucket,
          current_balance_cents: sharedBucket.current_balance_cents + input.amountCents,
          updated_at: ts,
        });
        await db.transactions.put(tx);
        await queueSync('transactions', tx.id, 'UPSERT', tx);
        return { createdTransactions: [tx], totalSplitCents: 0 };
      }

      // Personal inflow path with optional Pay-Yourself-First auto-split
      const rules = (
        await db.splitRules.where('user_id').equals(profile.id).toArray()
      ).filter((r) => !r.deleted_at);
      const splitEval = evaluateSplitRules({
        inflowAmountCents: input.amountCents,
        inflowType: input.inflowType,
        rules: input.applySplitRules ? rules : [],
        applySplitsToNonAllowance: input.applySplitRules,
        allowanceCycle: profile.allowance_cycle,
        essentialDailyFloorCents: profile.essential_daily_floor_cents,
      });

      const groupId = splitEval.allocations.length > 0 ? newId() : null;

      // Credit each auto-split destination bucket
      for (const alloc of splitEval.allocations) {
        const destBucket = await db.buckets.get(alloc.destinationBucketId);
        if (!destBucket || destBucket.deleted_at) continue;

        await db.buckets.put({
          ...destBucket,
          current_balance_cents: destBucket.current_balance_cents + alloc.allocatedCents,
          updated_at: ts,
        });

        const splitTx: Transaction = {
          id: newId(),
          user_id: profile.id,
          transfer_group_id: groupId,
          transaction_type: 'INCOME',
          inflow_type: input.inflowType,
          amount_cents: alloc.allocatedCents,
          account_id: account.id,
          destination_account_id: null,
          bucket_id: destBucket.id,
          destination_bucket_id: null,
          category_id: input.categoryId ?? null,
          debt_id: alloc.linkedDebtId,
          is_shared_pot: false,
          note: `Auto-split: ${alloc.ruleName}`,
          receipt_local_id: null,
          receipt_remote_url: null,
          occurred_at: occurredAt,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };

        await db.transactions.put(splitTx);
        await queueSync('transactions', splitTx.id, 'UPSERT', splitTx);
        createdTransactions.push(splitTx);
      }

      // Credit remaining personal spendable portion
      const destPersonalId = input.targetBucketId ?? personalBucket.id;
      const destPersonal = (await db.buckets.get(destPersonalId)) ?? personalBucket;

      if (splitEval.remainingPersonalCents > 0) {
        await db.buckets.put({
          ...destPersonal,
          current_balance_cents:
            destPersonal.current_balance_cents + splitEval.remainingPersonalCents,
          updated_at: ts,
        });

        const mainTx: Transaction = {
          id: newId(),
          user_id: profile.id,
          transfer_group_id: groupId,
          transaction_type: 'INCOME',
          inflow_type: input.inflowType,
          amount_cents: splitEval.remainingPersonalCents,
          account_id: account.id,
          destination_account_id: null,
          bucket_id: destPersonal.id,
          destination_bucket_id: null,
          category_id: input.categoryId ?? null,
          debt_id: null,
          is_shared_pot: false,
          note:
            input.note?.trim() ||
            (input.inflowType === 'ALLOWANCE' ? 'Allowance Drop' : 'Extra Income'),
          receipt_local_id: null,
          receipt_remote_url: null,
          occurred_at: occurredAt,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };

        await db.transactions.put(mainTx);
        await queueSync('transactions', mainTx.id, 'UPSERT', mainTx);
        createdTransactions.push(mainTx);
      }

      // Advance next allowance date and refresh base daily quota if requested
      if (input.inflowType === 'ALLOWANCE' && input.updateNextAllowanceDate) {
        const todayKey = toLocalDateKey();
        const nextDate =
          input.customNextAllowanceDate ||
          nextCycleDateKey(todayKey, profile.allowance_cycle);
        const days = Math.max(1, calendarDaysBetween(todayKey, nextDate));

        const refreshedAccounts = (
          await db.accounts.where('user_id').equals(profile.id).toArray()
        ).filter((a) => !a.deleted_at);
        const refreshedBuckets = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).filter((b) => !b.deleted_at);
        const obligations = (
          await db.fixedObligations.where('user_id').equals(profile.id).toArray()
        ).filter((o) => !o.deleted_at && !o.is_paid);

        const preview = computeSafeToSpend({
          todayDateKey: todayKey,
          nextAllowanceDate: nextDate,
          rolloverMode: 'SPREAD_REMAINING',
          accounts: refreshedAccounts,
          buckets: refreshedBuckets,
          fixedObligations: obligations,
          transactions: [],
        });

        const updatedProfile: UserProfile = {
          ...profile,
          next_allowance_date: nextDate,
          cycle_base_daily_cents: Math.max(
            0,
            Math.floor(preview.spendablePoolCents / days)
          ),
          yesterday_rollover_cents: 0,
          last_rollover_date: todayKey,
          updated_at: ts,
        };
        await db.userProfile.put(updatedProfile);
        await queueSync('user_profile', updatedProfile.id, 'UPSERT', updatedProfile);
      }

      const finalAccount = await db.accounts.get(account.id);
      if (finalAccount) {
        await queueSync('accounts', finalAccount.id, 'UPSERT', finalAccount);
      }
      const touchedBucketIds = new Set<string>(
        createdTransactions
          .map((t) => t.bucket_id)
          .filter((id): id is string => typeof id === 'string' && id.length > 0)
      );
      for (const bId of touchedBucketIds) {
        const b = await db.buckets.get(bId);
        if (b) await queueSync('buckets', b.id, 'UPSERT', b);
      }

      return {
        createdTransactions,
        totalSplitCents: splitEval.totalAllocatedCents,
      };
    }
  );
}

export async function deleteTransaction(txId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.accounts, db.buckets, db.transactions, db.syncOutbox],
    async () => {
      const tx = await db.transactions.get(txId);
      if (!tx || tx.deleted_at) return;

      const ts = nowIso();

      if (tx.transaction_type === 'EXPENSE') {
        if (tx.account_id) {
          const acc = await db.accounts.get(tx.account_id);
          if (acc) {
            await db.accounts.put({
              ...acc,
              current_balance_cents: acc.current_balance_cents + tx.amount_cents,
              updated_at: ts,
            });
          }
        }
        if (tx.bucket_id) {
          const bucket = await db.buckets.get(tx.bucket_id);
          if (bucket) {
            await db.buckets.put({
              ...bucket,
              current_balance_cents: bucket.current_balance_cents + tx.amount_cents,
              updated_at: ts,
            });
          }
        }
      } else if (tx.transaction_type === 'INCOME') {
        if (tx.account_id) {
          const acc = await db.accounts.get(tx.account_id);
          if (acc) {
            await db.accounts.put({
              ...acc,
              current_balance_cents: acc.current_balance_cents - tx.amount_cents,
              updated_at: ts,
            });
          }
        }
        if (tx.bucket_id) {
          const bucket = await db.buckets.get(tx.bucket_id);
          if (bucket) {
            await db.buckets.put({
              ...bucket,
              current_balance_cents: bucket.current_balance_cents - tx.amount_cents,
              updated_at: ts,
            });
          }
        }
      } else if (
        tx.transaction_type === 'BUCKET_TRANSFER' ||
        tx.transaction_type === 'SWEEP'
      ) {
        if (tx.bucket_id) {
          const src = await db.buckets.get(tx.bucket_id);
          if (src) {
            await db.buckets.put({
              ...src,
              current_balance_cents: src.current_balance_cents + tx.amount_cents,
              updated_at: ts,
            });
          }
        }
        if (tx.destination_bucket_id) {
          const dst = await db.buckets.get(tx.destination_bucket_id);
          if (dst) {
            await db.buckets.put({
              ...dst,
              current_balance_cents: dst.current_balance_cents - tx.amount_cents,
              updated_at: ts,
            });
          }
        }
      } else if (tx.transaction_type === 'ACCOUNT_TRANSFER') {
        if (tx.account_id) {
          const src = await db.accounts.get(tx.account_id);
          if (src) {
            await db.accounts.put({
              ...src,
              current_balance_cents: src.current_balance_cents + tx.amount_cents,
              updated_at: ts,
            });
          }
        }
        if (tx.destination_account_id) {
          const dst = await db.accounts.get(tx.destination_account_id);
          if (dst) {
            await db.accounts.put({
              ...dst,
              current_balance_cents: dst.current_balance_cents - tx.amount_cents,
              updated_at: ts,
            });
          }
        }
      }

      const deleted: Transaction = {
        ...tx,
        deleted_at: ts,
        updated_at: ts,
      };
      await db.transactions.put(deleted);
      await queueSync('transactions', tx.id, 'DELETE', deleted);
    }
  );
}

export async function updateTransactionMeta(
  txId: string,
  patch: { note?: string | null; categoryId?: string | null; occurredAt?: string }
): Promise<void> {
  await db.transaction('rw', [db.transactions, db.syncOutbox], async () => {
    const tx = await db.transactions.get(txId);
    if (!tx || tx.deleted_at) return;
    const updated: Transaction = {
      ...tx,
      note: patch.note !== undefined ? patch.note : tx.note,
      category_id: patch.categoryId !== undefined ? patch.categoryId : tx.category_id,
      occurred_at: patch.occurredAt ?? tx.occurred_at,
      updated_at: nowIso(),
    };
    await db.transactions.put(updated);
    await queueSync('transactions', updated.id, 'UPSERT', updated);
  });
}

export async function transferBetweenBuckets(input: {
  fromBucketId: string;
  toBucketId: string;
  amountCents: number;
  isSweep?: boolean;
  note?: string;
}): Promise<Transaction> {
  if (input.amountCents <= 0) throw new Error('Amount must be greater than zero.');
  if (input.fromBucketId === input.toBucketId) {
    throw new Error('Select two different buckets.');
  }

  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.buckets, db.transactions, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      const src = await db.buckets.get(input.fromBucketId);
      const dst = await db.buckets.get(input.toBucketId);
      if (!profile || !src || !dst) throw new Error('Bucket not found.');

      const ts = nowIso();
      const tx: Transaction = {
        id: newId(),
        user_id: profile.id,
        transfer_group_id: null,
        transaction_type: input.isSweep ? 'SWEEP' : 'BUCKET_TRANSFER',
        inflow_type: null,
        amount_cents: input.amountCents,
        account_id: null,
        destination_account_id: null,
        bucket_id: src.id,
        destination_bucket_id: dst.id,
        category_id: null,
        debt_id: null,
        is_shared_pot:
          src.bucket_type === 'SHARED_POT' || dst.bucket_type === 'SHARED_POT',
        note: input.note?.trim() || `${src.name} → ${dst.name}`,
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: ts,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      const updatedSrc: Bucket = {
        ...src,
        current_balance_cents: src.current_balance_cents - input.amountCents,
        updated_at: ts,
      };
      const updatedDst: Bucket = {
        ...dst,
        current_balance_cents: dst.current_balance_cents + input.amountCents,
        updated_at: ts,
      };
      await db.buckets.put(updatedSrc);
      await db.buckets.put(updatedDst);
      await db.transactions.put(tx);
      await queueSync('buckets', updatedSrc.id, 'UPSERT', updatedSrc);
      await queueSync('buckets', updatedDst.id, 'UPSERT', updatedDst);
      await queueSync('transactions', tx.id, 'UPSERT', tx);

      return tx;
    }
  );
}

export async function transferBetweenAccounts(input: {
  fromAccountId: string;
  toAccountId: string;
  amountCents: number;
  note?: string;
}): Promise<Transaction> {
  if (input.amountCents <= 0) throw new Error('Amount must be greater than zero.');
  if (input.fromAccountId === input.toAccountId) {
    throw new Error('Select two different accounts.');
  }

  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.transactions, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      const src = await db.accounts.get(input.fromAccountId);
      const dst = await db.accounts.get(input.toAccountId);
      if (!profile || !src || !dst) throw new Error('Account not found.');

      const ts = nowIso();
      const tx: Transaction = {
        id: newId(),
        user_id: profile.id,
        transfer_group_id: null,
        transaction_type: 'ACCOUNT_TRANSFER',
        inflow_type: null,
        amount_cents: input.amountCents,
        account_id: src.id,
        destination_account_id: dst.id,
        bucket_id: null,
        destination_bucket_id: null,
        category_id: null,
        debt_id: null,
        is_shared_pot: false,
        note: input.note?.trim() || `${src.name} → ${dst.name}`,
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: ts,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      const updatedSrc: Account = {
        ...src,
        current_balance_cents: src.current_balance_cents - input.amountCents,
        updated_at: ts,
      };
      const updatedDst: Account = {
        ...dst,
        current_balance_cents: dst.current_balance_cents + input.amountCents,
        updated_at: ts,
      };
      await db.accounts.put(updatedSrc);
      await db.accounts.put(updatedDst);
      await db.transactions.put(tx);
      await queueSync('accounts', updatedSrc.id, 'UPSERT', updatedSrc);
      await queueSync('accounts', updatedDst.id, 'UPSERT', updatedDst);
      await queueSync('transactions', tx.id, 'UPSERT', tx);
      return tx;
    }
  );
}

export async function createAccount(input: {
  name: string;
  accountType: AccountType;
  initialBalanceCents: number;
}): Promise<Account> {
  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.buckets, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      if (!profile) throw new Error('Profile not found.');

      const existing = (
        await db.accounts.where('user_id').equals(profile.id).toArray()
      ).filter((a) => !a.deleted_at);
      const ts = nowIso();
      const account: Account = {
        id: newId(),
        user_id: profile.id,
        name: input.name.trim(),
        account_type: input.accountType,
        current_balance_cents: Math.max(0, input.initialBalanceCents),
        is_default: existing.length === 0,
        sort_order: existing.length + 1,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      await db.accounts.put(account);

      // Keep ledger invariant: new starting account balance adds to Personal Spending
      if (account.current_balance_cents > 0) {
        const personal = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).find((b) => !b.deleted_at && b.bucket_type === 'PERSONAL_SPENDING');
        if (personal) {
          const updatedPersonal: Bucket = {
            ...personal,
            current_balance_cents:
              personal.current_balance_cents + account.current_balance_cents,
            updated_at: ts,
          };
          await db.buckets.put(updatedPersonal);
          await queueSync('buckets', updatedPersonal.id, 'UPSERT', updatedPersonal);
        }
      }

      if (profile.simple_wallet_mode && existing.length >= 1) {
        const updatedProfile: UserProfile = {
          ...profile,
          simple_wallet_mode: false,
          updated_at: ts,
        };
        await db.userProfile.put(updatedProfile);
        await queueSync('user_profile', updatedProfile.id, 'UPSERT', updatedProfile);
      }

      await queueSync('accounts', account.id, 'UPSERT', account);
      return account;
    }
  );
}

export async function updateAccount(
  accountId: string,
  patch: {
    name?: string;
    accountType?: AccountType;
    currentBalanceCents?: number;
    isDefault?: boolean;
  }
): Promise<Account> {
  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.buckets, db.syncOutbox],
    async () => {
      const account = await db.accounts.get(accountId);
      if (!account || account.deleted_at) {
        throw new Error('Wallet not found.');
      }
      const profile = await getProfileByUid(uid ?? account.user_id);
      const ts = nowIso();

      const nextName = patch.name !== undefined ? patch.name.trim() : account.name;
      if (!nextName) {
        throw new Error('Please enter a wallet name.');
      }

      const nextBalance =
        patch.currentBalanceCents !== undefined
          ? Math.max(0, patch.currentBalanceCents)
          : account.current_balance_cents;
      const balanceDelta = nextBalance - account.current_balance_cents;

      // If setting this wallet as Primary, clear is_default on all sibling wallets
      if (patch.isDefault) {
        const siblings = (
          await db.accounts.where('user_id').equals(account.user_id).toArray()
        ).filter((a) => !a.deleted_at && a.id !== account.id && a.is_default);

        for (const sibling of siblings) {
          const updatedSibling: Account = {
            ...sibling,
            is_default: false,
            updated_at: ts,
          };
          await db.accounts.put(updatedSibling);
          await queueSync('accounts', updatedSibling.id, 'UPSERT', updatedSibling);
        }
      }

      const updated: Account = {
        ...account,
        name: nextName,
        account_type: patch.accountType ?? account.account_type,
        current_balance_cents: nextBalance,
        is_default: patch.isDefault !== undefined ? patch.isDefault : account.is_default,
        updated_at: ts,
      };
      await db.accounts.put(updated);
      await queueSync('accounts', updated.id, 'UPSERT', updated);

      // Keep ledger invariant when user adjusts a wallet's balance directly
      if (balanceDelta !== 0 && profile) {
        const personal = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).find((b) => !b.deleted_at && b.bucket_type === 'PERSONAL_SPENDING');
        if (personal) {
          const updatedPersonal: Bucket = {
            ...personal,
            current_balance_cents: Math.max(0, personal.current_balance_cents + balanceDelta),
            updated_at: ts,
          };
          await db.buckets.put(updatedPersonal);
          await queueSync('buckets', updatedPersonal.id, 'UPSERT', updatedPersonal);
        }
      }

      return updated;
    }
  );
}

export async function deleteAccount(accountId: string): Promise<void> {
  const uid = await getActiveUserId();
  await db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.buckets, db.syncOutbox],
    async () => {
      const account = await db.accounts.get(accountId);
      if (!account || account.deleted_at) return;

      const activeAccounts = (
        await db.accounts.where('user_id').equals(account.user_id).toArray()
      )
        .filter((a) => !a.deleted_at)
        .sort((a, b) => a.sort_order - b.sort_order);

      if (activeAccounts.length <= 1) {
        throw new Error('You must keep at least one wallet.');
      }

      const ts = nowIso();
      const deleted: Account = {
        ...account,
        is_default: false,
        deleted_at: ts,
        updated_at: ts,
      };
      await db.accounts.put(deleted);
      await queueSync('accounts', deleted.id, 'DELETE', deleted);

      // Promote next wallet to Primary if the deleted wallet was Primary
      if (account.is_default) {
        const nextPrimary = activeAccounts.find((a) => a.id !== account.id);
        if (nextPrimary) {
          const promoted: Account = {
            ...nextPrimary,
            is_default: true,
            updated_at: ts,
          };
          await db.accounts.put(promoted);
          await queueSync('accounts', promoted.id, 'UPSERT', promoted);
        }
      }

      // Keep ledger invariant if the deleted wallet still held a balance
      const profile = await getProfileByUid(uid ?? account.user_id);
      if (account.current_balance_cents !== 0 && profile) {
        const personal = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).find((b) => !b.deleted_at && b.bucket_type === 'PERSONAL_SPENDING');
        if (personal) {
          const updatedPersonal: Bucket = {
            ...personal,
            current_balance_cents: Math.max(
              0,
              personal.current_balance_cents - account.current_balance_cents
            ),
            updated_at: ts,
          };
          await db.buckets.put(updatedPersonal);
          await queueSync('buckets', updatedPersonal.id, 'UPSERT', updatedPersonal);
        }
      }
    }
  );
}

export async function createBucket(input: {
  name: string;
  bucketType: BucketType;
  targetAmountCents: number | null;
  targetDate: string | null;
  icon: string;
  color: string;
}): Promise<Bucket> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) throw new Error('Profile not found.');

  const ts = nowIso();
  const bucket: Bucket = {
    id: newId(),
    user_id: profile.id,
    name: input.name.trim(),
    bucket_type: input.bucketType,
    current_balance_cents: 0,
    target_amount_cents: input.targetAmountCents,
    target_date: input.targetDate,
    is_locked: input.bucketType !== 'PERSONAL_SPENDING',
    icon: input.icon,
    color: input.color,
    share_token: null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await db.buckets.put(bucket);
  await queueSync('buckets', bucket.id, 'UPSERT', bucket);
  return bucket;
}

export async function createSplitRule(input: {
  ruleName: string;
  splitType: SplitType;
  allocationValue: number;
  destinationBucketId: string;
  linkedDebtId?: string | null;
}): Promise<SplitRule> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) throw new Error('Profile not found.');

  const existing = (
    await db.splitRules.where('user_id').equals(profile.id).toArray()
  ).filter((r) => !r.deleted_at);
  const ts = nowIso();
  const rule: SplitRule = {
    id: newId(),
    user_id: profile.id,
    rule_name: input.ruleName.trim(),
    trigger_type: 'ON_ALLOWANCE_LOGGED',
    split_type: input.splitType,
    allocation_value: input.allocationValue,
    destination_bucket_id: input.destinationBucketId,
    linked_debt_id: input.linkedDebtId ?? null,
    priority_order: existing.length + 1,
    is_active: true,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await db.splitRules.put(rule);
  await queueSync('split_rules', rule.id, 'UPSERT', rule);
  return rule;
}

export async function toggleSplitRule(ruleId: string, isActive: boolean): Promise<void> {
  const rule = await db.splitRules.get(ruleId);
  if (!rule) return;
  const updated: SplitRule = { ...rule, is_active: isActive, updated_at: nowIso() };
  await db.splitRules.put(updated);
  await queueSync('split_rules', updated.id, 'UPSERT', updated);
}

export async function deleteSplitRule(ruleId: string): Promise<void> {
  const rule = await db.splitRules.get(ruleId);
  if (!rule) return;
  const ts = nowIso();
  const deleted: SplitRule = { ...rule, deleted_at: ts, updated_at: ts };
  await db.splitRules.put(deleted);
  await queueSync('split_rules', deleted.id, 'DELETE', deleted);
}

export async function createFixedObligation(input: {
  title: string;
  amountCents: number;
  dueDate: string;
  recurrence: ObligationRecurrence;
  categoryId: string | null;
}): Promise<FixedObligation> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) throw new Error('Profile not found.');

  const ts = nowIso();
  const item: FixedObligation = {
    id: newId(),
    user_id: profile.id,
    title: input.title.trim(),
    amount_cents: input.amountCents,
    due_date: input.dueDate,
    recurrence: input.recurrence,
    category_id: input.categoryId,
    is_paid: false,
    paid_transaction_id: null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await db.fixedObligations.put(item);
  await queueSync('fixed_obligations', item.id, 'UPSERT', item);
  return item;
}

export async function markFixedObligationPaid(input: {
  obligationId: string;
  accountId: string;
  bucketId: string;
  fallbackCategoryId: string;
}): Promise<void> {
  const uid = await getActiveUserId();
  await db.transaction(
    'rw',
    [
      db.userProfile,
      db.accounts,
      db.buckets,
      db.transactions,
      db.fixedObligations,
      db.syncOutbox,
    ],
    async () => {
      const obligation = await db.fixedObligations.get(input.obligationId);
      const profile = await getProfileByUid(uid);
      const account = await db.accounts.get(input.accountId);
      const bucket = await db.buckets.get(input.bucketId);

      if (!obligation || obligation.is_paid || !profile || !account || !bucket) return;

      const ts = nowIso();
      const tx: Transaction = {
        id: newId(),
        user_id: profile.id,
        transfer_group_id: null,
        transaction_type: 'EXPENSE',
        inflow_type: null,
        amount_cents: obligation.amount_cents,
        account_id: account.id,
        destination_account_id: null,
        bucket_id: bucket.id,
        destination_bucket_id: null,
        category_id: obligation.category_id ?? input.fallbackCategoryId,
        debt_id: null,
        is_shared_pot: false,
        note: `Obligation paid: ${obligation.title}`,
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: ts,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      await db.transactions.put(tx);
      await db.accounts.put({
        ...account,
        current_balance_cents: account.current_balance_cents - obligation.amount_cents,
        updated_at: ts,
      });
      await db.buckets.put({
        ...bucket,
        current_balance_cents: bucket.current_balance_cents - obligation.amount_cents,
        updated_at: ts,
      });

      const updatedObligation: FixedObligation = {
        ...obligation,
        is_paid: true,
        paid_transaction_id: tx.id,
        updated_at: ts,
      };
      await db.fixedObligations.put(updatedObligation);

      await queueSync('transactions', tx.id, 'UPSERT', tx);
      await queueSync('fixed_obligations', updatedObligation.id, 'UPSERT', updatedObligation);
    }
  );
}

export async function deleteFixedObligation(obligationId: string): Promise<void> {
  const item = await db.fixedObligations.get(obligationId);
  if (!item) return;
  const ts = nowIso();
  const deleted: FixedObligation = { ...item, deleted_at: ts, updated_at: ts };
  await db.fixedObligations.put(deleted);
  await queueSync('fixed_obligations', deleted.id, 'DELETE', deleted);
}

export async function createQuickLogPreset(input: {
  label: string;
  amountCents: number;
  categoryId: string;
  defaultAccountId: string | null;
  defaultBucketId: string;
  icon: string;
}): Promise<QuickLogPreset> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) throw new Error('Profile not found.');

  const existing = (
    await db.quickLogPresets.where('user_id').equals(profile.id).toArray()
  ).filter((p) => !p.deleted_at);
  const ts = nowIso();
  const preset: QuickLogPreset = {
    id: newId(),
    user_id: profile.id,
    label: input.label.trim(),
    amount_cents: input.amountCents,
    category_id: input.categoryId,
    default_account_id: input.defaultAccountId,
    default_bucket_id: input.defaultBucketId,
    icon: input.icon,
    sort_order: existing.length + 1,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await db.quickLogPresets.put(preset);
  await queueSync('quick_log_presets', preset.id, 'UPSERT', preset);
  return preset;
}

export async function deleteQuickLogPreset(presetId: string): Promise<void> {
  const preset = await db.quickLogPresets.get(presetId);
  if (!preset) return;
  const ts = nowIso();
  const deleted: QuickLogPreset = { ...preset, deleted_at: ts, updated_at: ts };
  await db.quickLogPresets.put(deleted);
  await queueSync('quick_log_presets', deleted.id, 'DELETE', deleted);
}

export async function createCategory(input: {
  name: string;
  domain: CategoryDomain;
  financialNature: FinancialNature;
  icon: string;
  color: string;
}): Promise<Category> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) throw new Error('Profile not found.');

  const existing = (
    await db.categories.where('user_id').equals(profile.id).toArray()
  ).filter((c) => !c.deleted_at);
  const ts = nowIso();
  const cat: Category = {
    id: newId(),
    user_id: profile.id,
    domain: input.domain,
    name: input.name.trim(),
    financial_nature: input.financialNature,
    icon: input.icon,
    color: input.color,
    is_system: false,
    sort_order: existing.length + 1,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };
  await db.categories.put(cat);
  await queueSync('categories', cat.id, 'UPSERT', cat);
  return cat;
}

export async function addDefaultIncomeCategories(): Promise<number> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) throw new Error('Profile not found.');

  const existing = (
    await db.categories.where('user_id').equals(profile.id).toArray()
  ).filter((c) => !c.deleted_at && !c.archived_at);
  const existingNames = new Set(existing.map((c) => c.name.trim().toLowerCase()));
  const ts = nowIso();
  let added = 0;

  await db.transaction('rw', [db.categories, db.syncOutbox], async () => {
    for (const tpl of INCOME_CATEGORIES) {
      if (existingNames.has(tpl.name.trim().toLowerCase())) continue;
      const cat: Category = {
        id: newId(),
        user_id: profile.id,
        domain: tpl.domain,
        name: tpl.name,
        financial_nature: tpl.financial_nature,
        icon: tpl.icon,
        color: tpl.color,
        is_system: true,
        sort_order: tpl.sort_order,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };
      await db.categories.put(cat);
      await queueSync('categories', cat.id, 'UPSERT', cat);
      added += 1;
    }
  });

  return added;
}

export async function updateCategory(
  categoryId: string,
  patch: {
    name?: string;
    domain?: CategoryDomain;
    financialNature?: FinancialNature;
    icon?: string;
    color?: string;
  }
): Promise<Category> {
  const cat = await db.categories.get(categoryId);
  if (!cat || cat.deleted_at) {
    throw new Error('Category not found.');
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : cat.name;
  if (!nextName) {
    throw new Error('Please enter a category name.');
  }

  const ts = nowIso();
  const updated: Category = {
    ...cat,
    name: nextName,
    domain: patch.domain ?? cat.domain,
    financial_nature: patch.financialNature ?? cat.financial_nature,
    icon: patch.icon ?? cat.icon,
    color: patch.color ?? cat.color,
    updated_at: ts,
  };
  await db.categories.put(updated);
  await queueSync('categories', updated.id, 'UPSERT', updated);
  return updated;
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const cat = await db.categories.get(categoryId);
  if (!cat) return;
  const ts = nowIso();
  const deleted: Category = { ...cat, deleted_at: ts, updated_at: ts };
  await db.categories.put(deleted);
  await queueSync('categories', deleted.id, 'DELETE', deleted);
}

export async function updateUserProfile(
  patch: Partial<
    Pick<
      UserProfile,
      | 'display_name'
      | 'currency_code'
      | 'tracker_preset'
      | 'color_theme'
      | 'savings_target_percent'
      | 'enabled_modules'
      | 'allowance_cycle'
      | 'next_allowance_date'
      | 'rollover_mode'
      | 'essential_daily_floor_cents'
      | 'sweep_prompt_hour'
      | 'default_sweep_bucket_id'
      | 'simple_wallet_mode'
      | 'cycle_base_daily_cents'
    >
  >
): Promise<void> {
  const profile = await getProfileByUid(await getActiveUserId());
  if (!profile) return;
  const updated: UserProfile = {
    ...profile,
    ...patch,
    updated_at: nowIso(),
  };
  await db.userProfile.put(updated);
  await queueSync('user_profile', updated.id, 'UPSERT', updated);
}

export async function exportBackupJson(): Promise<string> {
  const uid = await getActiveUserId();
  const profile = await getProfileByUid(uid);
  const targetUid = profile?.id ?? uid;

  if (!targetUid) {
    return JSON.stringify({ schemaVersion: 1, exportedAt: nowIso() }, null, 2);
  }

  const buckets = await db.buckets.where('user_id').equals(targetUid).toArray();
  const bucketIds = buckets.map((b) => b.id);

  const payload = {
    schemaVersion: 1,
    exportedAt: nowIso(),
    userProfile: profile ? [profile] : [],
    accounts: await db.accounts.where('user_id').equals(targetUid).toArray(),
    buckets,
    categories: await db.categories.where('user_id').equals(targetUid).toArray(),
    transactions: await db.transactions.where('user_id').equals(targetUid).toArray(),
    splitRules: await db.splitRules.where('user_id').equals(targetUid).toArray(),
    quickLogPresets: await db.quickLogPresets.where('user_id').equals(targetUid).toArray(),
    fixedObligations: await db.fixedObligations.where('user_id').equals(targetUid).toArray(),
    debts: await db.debts.where('user_id').equals(targetUid).toArray(),
    streaks: await db.streaks.where('user_id').equals(targetUid).toArray(),
    dailySnapshots: await db.dailySnapshots.where('user_id').equals(targetUid).toArray(),
    sharedPotContributors:
      bucketIds.length > 0
        ? await db.sharedPotContributors.where('bucket_id').anyOf(bucketIds).toArray()
        : [],
  };
  return JSON.stringify(payload, null, 2);
}

const MAX_BACKUP_JSON_BYTES = 5 * 1024 * 1024; // 5 MB safety cap

export async function importBackupJson(rawText: string): Promise<void> {
  if (rawText.length > MAX_BACKUP_JSON_BYTES) {
    throw new Error('Backup file is too large (maximum 5 MB).');
  }

  const parsed = backupPayloadSchema.parse(JSON.parse(rawText));
  const uid = await getActiveUserId();
  if (uid) {
    await clearUserFinancialData(uid);
  }

  const ts = nowIso();
  const remapUser = <T extends Record<string, unknown>>(rows: T[]): T[] =>
    rows.map((r) => ({
      ...r,
      ...(uid ? { user_id: uid } : {}),
      updated_at: ts,
    }));

  const remappedProfiles = parsed.userProfile.map((p) => ({
    ...p,
    ...(uid ? { id: uid } : {}),
    updated_at: ts,
  }));
  const remappedAccounts = remapUser(parsed.accounts) as unknown as Account[];
  const remappedBuckets = remapUser(parsed.buckets) as unknown as Bucket[];
  const remappedCategories = remapUser(parsed.categories) as unknown as Category[];
  const remappedTransactions = remapUser(parsed.transactions) as unknown as Transaction[];
  const remappedSplitRules = remapUser(parsed.splitRules) as unknown as SplitRule[];
  const remappedPresets = remapUser(parsed.quickLogPresets) as unknown as QuickLogPreset[];
  const remappedObligations = remapUser(parsed.fixedObligations) as unknown as FixedObligation[];
  const remappedDebts = remapUser(parsed.debts) as unknown as Debt[];
  const remappedContributors = remapUser(
    parsed.sharedPotContributors
  ) as unknown as SharedPotContributor[];

  await db.transaction(
    'rw',
    [
      db.userProfile,
      db.accounts,
      db.buckets,
      db.categories,
      db.transactions,
      db.splitRules,
      db.quickLogPresets,
      db.fixedObligations,
      db.debts,
      db.streaks,
      db.dailySnapshots,
      db.sharedPotContributors,
      db.syncOutbox,
    ],
    async () => {
      if (remappedProfiles.length) {
        await db.userProfile.bulkPut(remappedProfiles as unknown as UserProfile[]);
      }
      if (remappedAccounts.length) await db.accounts.bulkPut(remappedAccounts);
      if (remappedBuckets.length) await db.buckets.bulkPut(remappedBuckets);
      if (remappedCategories.length) await db.categories.bulkPut(remappedCategories);
      if (remappedTransactions.length) await db.transactions.bulkPut(remappedTransactions);
      if (remappedSplitRules.length) await db.splitRules.bulkPut(remappedSplitRules);
      if (remappedPresets.length) await db.quickLogPresets.bulkPut(remappedPresets);
      if (remappedObligations.length) await db.fixedObligations.bulkPut(remappedObligations);
      if (remappedDebts.length) await db.debts.bulkPut(remappedDebts);
      if (remappedContributors.length) await db.sharedPotContributors.bulkPut(remappedContributors);

      // Enqueue restored records so cloud storage & other devices stay in sync
      const outboxItems: Array<{
        entity_type: SyncOutboxItem['entity_type'];
        entity_id: string;
        operation: 'UPSERT';
        payload_json: string;
        created_at: string;
        synced_at: null;
      }> = [];

      const enqueueAll = <T extends { id: string }>(
        entityType: SyncOutboxItem['entity_type'],
        rows: T[]
      ) => {
        for (const row of rows) {
          outboxItems.push({
            entity_type: entityType,
            entity_id: row.id,
            operation: 'UPSERT',
            payload_json: JSON.stringify(row),
            created_at: ts,
            synced_at: null,
          });
        }
      };

      enqueueAll('user_profile', remappedProfiles as unknown as Array<{ id: string }>);
      enqueueAll('accounts', remappedAccounts);
      enqueueAll('buckets', remappedBuckets);
      enqueueAll('categories', remappedCategories);
      enqueueAll('transactions', remappedTransactions);
      enqueueAll('split_rules', remappedSplitRules);
      enqueueAll('quick_log_presets', remappedPresets);
      enqueueAll('fixed_obligations', remappedObligations);
      enqueueAll('debts', remappedDebts);
      enqueueAll('shared_pot_contributors', remappedContributors);

      if (outboxItems.length > 0) {
        await db.syncOutbox.bulkAdd(outboxItems);
      }
    }
  );

  scheduleBackgroundSync();
}

// ===== Phase 2: Bi-Directional Debt & Borrowing Ledger =====

export async function createDebt(input: {
  direction: DebtDirection;
  counterpartyName: string;
  principalCents: number;
  targetDueDate: string | null;
  note?: string;
  createLinkedPayoffBucket?: boolean;
}): Promise<Debt> {
  if (input.principalCents <= 0) {
    throw new Error('Debt amount must be greater than zero.');
  }

  const uid = await getActiveUserId();
  return db.transaction(
    'rw',
    [db.userProfile, db.buckets, db.debts, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      if (!profile) throw new Error('Profile not found.');

      const ts = nowIso();
      let linkedBucketId: string | null = null;

      if (input.direction === 'OWED_BY_ME' && input.createLinkedPayoffBucket) {
        const payoffBucket: Bucket = {
          id: newId(),
          user_id: profile.id,
          name: `Repay: ${input.counterpartyName.trim()}`,
          bucket_type: 'DEBT_PAYOFF',
          current_balance_cents: 0,
          target_amount_cents: input.principalCents,
          target_date: input.targetDueDate,
          is_locked: true,
          icon: 'CreditCard',
          color: '#E11D48',
          share_token: null,
          created_at: ts,
          updated_at: ts,
          deleted_at: null,
        };
        await db.buckets.put(payoffBucket);
        await queueSync('buckets', payoffBucket.id, 'UPSERT', payoffBucket);
        linkedBucketId = payoffBucket.id;
      }

      const debt: Debt = {
        id: newId(),
        user_id: profile.id,
        direction: input.direction,
        counterparty_name: input.counterpartyName.trim(),
        principal_cents: input.principalCents,
        remaining_cents: input.principalCents,
        target_due_date: input.targetDueDate,
        linked_bucket_id: linkedBucketId,
        note: input.note?.trim() || null,
        status: 'ACTIVE',
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      await db.debts.put(debt);
      await queueSync('debts', debt.id, 'UPSERT', debt);
      return debt;
    }
  );
}

export async function recordDebtRepayment(input: {
  debtId: string;
  amountCents: number;
  accountId: string;
  bucketId: string;
  fallbackCategoryId: string;
  note?: string;
}): Promise<void> {
  if (input.amountCents <= 0) {
    throw new Error('Repayment amount must be greater than zero.');
  }

  const uid = await getActiveUserId();
  await db.transaction(
    'rw',
    [db.userProfile, db.accounts, db.buckets, db.debts, db.transactions, db.syncOutbox],
    async () => {
      const profile = await getProfileByUid(uid);
      const debt = await db.debts.get(input.debtId);
      const account = await db.accounts.get(input.accountId);
      const bucket = await db.buckets.get(input.bucketId);
      if (!profile || !debt || !account || !bucket) {
        throw new Error('Debt, account, or bucket not found.');
      }

      const appliedCents = Math.min(input.amountCents, debt.remaining_cents);
      if (appliedCents <= 0) return;

      const ts = nowIso();
      const newRemaining = Math.max(0, debt.remaining_cents - appliedCents);
      const isOwedByMe = debt.direction === 'OWED_BY_ME';

      const tx: Transaction = {
        id: newId(),
        user_id: profile.id,
        transfer_group_id: null,
        transaction_type: isOwedByMe ? 'EXPENSE' : 'INCOME',
        inflow_type: isOwedByMe ? null : 'DEBT_RECEIVED',
        amount_cents: appliedCents,
        account_id: account.id,
        destination_account_id: null,
        bucket_id: bucket.id,
        destination_bucket_id: null,
        category_id: isOwedByMe ? input.fallbackCategoryId : null,
        debt_id: debt.id,
        is_shared_pot: false,
        note:
          input.note?.trim() ||
          (isOwedByMe
            ? `Debt repayment → ${debt.counterparty_name}`
            : `Repayment received ← ${debt.counterparty_name}`),
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: ts,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      await db.transactions.put(tx);
      await db.accounts.put({
        ...account,
        current_balance_cents: isOwedByMe
          ? account.current_balance_cents - appliedCents
          : account.current_balance_cents + appliedCents,
        updated_at: ts,
      });
      await db.buckets.put({
        ...bucket,
        current_balance_cents: isOwedByMe
          ? bucket.current_balance_cents - appliedCents
          : bucket.current_balance_cents + appliedCents,
        updated_at: ts,
      });

      const updatedDebt: Debt = {
        ...debt,
        remaining_cents: newRemaining,
        status: newRemaining === 0 ? 'SETTLED' : 'ACTIVE',
        updated_at: ts,
      };
      await db.debts.put(updatedDebt);

      await queueSync('transactions', tx.id, 'UPSERT', tx);
      await queueSync('debts', updatedDebt.id, 'UPSERT', updatedDebt);
    }
  );
}

export async function deleteDebt(debtId: string): Promise<void> {
  const debt = await db.debts.get(debtId);
  if (!debt) return;
  const ts = nowIso();
  const deleted: Debt = { ...debt, deleted_at: ts, updated_at: ts };
  await db.debts.put(deleted);
  await queueSync('debts', deleted.id, 'DELETE', deleted);
}

// ===== Phase 3: Shared Group Pot Contributors =====

export async function addSharedPotContributor(input: {
  bucketId: string;
  memberName: string;
  expectedCents: number;
}): Promise<SharedPotContributor> {
  const ts = nowIso();
  const item: SharedPotContributor = {
    id: newId(),
    bucket_id: input.bucketId,
    member_name: input.memberName.trim(),
    expected_cents: Math.max(0, input.expectedCents),
    paid_cents: 0,
    status: 'UNPAID',
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };
  await db.sharedPotContributors.put(item);
  await queueSync('shared_pot_contributors', item.id, 'UPSERT', item);
  return item;
}

export async function recordContributorPayment(input: {
  contributorId: string;
  amountCents: number;
  accountId: string;
  note?: string;
}): Promise<void> {
  if (input.amountCents <= 0) {
    throw new Error('Collection amount must be greater than zero.');
  }

  const uid = await getActiveUserId();
  await db.transaction(
    'rw',
    [
      db.userProfile,
      db.accounts,
      db.buckets,
      db.sharedPotContributors,
      db.transactions,
      db.syncOutbox,
    ],
    async () => {
      const profile = await getProfileByUid(uid);
      const contributor = await db.sharedPotContributors.get(input.contributorId);
      const account = await db.accounts.get(input.accountId);
      if (!profile || !contributor || !account) {
        throw new Error('Contributor or account not found.');
      }
      const bucket = await db.buckets.get(contributor.bucket_id);
      if (!bucket || bucket.bucket_type !== 'SHARED_POT') {
        throw new Error('Target shared pot not found.');
      }

      const ts = nowIso();
      const nextPaid = contributor.paid_cents + input.amountCents;
      const nextStatus: ContributorStatus =
        nextPaid >= contributor.expected_cents && contributor.expected_cents > 0
          ? 'PAID'
          : nextPaid > 0
            ? 'PARTIAL'
            : 'UNPAID';

      const tx: Transaction = {
        id: newId(),
        user_id: profile.id,
        transfer_group_id: null,
        transaction_type: 'INCOME',
        inflow_type: 'SHARED_COLLECTION',
        amount_cents: input.amountCents,
        account_id: account.id,
        destination_account_id: null,
        bucket_id: bucket.id,
        destination_bucket_id: null,
        category_id: null,
        debt_id: null,
        is_shared_pot: true,
        note:
          input.note?.trim() ||
          `Share collected: ${contributor.member_name} (${bucket.name})`,
        receipt_local_id: null,
        receipt_remote_url: null,
        occurred_at: ts,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };

      await db.transactions.put(tx);
      await db.accounts.put({
        ...account,
        current_balance_cents: account.current_balance_cents + input.amountCents,
        updated_at: ts,
      });
      await db.buckets.put({
        ...bucket,
        current_balance_cents: bucket.current_balance_cents + input.amountCents,
        updated_at: ts,
      });

      const updatedContributor: SharedPotContributor = {
        ...contributor,
        paid_cents: nextPaid,
        status: nextStatus,
        updated_at: ts,
      };
      await db.sharedPotContributors.put(updatedContributor);

      await queueSync('transactions', tx.id, 'UPSERT', tx);
      await queueSync('shared_pot_contributors', updatedContributor.id, 'UPSERT', updatedContributor);
    }
  );
}

export async function deleteSharedPotContributor(contributorId: string): Promise<void> {
  const rec = await db.sharedPotContributors.get(contributorId);
  if (!rec) return;
  const ts = nowIso();
  const deleted: SharedPotContributor = { ...rec, deleted_at: ts, updated_at: ts };
  await db.sharedPotContributors.put(deleted);
  await queueSync('shared_pot_contributors', deleted.id, 'DELETE', deleted);
}

export async function exportTransactionsCsv(): Promise<string> {
  const uid = await getActiveUserId();
  const [txs, accounts, buckets, categories] = uid
    ? await Promise.all([
        db.transactions.where('user_id').equals(uid).toArray(),
        db.accounts.where('user_id').equals(uid).toArray(),
        db.buckets.where('user_id').equals(uid).toArray(),
        db.categories.where('user_id').equals(uid).toArray(),
      ])
    : await Promise.all([
        db.transactions.toArray(),
        db.accounts.toArray(),
        db.buckets.toArray(),
        db.categories.toArray(),
      ]);

  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const bktMap = new Map(buckets.map((b) => [b.id, b.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on text cells
  const escapeCsv = (val: string) => {
    const safe =
      /^[=+\-@\t\r]/.test(val) && !/^-?\d+(\.\d+)?$/.test(val) ? `'${val}` : val;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const header = [
    'Date',
    'Type',
    'InflowType',
    'AmountPHP',
    'Category',
    'Account',
    'Bucket',
    'SharedPot',
    'Note',
  ];

  const rows = txs
    .filter((t) => !t.deleted_at)
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
    .map((t) =>
      [
        toLocalDateKey(t.occurred_at),
        t.transaction_type,
        t.inflow_type ?? '',
        (t.amount_cents / 100).toFixed(2),
        t.category_id ? (catMap.get(t.category_id) ?? '') : '',
        t.account_id ? (accMap.get(t.account_id) ?? '') : '',
        t.bucket_id ? (bktMap.get(t.bucket_id) ?? '') : '',
        t.is_shared_pot ? 'YES' : 'NO',
        t.note ?? '',
      ]
        .map(escapeCsv)
        .join(',')
    );

  return [header.join(','), ...rows].join('\n');
}

export async function setBucketShareToken(
  bucketId: string,
  shareToken: string | null
): Promise<Bucket | null> {
  const existing = await db.buckets.get(bucketId);
  if (!existing) return null;
  const updated: Bucket = {
    ...existing,
    share_token: shareToken,
    updated_at: nowIso(),
  };
  await db.buckets.put(updated);
  return updated;
}

export async function resetAllLocalData(): Promise<void> {
  const session = await db.authSession.get('current');
  const uid = session?.user_id ?? null;

  if (session?.token && isApiConfigured()) {
    const res = await apiSyncReset(session.token);
    if (uid) {
      await clearUserFinancialData(uid);
    }
    await db.transaction('rw', [db.syncOutbox, db.authSession], async () => {
      await db.syncOutbox.clear();
      await db.authSession.update('current', {
        last_synced_at: res.server_time,
      });
    });
    return;
  }

  if (uid) {
    await clearUserFinancialData(uid);
    await db.syncOutbox.clear();
  } else {
    await db.delete();
    await db.open();
  }
}

/**
 * Archive an active record (sets `archived_at` while keeping it out of Trash and restorable).
 */
export async function archiveEntity(
  entityType: ManageableEntityType,
  id: string
): Promise<void> {
  const ts = nowIso();
  const uid = await getActiveUserId();

  if (entityType === 'accounts') {
    await db.transaction('rw', [db.userProfile, db.accounts, db.buckets, db.syncOutbox], async () => {
      const account = await db.accounts.get(id);
      if (!account || account.deleted_at || account.archived_at) return;
      const activeAccounts = (
        await db.accounts.where('user_id').equals(account.user_id).toArray()
      )
        .filter((a) => !a.deleted_at && !a.archived_at)
        .sort((a, b) => a.sort_order - b.sort_order);

      if (activeAccounts.length <= 1) {
        throw new Error('You must keep at least one active wallet.');
      }

      const archived: Account = {
        ...account,
        is_default: false,
        archived_at: ts,
        updated_at: ts,
      };
      await db.accounts.put(archived);
      await queueSync('accounts', archived.id, 'UPSERT', archived);

      if (account.is_default) {
        const nextPrimary = activeAccounts.find((a) => a.id !== account.id);
        if (nextPrimary) {
          const promoted: Account = { ...nextPrimary, is_default: true, updated_at: ts };
          await db.accounts.put(promoted);
          await queueSync('accounts', promoted.id, 'UPSERT', promoted);
        }
      }

      const profile = await getProfileByUid(uid ?? account.user_id);
      if (account.current_balance_cents !== 0 && profile) {
        const personal = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).find((b) => !b.deleted_at && !b.archived_at && b.bucket_type === 'PERSONAL_SPENDING');
        if (personal) {
          const updatedPersonal: Bucket = {
            ...personal,
            current_balance_cents: Math.max(
              0,
              personal.current_balance_cents - account.current_balance_cents
            ),
            updated_at: ts,
          };
          await db.buckets.put(updatedPersonal);
          await queueSync('buckets', updatedPersonal.id, 'UPSERT', updatedPersonal);
        }
      }
    });
    return;
  }

  if (entityType === 'buckets') {
    const bucket = await db.buckets.get(id);
    if (!bucket || bucket.deleted_at || bucket.archived_at) return;
    if (bucket.bucket_type === 'PERSONAL_SPENDING') {
      throw new Error('Your main Daily Spend bucket cannot be archived.');
    }
    const archived: Bucket = { ...bucket, archived_at: ts, updated_at: ts };
    await db.buckets.put(archived);
    await queueSync('buckets', archived.id, 'UPSERT', archived);
    return;
  }

  if (entityType === 'transactions') {
    const tx = await db.transactions.get(id);
    if (!tx || tx.deleted_at || tx.archived_at) return;
    const archived: Transaction = { ...tx, archived_at: ts, updated_at: ts };
    await db.transactions.put(archived);
    await queueSync('transactions', archived.id, 'UPSERT', archived);
    return;
  }

  if (entityType === 'categories') {
    const cat = await db.categories.get(id);
    if (!cat || cat.deleted_at || cat.archived_at) return;
    const archived: Category = { ...cat, archived_at: ts, updated_at: ts };
    await db.categories.put(archived);
    await queueSync('categories', archived.id, 'UPSERT', archived);
    return;
  }

  if (entityType === 'fixed_obligations') {
    const bill = await db.fixedObligations.get(id);
    if (!bill || bill.deleted_at || bill.archived_at) return;
    const archived: FixedObligation = { ...bill, archived_at: ts, updated_at: ts };
    await db.fixedObligations.put(archived);
    await queueSync('fixed_obligations', archived.id, 'UPSERT', archived);
    return;
  }

  if (entityType === 'debts') {
    const debt = await db.debts.get(id);
    if (!debt || debt.deleted_at || debt.archived_at) return;
    const archived: Debt = { ...debt, archived_at: ts, updated_at: ts };
    await db.debts.put(archived);
    await queueSync('debts', archived.id, 'UPSERT', archived);
  }
}

/**
 * Restore an archived record back to active lists (`archived_at = null`).
 */
export async function unarchiveEntity(
  entityType: ManageableEntityType,
  id: string
): Promise<void> {
  const ts = nowIso();
  const uid = await getActiveUserId();

  if (entityType === 'accounts') {
    await db.transaction('rw', [db.userProfile, db.accounts, db.buckets, db.syncOutbox], async () => {
      const account = await db.accounts.get(id);
      if (!account || account.deleted_at || !account.archived_at) return;
      const restored: Account = { ...account, archived_at: null, updated_at: ts };
      await db.accounts.put(restored);
      await queueSync('accounts', restored.id, 'UPSERT', restored);

      const profile = await getProfileByUid(uid ?? account.user_id);
      if (account.current_balance_cents !== 0 && profile) {
        const personal = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).find((b) => !b.deleted_at && !b.archived_at && b.bucket_type === 'PERSONAL_SPENDING');
        if (personal) {
          const updatedPersonal: Bucket = {
            ...personal,
            current_balance_cents:
              personal.current_balance_cents + account.current_balance_cents,
            updated_at: ts,
          };
          await db.buckets.put(updatedPersonal);
          await queueSync('buckets', updatedPersonal.id, 'UPSERT', updatedPersonal);
        }
      }
    });
    return;
  }

  if (entityType === 'buckets') {
    const bucket = await db.buckets.get(id);
    if (!bucket || bucket.deleted_at || !bucket.archived_at) return;
    const restored: Bucket = { ...bucket, archived_at: null, updated_at: ts };
    await db.buckets.put(restored);
    await queueSync('buckets', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'transactions') {
    const tx = await db.transactions.get(id);
    if (!tx || tx.deleted_at || !tx.archived_at) return;
    const restored: Transaction = { ...tx, archived_at: null, updated_at: ts };
    await db.transactions.put(restored);
    await queueSync('transactions', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'categories') {
    const cat = await db.categories.get(id);
    if (!cat || cat.deleted_at || !cat.archived_at) return;
    const restored: Category = { ...cat, archived_at: null, updated_at: ts };
    await db.categories.put(restored);
    await queueSync('categories', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'fixed_obligations') {
    const bill = await db.fixedObligations.get(id);
    if (!bill || bill.deleted_at || !bill.archived_at) return;
    const restored: FixedObligation = { ...bill, archived_at: null, updated_at: ts };
    await db.fixedObligations.put(restored);
    await queueSync('fixed_obligations', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'debts') {
    const debt = await db.debts.get(id);
    if (!debt || debt.deleted_at || !debt.archived_at) return;
    const restored: Debt = { ...debt, archived_at: null, updated_at: ts };
    await db.debts.put(restored);
    await queueSync('debts', restored.id, 'UPSERT', restored);
  }
}

/**
 * Bulk-archives active transactions older than `olderThanDays` (default 90 days).
 */
export async function archiveOldTransactions(olderThanDays = 90): Promise<number> {
  const uid = await getActiveUserId();
  if (!uid) return 0;

  const cutoffMs = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;
  const ts = nowIso();
  const candidates = (await db.transactions.where('user_id').equals(uid).toArray()).filter(
    (t) => !t.deleted_at && !t.archived_at && Date.parse(t.occurred_at) < cutoffMs
  );

  if (candidates.length === 0) return 0;

  await db.transaction('rw', [db.transactions, db.syncOutbox], async () => {
    for (const tx of candidates) {
      const archived: Transaction = { ...tx, archived_at: ts, updated_at: ts };
      await db.transactions.put(archived);
      await queueSync('transactions', archived.id, 'UPSERT', archived);
    }
  });

  return candidates.length;
}

/**
 * Soft-deletes any manageable entity into the Trash tab (`deleted_at = now`).
 */
export async function softDeleteEntity(
  entityType: ManageableEntityType,
  id: string
): Promise<void> {
  const ts = nowIso();

  if (entityType === 'transactions') {
    await deleteTransaction(id);
    return;
  }
  if (entityType === 'accounts') {
    const acc = await db.accounts.get(id);
    if (!acc || acc.deleted_at) return;
    if (acc.archived_at) {
      const deleted: Account = { ...acc, deleted_at: ts, updated_at: ts };
      await db.accounts.put(deleted);
      await queueSync('accounts', deleted.id, 'DELETE', deleted);
      return;
    }
    await deleteAccount(id);
    return;
  }
  if (entityType === 'categories') {
    await deleteCategory(id);
    return;
  }
  if (entityType === 'buckets') {
    const bucket = await db.buckets.get(id);
    if (!bucket || bucket.deleted_at) return;
    if (bucket.bucket_type === 'PERSONAL_SPENDING') {
      throw new Error('Your main Daily Spend bucket cannot be deleted.');
    }
    const deleted: Bucket = { ...bucket, deleted_at: ts, updated_at: ts };
    await db.buckets.put(deleted);
    await queueSync('buckets', deleted.id, 'DELETE', deleted);
    return;
  }
  if (entityType === 'fixed_obligations') {
    const bill = await db.fixedObligations.get(id);
    if (!bill || bill.deleted_at) return;
    const deleted: FixedObligation = { ...bill, deleted_at: ts, updated_at: ts };
    await db.fixedObligations.put(deleted);
    await queueSync('fixed_obligations', deleted.id, 'DELETE', deleted);
    return;
  }
  if (entityType === 'debts') {
    const debt = await db.debts.get(id);
    if (!debt || debt.deleted_at) return;
    const deleted: Debt = { ...debt, deleted_at: ts, updated_at: ts };
    await db.debts.put(deleted);
    await queueSync('debts', deleted.id, 'DELETE', deleted);
  }
}

/**
 * Restores a soft-deleted record from Trash back to active (or its archived state).
 */
export async function restoreFromTrash(
  entityType: ManageableEntityType,
  id: string
): Promise<void> {
  const ts = nowIso();
  const uid = await getActiveUserId();

  if (entityType === 'accounts') {
    await db.transaction('rw', [db.userProfile, db.accounts, db.buckets, db.syncOutbox], async () => {
      const acc = await db.accounts.get(id);
      if (!acc || !acc.deleted_at) return;
      const restored: Account = {
        ...acc,
        deleted_at: null,
        archived_at: null,
        updated_at: ts,
      };
      await db.accounts.put(restored);
      await queueSync('accounts', restored.id, 'UPSERT', restored);

      const profile = await getProfileByUid(uid ?? acc.user_id);
      if (acc.current_balance_cents !== 0 && profile) {
        const personal = (
          await db.buckets.where('user_id').equals(profile.id).toArray()
        ).find((b) => !b.deleted_at && !b.archived_at && b.bucket_type === 'PERSONAL_SPENDING');
        if (personal) {
          const updatedPersonal: Bucket = {
            ...personal,
            current_balance_cents: personal.current_balance_cents + acc.current_balance_cents,
            updated_at: ts,
          };
          await db.buckets.put(updatedPersonal);
          await queueSync('buckets', updatedPersonal.id, 'UPSERT', updatedPersonal);
        }
      }
    });
    return;
  }

  if (entityType === 'transactions') {
    await db.transaction(
      'rw',
      [db.transactions, db.accounts, db.buckets, db.syncOutbox],
      async () => {
        const tx = await db.transactions.get(id);
        if (!tx || !tx.deleted_at) return;

        // Re-apply balance delta that deleteTransaction() previously reversed
        if (tx.transaction_type === 'EXPENSE') {
          if (tx.account_id) {
            const acc = await db.accounts.get(tx.account_id);
            if (acc && !acc.deleted_at) {
              const updatedAcc: Account = {
                ...acc,
                current_balance_cents: acc.current_balance_cents - tx.amount_cents,
                updated_at: ts,
              };
              await db.accounts.put(updatedAcc);
              await queueSync('accounts', updatedAcc.id, 'UPSERT', updatedAcc);
            }
          }
          if (tx.bucket_id) {
            const bkt = await db.buckets.get(tx.bucket_id);
            if (bkt && !bkt.deleted_at) {
              const updatedBkt: Bucket = {
                ...bkt,
                current_balance_cents: bkt.current_balance_cents - tx.amount_cents,
                updated_at: ts,
              };
              await db.buckets.put(updatedBkt);
              await queueSync('buckets', updatedBkt.id, 'UPSERT', updatedBkt);
            }
          }
        } else if (tx.transaction_type === 'INCOME') {
          if (tx.account_id) {
            const acc = await db.accounts.get(tx.account_id);
            if (acc && !acc.deleted_at) {
              const updatedAcc: Account = {
                ...acc,
                current_balance_cents: acc.current_balance_cents + tx.amount_cents,
                updated_at: ts,
              };
              await db.accounts.put(updatedAcc);
              await queueSync('accounts', updatedAcc.id, 'UPSERT', updatedAcc);
            }
          }
          if (tx.bucket_id) {
            const bkt = await db.buckets.get(tx.bucket_id);
            if (bkt && !bkt.deleted_at) {
              const updatedBkt: Bucket = {
                ...bkt,
                current_balance_cents: bkt.current_balance_cents + tx.amount_cents,
                updated_at: ts,
              };
              await db.buckets.put(updatedBkt);
              await queueSync('buckets', updatedBkt.id, 'UPSERT', updatedBkt);
            }
          }
        }

        const restored: Transaction = {
          ...tx,
          deleted_at: null,
          archived_at: null,
          updated_at: ts,
        };
        await db.transactions.put(restored);
        await queueSync('transactions', restored.id, 'UPSERT', restored);
      }
    );
    return;
  }

  if (entityType === 'buckets') {
    const b = await db.buckets.get(id);
    if (!b || !b.deleted_at) return;
    const restored: Bucket = { ...b, deleted_at: null, archived_at: null, updated_at: ts };
    await db.buckets.put(restored);
    await queueSync('buckets', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'categories') {
    const c = await db.categories.get(id);
    if (!c || !c.deleted_at) return;
    const restored: Category = { ...c, deleted_at: null, archived_at: null, updated_at: ts };
    await db.categories.put(restored);
    await queueSync('categories', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'fixed_obligations') {
    const o = await db.fixedObligations.get(id);
    if (!o || !o.deleted_at) return;
    const restored: FixedObligation = { ...o, deleted_at: null, archived_at: null, updated_at: ts };
    await db.fixedObligations.put(restored);
    await queueSync('fixed_obligations', restored.id, 'UPSERT', restored);
    return;
  }

  if (entityType === 'debts') {
    const d = await db.debts.get(id);
    if (!d || !d.deleted_at) return;
    const restored: Debt = { ...d, deleted_at: null, archived_at: null, updated_at: ts };
    await db.debts.put(restored);
    await queueSync('debts', restored.id, 'UPSERT', restored);
  }
}

/**
 * Permanently removes a single trashed record from local IndexedDB and Neon PostgreSQL.
 * Only items already in Trash (`deleted_at !== null`) may be hard-deleted.
 */
export async function hardDeleteFromTrash(
  entityType: ManageableEntityType,
  id: string
): Promise<void> {
  const session = await db.authSession.get('current');

  // Verify locally that item is actually in Trash before removing
  const tableMap = {
    transactions: db.transactions,
    accounts: db.accounts,
    buckets: db.buckets,
    categories: db.categories,
    fixed_obligations: db.fixedObligations,
    debts: db.debts,
  } as const;

  const table = tableMap[entityType];
  const existing = await table.get(id);
  if (!existing || !existing.deleted_at) {
    throw new Error('Only items inside Trash can be permanently deleted.');
  }

  if (session?.token && isApiConfigured()) {
    try {
      await apiSyncHardDelete(session.token, {
        items: [{ entity_type: entityType, entity_id: id }],
      });
    } catch {
      // Best-effort remote hard delete if offline or item was never pushed remotely
    }
  }

  await table.delete(id);
}

/**
 * Permanently removes ALL items currently in Trash for the active user (local + Neon).
 */
export async function emptyTrash(): Promise<number> {
  const session = await db.authSession.get('current');
  const uid = session?.user_id;
  if (!uid) return 0;

  if (session?.token && isApiConfigured()) {
    try {
      await apiSyncHardDelete(session.token, { empty_trash: true });
    } catch {
      // Best-effort remote purge
    }
  }

  let count = 0;
  await db.transaction(
    'rw',
    [
      db.transactions,
      db.accounts,
      db.buckets,
      db.categories,
      db.fixedObligations,
      db.debts,
    ],
    async () => {
      const tables = [
        db.transactions,
        db.accounts,
        db.buckets,
        db.categories,
        db.fixedObligations,
        db.debts,
      ] as const;

      for (const tbl of tables) {
        const trashed = (await tbl.where('user_id').equals(uid).toArray()).filter((r) =>
          Boolean(r.deleted_at)
        );
        if (trashed.length > 0) {
          count += trashed.length;
          await tbl.bulkDelete(trashed.map((r) => r.id));
        }
      }
    }
  );

  return count;
}
