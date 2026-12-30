import { apiRequest } from './client';

export interface ActiveSessionItem {
  id: number;
  name: string;
  is_current: boolean;
  last_used_at: string | null;
  created_at: string | null;
}

export interface SecurityActivityItem {
  id: string;
  event_type: string;
  label: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
}

export async function apiFetchSecuritySessions(
  token: string
): Promise<{ sessions: ActiveSessionItem[] }> {
  return apiRequest<{ sessions: ActiveSessionItem[] }>('/security/sessions', {
    method: 'GET',
    token,
  });
}

export async function apiRevokeSecuritySession(
  token: string,
  sessionId: number
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/security/sessions/${sessionId}`, {
    method: 'DELETE',
    token,
  });
}

export async function apiRevokeOtherSessions(
  token: string
): Promise<{ revoked_count: number; message: string }> {
  return apiRequest<{ revoked_count: number; message: string }>(
    '/security/sessions/revoke-others',
    {
      method: 'POST',
      token,
    }
  );
}

export async function apiFetchSecurityActivity(
  token: string
): Promise<{ events: SecurityActivityItem[] }> {
  return apiRequest<{ events: SecurityActivityItem[] }>('/security/activity', {
    method: 'GET',
    token,
  });
}
