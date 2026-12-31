import { apiRequest } from './client';

export interface SystemNoticeDto {
  enabled: boolean;
  message: string;
  tone: 'info' | 'warning';
  updated_at: string | null;
}

export interface AdminOverviewResponse {
  metrics: {
    total_users: number;
    new_users_today: number;
    new_users_7d: number;
    active_users_7d: number;
    suspended_users: number;
    google_linked_users: number;
    active_sessions: number;
    total_transactions: number;
    total_wallets: number;
    total_buckets: number;
    failed_logins_24h: number;
    lockouts_24h: number;
    unresolved_errors?: number;
    errors_24h?: number;
  };
  health: {
    db_status: 'ok' | 'degraded';
    db_driver: string;
    db_latency_ms: number;
    app_env: string;
    server_time: string;
    receipt_storage?: {
      disk: string;
      persistent: boolean;
      configured: boolean;
      provider_label: string;
    };
    mail_driver?: string;
    mail_configured?: boolean;
    alert_webhook_configured?: boolean;
  };
  system_notice: SystemNoticeDto;
}

export interface AdminSystemErrorItem {
  id: number;
  source: 'backend' | 'frontend' | string;
  level: string;
  exception_class: string;
  message: string;
  location: string | null;
  route: string | null;
  method: string | null;
  occurrences: number;
  first_seen_at: string | null;
  last_seen_at: string | null;
  resolved_at: string | null;
}

export interface AdminUserItem {
  id: string;
  display_name: string;
  email: string;
  auth_provider: string;
  google_linked: boolean;
  onboarding_completed: boolean;
  is_admin: boolean;
  suspended_at: string | null;
  suspended_reason: string | null;
  accounts_count: number;
  transactions_count: number;
  active_sessions_count: number;
  last_active_at: string | null;
  created_at: string | null;
}

export interface AdminSecurityLogItem {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  event_type: string;
  label: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
}

export interface AdminActionItem {
  id: string;
  admin_name: string;
  admin_email: string | null;
  action_type: string;
  target_email: string | null;
  summary: string;
  reason: string | null;
  ip_address: string | null;
  created_at: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export async function apiAdminOverview(token: string): Promise<AdminOverviewResponse> {
  return apiRequest<AdminOverviewResponse>('/admin/overview', { method: 'GET', token });
}

export async function apiAdminUsers(
  token: string,
  params: { search?: string; status?: string; page?: number; perPage?: number } = {}
): Promise<PaginatedResponse<AdminUserItem>> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.perPage) qs.set('per_page', String(params.perPage));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<PaginatedResponse<AdminUserItem>>(`/admin/users${suffix}`, {
    method: 'GET',
    token,
  });
}

export async function apiAdminSuspendUser(
  token: string,
  userId: string,
  reason?: string
): Promise<{ message: string; revoked_sessions: number }> {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}/suspend`, {
    method: 'POST',
    token,
    body: { reason: reason ?? '' },
  });
}

export async function apiAdminReactivateUser(
  token: string,
  userId: string
): Promise<{ message: string }> {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}/reactivate`, {
    method: 'POST',
    token,
  });
}

export async function apiAdminRevokeUserSessions(
  token: string,
  userId: string
): Promise<{ message: string; revoked_count: number }> {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}/revoke-sessions`, {
    method: 'POST',
    token,
  });
}

export async function apiAdminUnlockUserLogin(
  token: string,
  userId: string
): Promise<{ message: string }> {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}/unlock-login`, {
    method: 'POST',
    token,
  });
}

export async function apiAdminDeleteUser(
  token: string,
  userId: string,
  confirmEmail: string,
  reason?: string
): Promise<{ message: string }> {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    token,
    body: { confirm_email: confirmEmail, reason: reason ?? '' },
  });
}

export async function apiAdminSecurityLogs(
  token: string,
  params: { search?: string; eventType?: string; page?: number } = {}
): Promise<PaginatedResponse<AdminSecurityLogItem>> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.eventType && params.eventType !== 'all') qs.set('event_type', params.eventType);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<PaginatedResponse<AdminSecurityLogItem>>(`/admin/security-logs${suffix}`, {
    method: 'GET',
    token,
  });
}

export async function apiAdminActions(
  token: string,
  page = 1
): Promise<PaginatedResponse<AdminActionItem>> {
  const suffix = page > 1 ? `?page=${page}` : '';
  return apiRequest<PaginatedResponse<AdminActionItem>>(`/admin/actions${suffix}`, {
    method: 'GET',
    token,
  });
}

export async function apiAdminUpdateBanner(
  token: string,
  input: { enabled: boolean; message: string; tone: 'info' | 'warning' }
): Promise<{ message: string; system_notice: SystemNoticeDto }> {
  return apiRequest('/admin/system/banner', {
    method: 'PUT',
    token,
    body: input,
  });
}

export async function apiAdminPruneMaintenance(
  token: string,
  olderThanDays = 90
): Promise<{ message: string; pruned_tokens: number; pruned_events: number }> {
  return apiRequest('/admin/system/prune', {
    method: 'POST',
    token,
    body: { older_than_days: olderThanDays },
  });
}

export async function apiAdminErrors(
  token: string,
  status: 'unresolved' | 'resolved' | 'all' = 'unresolved',
  page = 1
): Promise<PaginatedResponse<AdminSystemErrorItem>> {
  const qs = new URLSearchParams({ status });
  if (page > 1) qs.set('page', String(page));
  return apiRequest<PaginatedResponse<AdminSystemErrorItem>>(`/admin/errors?${qs.toString()}`, {
    method: 'GET',
    token,
  });
}

export async function apiAdminResolveError(
  token: string,
  errorId: number
): Promise<{ message: string }> {
  return apiRequest(`/admin/errors/${errorId}/resolve`, {
    method: 'POST',
    token,
  });
}
