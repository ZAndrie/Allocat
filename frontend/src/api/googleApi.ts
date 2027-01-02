import { apiRequest } from './client';
import type { ApiAuthResponse, ApiUser } from './authApi';

export const GOOGLE_AUTH_SCOPES = 'openid email profile';
export const GOOGLE_SYNC_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/calendar.events',
].join(' ');

export interface GoogleSyncStatus {
  configured: boolean;
  google_linked: boolean;
  google_email: string | null;
  avatar_url: string | null;
  has_password: boolean;
  services_connected: boolean;
  permissions: {
    drive: boolean;
    sheets: boolean;
    calendar: boolean;
  };
  drive_file_id: string | null;
  drive_url: string | null;
  sheet_id: string | null;
  sheet_url: string | null;
  last_synced_at: string | null;
}

export interface GoogleDriveSyncResult {
  file_id: string;
  file_name: string;
  web_view_link: string;
  synced_at: string;
}

export interface GoogleSheetsSyncResult {
  spreadsheet_id: string;
  spreadsheet_url: string;
  rows_written: number;
  synced_at: string;
}

export interface GoogleCalendarSyncResult {
  synced_count: number;
  synced_at: string;
}

interface GoogleCodeClient {
  requestCode: () => void;
}

interface GoogleAccountsOAuth2 {
  initCodeClient: (config: {
    client_id: string;
    scope: string;
    ux_mode: 'popup';
    select_account?: boolean;
    callback: (response: { code?: string; error?: string; error_description?: string }) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleCodeClient;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let gsiScriptPromise: Promise<void> | null = null;

export function getGoogleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
}

export function isGoogleClientConfigured(): boolean {
  return getGoogleClientId().length > 0;
}

/**
 * Quietly preloads Google's official Identity Services script on /login and /register
 * so the Google popup opens immediately on click. Does not auto-prompt or access cookies.
 */
export function preloadGoogleIdentityScript(): void {
  if (!isGoogleClientConfigured()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  void loadGoogleIdentityScript().catch(() => {
    // Silent: email/password sign-in remains unaffected if Google CDN is unreachable
  });
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In requires a browser environment.'));
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener(
          'error',
          () => {
            gsiScriptPromise = null;
            reject(new Error('Could not load Google Sign-In script. Check your internet connection.'));
          },
          { once: true }
        );
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gsiScriptPromise = null;
        reject(new Error('Could not load Google Sign-In script. Check your internet connection.'));
      };
      document.head.appendChild(script);
    });
  }

  return gsiScriptPromise;
}

/**
 * Opens Google's official OAuth2 popup (`ux_mode: 'popup'`, `redirect_uri: 'postmessage'`)
 * and resolves with a one-time authorization code verified by the Laravel backend.
 */
export async function requestGoogleAuthCode(scope: string): Promise<string> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error(
      'Google Sign-In is temporarily unavailable. Please refresh the page or sign in with your email and password.'
    );
  }

  await loadGoogleIdentityScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Sign-In failed to initialize. Please refresh and try again.');
  }

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initCodeClient({
      client_id: clientId,
      scope,
      ux_mode: 'popup',
      select_account: true,
      callback: (response) => {
        if (response.error) {
          if (response.error === 'access_denied') {
            reject(new Error('Google sign-in was cancelled.'));
            return;
          }
          reject(new Error(response.error_description || 'Google authorization failed.'));
          return;
        }
        if (!response.code) {
          reject(new Error('Google did not return an authorization code.'));
          return;
        }
        resolve(response.code);
      },
      error_callback: (err) => {
        if (err.type === 'popup_closed') {
          reject(new Error('Google popup was closed before completing sign-in.'));
          return;
        }
        if (err.type === 'popup_failed_to_open') {
          reject(new Error('Please allow popups for Allocat to continue with Google.'));
          return;
        }
        reject(new Error(err.message || 'Could not open Google sign-in popup.'));
      },
    });

    client.requestCode();
  });
}

export async function apiGoogleAuthenticate(
  code: string,
  options?: { acceptedTerms?: boolean; termsVersion?: string; deviceName?: string }
): Promise<ApiAuthResponse & { is_new_user: boolean }> {
  return apiRequest<ApiAuthResponse & { is_new_user: boolean }>('/auth/google', {
    method: 'POST',
    body: {
      code,
      device_name: options?.deviceName || 'allocat-web',
      ...(options?.acceptedTerms ? { accepted_terms: true } : {}),
      ...(options?.termsVersion ? { terms_version: options.termsVersion } : {}),
    },
  });
}

export async function apiGoogleStatus(token: string): Promise<GoogleSyncStatus> {
  return apiRequest<GoogleSyncStatus>('/google/status', {
    method: 'GET',
    token,
  });
}

export async function apiGoogleConnect(
  token: string,
  code: string
): Promise<{ message: string; status: GoogleSyncStatus; user: ApiUser }> {
  return apiRequest<{ message: string; status: GoogleSyncStatus; user: ApiUser }>(
    '/google/connect',
    {
      method: 'POST',
      token,
      body: { code },
    }
  );
}

export async function apiGoogleDisconnect(
  token: string,
  unlinkAuth = false
): Promise<{ message: string; status: GoogleSyncStatus; user: ApiUser }> {
  return apiRequest<{ message: string; status: GoogleSyncStatus; user: ApiUser }>(
    '/google/disconnect',
    {
      method: 'POST',
      token,
      body: { unlink_auth: unlinkAuth },
    }
  );
}

export async function apiGoogleSyncDrive(
  token: string
): Promise<{ message: string; drive: GoogleDriveSyncResult; status: GoogleSyncStatus }> {
  return apiRequest('/google/sync/drive', {
    method: 'POST',
    token,
  });
}

export async function apiGoogleSyncSheets(
  token: string
): Promise<{ message: string; sheets: GoogleSheetsSyncResult; status: GoogleSyncStatus }> {
  return apiRequest('/google/sync/sheets', {
    method: 'POST',
    token,
  });
}

export async function apiGoogleSyncCalendar(
  token: string
): Promise<{ message: string; calendar: GoogleCalendarSyncResult; status: GoogleSyncStatus }> {
  return apiRequest('/google/sync/calendar', {
    method: 'POST',
    token,
  });
}

export async function apiGoogleSyncAll(token: string): Promise<{
  message: string;
  results: {
    drive?: GoogleDriveSyncResult;
    sheets?: GoogleSheetsSyncResult;
    calendar?: GoogleCalendarSyncResult;
  };
  errors: Record<string, string>;
  status: GoogleSyncStatus;
}> {
  return apiRequest('/google/sync/all', {
    method: 'POST',
    token,
  });
}
