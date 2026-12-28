import { apiRequest } from './client';
import type { ApiUser } from './authApi';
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
  Transaction,
  UserProfile,
} from '../core';

export interface SyncMutationDto {
  seq?: number;
  entity_type: string;
  entity_id: string;
  operation: 'UPSERT' | 'DELETE';
  payload: Record<string, unknown>;
}

export interface SyncPushResponse {
  accepted_seqs: number[];
  accepted_ids: string[];
  rejected: Array<{ seq: number | null; entity_id: string; reason: string }>;
  server_time: string;
}

export interface SyncPullResponse {
  server_time: string;
  user_profile: UserProfile;
  user: ApiUser;
  accounts: Account[];
  buckets: Bucket[];
  categories: Category[];
  transactions: Transaction[];
  split_rules: SplitRule[];
  quick_log_presets: QuickLogPreset[];
  fixed_obligations: FixedObligation[];
  debts: Debt[];
  streaks: Streak[];
  daily_snapshots: DailySnapshot[];
  shared_pot_contributors: SharedPotContributor[];
}

export async function apiSyncPush(
  token: string,
  mutations: SyncMutationDto[]
): Promise<SyncPushResponse> {
  return apiRequest<SyncPushResponse>('/sync/push', {
    method: 'POST',
    token,
    body: { mutations },
  });
}

export async function apiSyncPull(
  token: string,
  since?: string | null
): Promise<SyncPullResponse> {
  const qs = since ? `?since=${encodeURIComponent(since)}` : '';
  return apiRequest<SyncPullResponse>(`/sync/pull${qs}`, {
    method: 'GET',
    token,
  });
}
