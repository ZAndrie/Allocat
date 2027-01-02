import { apiRequest } from './client';
import type { SystemNoticeDto } from './adminApi';
import type { TrackerModulesConfig } from '../core';

export interface ApiUser {
  id: string;
  email: string;
  first_name: string;
  middle_initial: string;
  last_name: string;
  display_name: string;
  contact_number: string;
  google_linked?: boolean;
  google_email?: string | null;
  avatar_url?: string | null;
  auth_provider?: string;
  has_password?: boolean;
  google_last_synced_at?: string | null;
  is_demo: boolean;
  is_admin?: boolean;
  email_verified?: boolean;
  email_verified_at?: string | null;
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  currency_code: string;
  tracker_preset: string;
  color_theme: string;
  savings_target_percent: number;
  enabled_modules: TrackerModulesConfig | null;
  allowance_cycle: string;
  next_allowance_date: string | null;
  rollover_mode: string;
  essential_daily_floor_cents: number;
  sweep_prompt_hour: number;
  default_sweep_bucket_id: string | null;
  simple_wallet_mode: boolean;
  cycle_base_daily_cents: number | null;
  yesterday_rollover_cents: number;
  last_rollover_date: string | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApiAuthResponse {
  token: string;
  user: ApiUser;
}

export interface ApiRegisterResponse {
  token: string | null;
  user: ApiUser;
  message?: string;
}

export async function apiRegister(input: {
  lastName: string;
  firstName: string;
  middleInitial?: string;
  email: string;
  contactNumber: string;
  password: string;
  passwordConfirmation: string;
  acceptedTerms: boolean;
  termsVersion?: string;
  autoLogin?: boolean;
  deviceName?: string;
}): Promise<ApiRegisterResponse> {
  return apiRequest<ApiRegisterResponse>('/auth/register', {
    method: 'POST',
    body: {
      last_name: input.lastName,
      first_name: input.firstName,
      middle_initial: input.middleInitial ?? '',
      email: input.email,
      contact_number: input.contactNumber,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
      accepted_terms: input.acceptedTerms,
      terms_version: input.termsVersion,
      auto_login: input.autoLogin ?? true,
      device_name: input.deviceName || 'allocat-web',
    },
  });
}

export async function apiLogin(input: {
  email: string;
  password: string;
  deviceName?: string;
}): Promise<ApiAuthResponse> {
  return apiRequest<ApiAuthResponse>('/auth/login', {
    method: 'POST',
    body: {
      email: input.email,
      password: input.password,
      device_name: input.deviceName || 'allocat-web',
    },
  });
}

export async function apiMe(
  token: string
): Promise<{ user: ApiUser; system_notice?: SystemNoticeDto }> {
  return apiRequest<{ user: ApiUser; system_notice?: SystemNoticeDto }>('/auth/me', {
    method: 'GET',
    token,
  });
}

export async function apiUpdateProfile(
  token: string,
  patch: Record<string, unknown>
): Promise<{ user: ApiUser }> {
  return apiRequest<{ user: ApiUser }>('/auth/profile', {
    method: 'PATCH',
    token,
    body: patch,
  });
}

export async function apiChangePassword(
  token: string,
  input: {
    currentPassword: string;
    password: string;
    passwordConfirmation: string;
  }
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/password', {
    method: 'PUT',
    token,
    body: {
      current_password: input.currentPassword,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    },
  });
}

export async function apiDeleteAccount(
  token: string,
  password: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/account', {
    method: 'DELETE',
    token,
    body: { password },
  });
}

export async function apiLogout(token: string): Promise<void> {
  await apiRequest<{ message: string }>('/auth/logout', {
    method: 'POST',
    token,
  });
}

export async function apiForgotPassword(email: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export async function apiResetPassword(input: {
  email: string;
  token: string;
  password: string;
  passwordConfirmation: string;
}): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: {
      email: input.email,
      token: input.token,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    },
  });
}

export async function apiSendVerificationEmail(
  token: string
): Promise<{ message: string; email_verified: boolean }> {
  return apiRequest<{ message: string; email_verified: boolean }>(
    '/auth/email/verification-notification',
    {
      method: 'POST',
      token,
    }
  );
}

export async function apiVerifyEmail(input: {
  id: string;
  hash: string;
  expires: number;
  signature: string;
}): Promise<{ message: string; user: ApiUser }> {
  return apiRequest<{ message: string; user: ApiUser }>('/auth/email/verify', {
    method: 'POST',
    body: input,
  });
}
