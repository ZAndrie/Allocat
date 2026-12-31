import Dexie, { type EntityTable } from 'dexie';
import type {
  Account,
  Bucket,
  Category,
  DailySnapshot,
  Debt,
  FixedObligation,
  QuickLogPreset,
  SharedPotContributor,
  SplitRule,
  Streak,
  SyncOutboxItem,
  Transaction,
  UserProfile,
} from '../core';

export interface ReceiptBlobRecord {
  id: string;
  data_url: string;
  mime_type: string;
  created_at: string;
}

export interface AuthAccountRecord {
  id: string; // UUID — matches UserProfile.id and user_id across all tables
  email: string; // Lowercased unique email used to sign in
  first_name?: string;
  middle_initial?: string; // Optional middle initial
  last_name?: string;
  contact_number?: string;
  display_name: string;
  google_linked?: boolean;
  google_email?: string | null;
  avatar_url?: string | null;
  has_password?: boolean;
  password_hash: string; // PBKDF2-SHA256 hash
  is_demo: boolean;
  is_admin?: boolean;
  email_verified?: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionRecord {
  key: 'current';
  user_id: string;
  email: string;
  token?: string | null; // Laravel Sanctum Bearer token (null in pure offline mode)
  last_synced_at?: string | null; // UTC ISO cursor from last /api/v1/sync/pull
  signed_in_at: string;
}

export class AllocatDB extends Dexie {
  authAccounts!: EntityTable<AuthAccountRecord, 'id'>;
  authSession!: EntityTable<AuthSessionRecord, 'key'>;
  userProfile!: EntityTable<UserProfile, 'id'>;
  accounts!: EntityTable<Account, 'id'>;
  buckets!: EntityTable<Bucket, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  splitRules!: EntityTable<SplitRule, 'id'>;
  quickLogPresets!: EntityTable<QuickLogPreset, 'id'>;
  fixedObligations!: EntityTable<FixedObligation, 'id'>;
  debts!: EntityTable<Debt, 'id'>;
  streaks!: EntityTable<Streak, 'id'>;
  dailySnapshots!: EntityTable<DailySnapshot, 'id'>;
  sharedPotContributors!: EntityTable<SharedPotContributor, 'id'>;
  syncOutbox!: EntityTable<SyncOutboxItem, 'seq'>;
  receiptBlobs!: EntityTable<ReceiptBlobRecord, 'id'>;

  constructor() {
    super('AllocatDB');

    this.version(1).stores({
      userProfile: 'id, updated_at',
      accounts: 'id, user_id, sort_order, deleted_at, updated_at',
      buckets: 'id, user_id, bucket_type, is_locked, deleted_at, updated_at',
      categories: 'id, user_id, domain, sort_order, deleted_at',
      transactions:
        'id, user_id, transfer_group_id, transaction_type, account_id, bucket_id, category_id, is_shared_pot, occurred_at, deleted_at, updated_at',
      splitRules: 'id, user_id, priority_order, is_active, deleted_at',
      quickLogPresets: 'id, user_id, sort_order, deleted_at',
      fixedObligations: 'id, user_id, due_date, is_paid, deleted_at',
      debts: 'id, user_id, direction, status, target_due_date, deleted_at',
      streaks: 'id, user_id, streak_type, deleted_at',
      dailySnapshots: 'id, user_id, snapshot_date, deleted_at',
      sharedPotContributors: 'id, bucket_id, status, deleted_at',
      syncOutbox: '++seq, entity_type, entity_id, synced_at',
    });

    this.version(2).stores({
      receiptBlobs: 'id, created_at',
    });

    this.version(3).stores({
      authAccounts: 'id, &email, created_at',
      authSession: 'key',
    });
  }
}

export const db = new AllocatDB();
