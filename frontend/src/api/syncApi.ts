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

export interface SyncPullPagination {
  page: number;
  limit: number;
  has_more: boolean;
}

export interface SyncPullResponse {
  server_time: string;
  pagination?: SyncPullPagination;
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
  since?: string | null,
  options: { page?: number; limit?: number; includeTrashed?: boolean } = {}
): Promise<SyncPullResponse> {
  const params = new URLSearchParams();
  if (since) params.set('since', since);
  if (options.page && options.page > 1) params.set('page', String(options.page));
  if (options.limit) params.set('limit', String(options.limit));
  if (options.includeTrashed) params.set('include_trashed', '1');
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<SyncPullResponse>(`/sync/pull${qs}`, {
    method: 'GET',
    token,
  });
}

export interface SyncResetResponse {
  message: string;
  server_time: string;
  user: ApiUser;
}

export async function apiSyncReset(token: string): Promise<SyncResetResponse> {
  return apiRequest<SyncResetResponse>('/sync/reset', {
    method: 'POST',
    token,
  });
}

export interface SyncHardDeleteResponse {
  message: string;
  deleted_count: number;
  skipped: Array<{ entity_id: string; reason: string }>;
  server_time: string;
}

export async function apiSyncHardDelete(
  token: string,
  payload:
    | { empty_trash: true }
    | { items: Array<{ entity_type: string; entity_id: string }> }
): Promise<SyncHardDeleteResponse> {
  return apiRequest<SyncHardDeleteResponse>('/sync/hard-delete', {
    method: 'POST',
    token,
    body: payload as Record<string, unknown>,
  });
}
