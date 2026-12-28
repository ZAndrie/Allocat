export type AllowanceCycle =
  | 'DAILY'
  | 'WEEKLY'
  | 'BIWEEKLY'
  | 'MONTHLY'
  | 'IRREGULAR';

export type RolloverMode = 'SPREAD_REMAINING' | 'CARRY_TOMORROW';

export type AccountType = 'CASH' | 'EWALLET' | 'BANK';

export type BucketType =
  | 'PERSONAL_SPENDING'
  | 'SAVINGS_GOAL'
  | 'DEBT_PAYOFF'
  | 'SHARED_POT';

export type CategoryDomain =
  | 'CAMPUS_ESSENTIALS'
  | 'ACADEMIC_COSTS'
  | 'PERSONAL_DISCRETIONARY';

export type FinancialNature =
  | 'ESSENTIAL'
  | 'DISCRETIONARY'
  | 'ACADEMIC'
  | 'OBLIGATION'
  | 'CONTINGENCY';

export type TransactionType =
  | 'INCOME'
  | 'EXPENSE'
  | 'BUCKET_TRANSFER'
  | 'ACCOUNT_TRANSFER'
  | 'SWEEP';

export type InflowType =
  | 'ALLOWANCE'
  | 'EXTRA_INCOME'
  | 'DEBT_RECEIVED'
  | 'SHARED_COLLECTION';

export type SplitTriggerType = 'ON_ALLOWANCE_LOGGED' | 'SCHEDULED_DAILY';

export type SplitType = 'FIXED_AMOUNT' | 'PERCENTAGE';

export type ObligationRecurrence = 'ONCE' | 'WEEKLY' | 'MONTHLY';

export type DebtDirection = 'OWED_BY_ME' | 'OWED_TO_ME';

export type DebtStatus = 'ACTIVE' | 'SETTLED';

export type StreakType = 'UNDER_BUDGET_DAYS' | 'NO_SPEND_DAYS';

export type ContributorStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface SyncTimestamps {
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type CurrencyCode = 'PHP' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'SGD' | 'AUD';

export type ColorThemeId =
  | 'charcoal-emerald'
  | 'navy-sage'
  | 'forest-ivory'
  | 'midnight-dark';

export interface ColorThemeOption {
  id: ColorThemeId;
  name: string;
  description: string;
  primary: string;
  accent: string;
  canvas: string;
  surface: string;
  isDark?: boolean;
}

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'charcoal-emerald',
    name: 'Charcoal & Emerald',
    description: 'Crisp white ledger with charcoal ink and emerald accents',
    primary: '#18181B',
    accent: '#10B981',
    canvas: '#F4F4F5',
    surface: '#FFFFFF',
  },
  {
    id: 'navy-sage',
    name: 'Deep Navy & Sage',
    description: 'Calm off-white paper with deep navy headers and sage green',
    primary: '#1E3A5F',
    accent: '#2E8B57',
    canvas: '#F1F5F9',
    surface: '#FFFFFF',
  },
  {
    id: 'forest-ivory',
    name: 'Forest & Ivory',
    description: 'Warm ivory paper with banknote forest green and muted gold',
    primary: '#14532D',
    accent: '#B48A3B',
    canvas: '#F7F5EE',
    surface: '#FFFFFF',
  },
  {
    id: 'midnight-dark',
    name: 'Midnight Slate',
    description: 'Low-glare dark charcoal workspace with soft emerald highlights',
    primary: '#27272A',
    accent: '#34D399',
    canvas: '#09090B',
    surface: '#18181B',
    isDark: true,
  },
];

export type TrackerPresetId =
  | 'GENERAL'
  | 'PROFESSIONAL'
  | 'FREELANCER'
  | 'STUDENT'
  | 'MINIMAL';

export interface TrackerModulesConfig {
  showQuickLog: boolean;
  showStreaks: boolean;
  showPocketSweep: boolean;
  showSharedPots: boolean;
  showDebtLedger: boolean;
  showSpendingRadar: boolean;
  showAnalytics: boolean;
  showPlan: boolean;
}

export const DEFAULT_TRACKER_MODULES: TrackerModulesConfig = {
  showQuickLog: true,
  showStreaks: true,
  showPocketSweep: true,
  showSharedPots: true,
  showDebtLedger: true,
  showSpendingRadar: true,
  showAnalytics: true,
  showPlan: true,
};

export interface UserProfile {
  id: string;
  display_name: string;
  currency_code: CurrencyCode;
  tracker_preset?: TrackerPresetId;
  color_theme?: ColorThemeId;
  savings_target_percent?: number; // Default 20
  enabled_modules?: TrackerModulesConfig;
  allowance_cycle: AllowanceCycle;
  next_allowance_date: string; // YYYY-MM-DD
  rollover_mode: RolloverMode;
  essential_daily_floor_cents: number;
  sweep_prompt_hour: number;
  default_sweep_bucket_id: string | null;
  simple_wallet_mode: boolean;
  cycle_base_daily_cents: number | null; // Used when rollover_mode === 'CARRY_TOMORROW'
  yesterday_rollover_cents: number; // Unswept surplus carried into today in CARRY_TOMORROW mode
  last_rollover_date: string | null; // YYYY-MM-DD of last processed day rollover
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Account extends SyncTimestamps {
  id: string;
  user_id: string;
  name: string;
  account_type: AccountType;
  current_balance_cents: number;
  is_default: boolean;
  sort_order: number;
}

export interface Bucket extends SyncTimestamps {
  id: string;
  user_id: string;
  name: string;
  bucket_type: BucketType;
  current_balance_cents: number;
  target_amount_cents: number | null;
  target_date: string | null;
  is_locked: boolean;
  icon: string;
  color: string;
  share_token: string | null;
}

export interface Category extends SyncTimestamps {
  id: string;
  user_id: string;
  domain: CategoryDomain;
  name: string;
  financial_nature: FinancialNature;
  icon: string;
  color: string;
  is_system: boolean;
  sort_order: number;
}

export interface Transaction extends SyncTimestamps {
  id: string;
  user_id: string;
  transfer_group_id: string | null;
  transaction_type: TransactionType;
  inflow_type: InflowType | null;
  amount_cents: number; // Always > 0
  account_id: string | null;
  destination_account_id: string | null;
  bucket_id: string | null;
  destination_bucket_id: string | null;
  category_id: string | null;
  debt_id: string | null;
  is_shared_pot: boolean;
  note: string | null;
  receipt_local_id: string | null;
  receipt_remote_url: string | null;
  occurred_at: string; // ISO timestamp
}

export interface SplitRule extends SyncTimestamps {
  id: string;
  user_id: string;
  rule_name: string;
  trigger_type: SplitTriggerType;
  split_type: SplitType;
  /** Centavos if FIXED_AMOUNT; basis points (1500 = 15.00%) if PERCENTAGE */
  allocation_value: number;
  destination_bucket_id: string;
  linked_debt_id: string | null;
  priority_order: number;
  is_active: boolean;
}

export interface QuickLogPreset extends SyncTimestamps {
  id: string;
  user_id: string;
  label: string;
  amount_cents: number;
  category_id: string;
  default_account_id: string | null;
  default_bucket_id: string;
  icon: string;
  sort_order: number;
}

export interface FixedObligation extends SyncTimestamps {
  id: string;
  user_id: string;
  title: string;
  amount_cents: number;
  due_date: string; // YYYY-MM-DD
  recurrence: ObligationRecurrence;
  category_id: string | null;
  is_paid: boolean;
  paid_transaction_id: string | null;
}

export interface Debt extends SyncTimestamps {
  id: string;
  user_id: string;
  direction: DebtDirection;
  counterparty_name: string;
  principal_cents: number;
  remaining_cents: number;
  target_due_date: string | null;
  linked_bucket_id: string | null;
  note: string | null;
  status: DebtStatus;
}

export interface Streak extends SyncTimestamps {
  id: string;
  user_id: string;
  streak_type: StreakType;
  current_streak: number;
  highest_streak: number;
  total_swept_cents: number;
  last_evaluation_date: string | null;
}

export interface DailySnapshot extends SyncTimestamps {
  id: string;
  user_id: string;
  snapshot_date: string; // YYYY-MM-DD
  ceiling_cents: number;
  spent_cents: number;
  swept_cents: number;
  rollover_out_cents: number;
  was_under_budget: boolean;
}

export interface SharedPotContributor extends SyncTimestamps {
  id: string;
  bucket_id: string;
  member_name: string;
  expected_cents: number;
  paid_cents: number;
  status: ContributorStatus;
}

export interface SyncOutboxItem {
  seq?: number;
  entity_type: string;
  entity_id: string;
  operation: 'UPSERT' | 'DELETE';
  payload_json: string;
  created_at: string;
  synced_at: string | null;
}
