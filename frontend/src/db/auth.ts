import {
  ApiHttpError,
  ApiNetworkError,
  apiChangePassword,
  apiDeleteAccount,
  apiGoogleAuthenticate,
  apiLogin,
  apiLogout,
  apiMe,
  apiRegister,
  apiUpdateProfile,
  isApiConfigured,
  type ApiUser,
} from '../api';
import {
  DEFAULT_TRACKER_MODULES,
  type AllowanceCycle,
  type ColorThemeId,
  type CurrencyCode,
  type RolloverMode,
  type TrackerPresetId,
  type UserProfile,
} from '../core';
import { db, type AuthAccountRecord, type AuthSessionRecord } from './database';
import { newId } from './repository';
import { syncNow } from './sync';

export const LAST_ACTIVITY_STORAGE_KEY = 'allocat_last_activity_at';
export const TAB_SESSION_USER_KEY = 'allocat_tab_session_user';
export const TAB_ALIVE_AT_KEY = 'allocat_tab_alive_at';
export const SESSION_CHANNEL_NAME = 'allocat_session_channel';
export const LOGOUT_BROADCAST_STORAGE_KEY = 'allocat_session_logout_at';
export const SYSTEM_NOTICE_STORAGE_KEY = 'allocat_system_notice';

const IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
const MAX_RELOAD_GAP_MS = 20_000; // Allows normal F5/chunk reloads while catching PC shutdown / Chrome tab restore
const TAB_PING_TIMEOUT_MS = 150;

export type SessionBootStatus = 'none' | 'kept' | 'expired_exit' | 'expired_idle';

let bootEnforcementPromise: Promise<SessionBootStatus> | null = null;

/**
 * Returns true when running inside an installed standalone PWA (phone/tablet/desktop app)
 * rather than a regular (potentially shared) browser tab.
 */
export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches === true ||
    nav.standalone === true
  );
}

/**
 * Returns true on personal touch mobile/tablet devices (Android phones & tablets, iPhone, iPad).
 */
export function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  if (nav.userAgentData?.mobile === true) return true;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh in userAgent with multi-touch screen
  if (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua)) return true;
  return false;
}

/**
 * Personal phone, tablet, and installed PWA app sessions stay signed in until
 * the user explicitly taps Log out (unlike desktop PC web browsers which
 * auto-logout after 10 minutes of inactivity or closing the browser).
 */
export function isPersistentDevice(): boolean {
  return isStandalonePwa() || isMobileOrTabletDevice();
}

export function getClientDeviceName(): string {
  if (isStandalonePwa()) return 'allocat-app';
  if (isMobileOrTabletDevice()) return 'allocat-mobile';
  return 'allocat-web';
}

export function touchSessionActivity(ts = Date.now()): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(ts));
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function clearSessionActivity(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function markTabSessionActive(userId: string, ts = Date.now()): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(TAB_SESSION_USER_KEY, userId);
      sessionStorage.setItem(TAB_ALIVE_AT_KEY, String(ts));
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
  touchSessionActivity(ts);
}

export function touchTabAlive(ts = Date.now()): void {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(TAB_SESSION_USER_KEY)) {
      sessionStorage.setItem(TAB_ALIVE_AT_KEY, String(ts));
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function clearTabSessionMarkers(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TAB_SESSION_USER_KEY);
      sessionStorage.removeItem(TAB_ALIVE_AT_KEY);
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

function broadcastSessionLogout(userId?: string): void {
  const payload = { type: 'SESSION_LOGOUT', userId: userId ?? null, at: Date.now() };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
      channel.postMessage(payload);
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOGOUT_BROADCAST_STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

/**
 * Checks whether another currently open Allocat tab holds an active session
 * for the same user (so opening a second tab does not log out the first tab).
 */
function queryOtherOpenTabsForSession(expectedUserId: string): Promise<boolean> {
  if (typeof BroadcastChannel === 'undefined') {
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let channel: BroadcastChannel | null = null;

    const finish = (alive: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        channel?.close();
      } catch {
        // Ignore close errors
      }
      resolve(alive);
    };

    const timer = window.setTimeout(() => finish(false), TAB_PING_TIMEOUT_MS);

    try {
      channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as
          | { type?: string; requestId?: string; userId?: string }
          | undefined;
        if (
          data?.type === 'SESSION_ALIVE' &&
          data.requestId === requestId &&
          data.userId === expectedUserId
        ) {
          finish(true);
        }
      };
      channel.postMessage({ type: 'SESSION_PING', requestId });
    } catch {
      finish(false);
    }
  });
}

/**
 * Runs once on document boot before any workspace route renders.
 * Automatically ends the session if:
 * 1. The user was idle for >= 10 minutes, OR
 * 2. The website/browser was closed or the PC was shut down (no active tab marker,
 *    or stale restored tab > 20s old with no other live Allocat tab open).
 * Normal in-tab refreshes (F5 / stale-chunk reload) stay logged in seamlessly.
 */
export function enforceBrowserSessionOnBoot(): Promise<SessionBootStatus> {
  if (!bootEnforcementPromise) {
    bootEnforcementPromise = (async (): Promise<SessionBootStatus> => {
      const session = await db.authSession.get('current');
      if (!session) {
        clearTabSessionMarkers();
        return 'none';
      }

      const now = Date.now();

      // Personal phones, tablets, and installed PWA apps stay signed in across app closes
      // and idle periods until the user explicitly logs out.
      if (isPersistentDevice()) {
        markTabSessionActive(session.user_id, now);
        return 'kept';
      }

      // 1. Check 10-minute idle expiry across browser restarts / tab closes
      try {
        const rawLastActivity =
          typeof localStorage !== 'undefined'
            ? localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY)
            : null;
        const lastActivity = rawLastActivity ? Number(rawLastActivity) : NaN;
        if (Number.isFinite(lastActivity) && lastActivity > 0 && now - lastActivity >= IDLE_TIMEOUT_MS) {
          await logoutAccount({ backgroundRemoteRevoke: true });
          return 'expired_idle';
        }
      } catch {
        // Ignore storage read failures
      }

      // 2. Check active browser-tab session marker (survives F5 reload, cleared on tab/browser exit)
      try {
        if (typeof sessionStorage !== 'undefined') {
          const tabUser = sessionStorage.getItem(TAB_SESSION_USER_KEY);
          const tabAliveRaw = sessionStorage.getItem(TAB_ALIVE_AT_KEY);
          const tabAliveAt = tabAliveRaw ? Number(tabAliveRaw) : NaN;

          const isRecentReload =
            tabUser === session.user_id &&
            Number.isFinite(tabAliveAt) &&
            tabAliveAt > 0 &&
            now - tabAliveAt <= MAX_RELOAD_GAP_MS;

          if (isRecentReload) {
            touchTabAlive(now);
            return 'kept';
          }
        }
      } catch {
        // Ignore storage read failures
      }

      // 3. No fresh marker in this tab — check if another Allocat tab is currently open right now
      const anotherTabAlive = await queryOtherOpenTabsForSession(session.user_id);
      if (anotherTabAlive) {
        markTabSessionActive(session.user_id, now);
        return 'kept';
      }

      // 4. Website was exited / browser was closed / PC was shut down → auto-logout
      await logoutAccount({ backgroundRemoteRevoke: true });
      return 'expired_exit';
    })();
  }

  return bootEnforcementPromise;
}

const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function legacyHashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}::allocat-v1::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

async function hashPassword(password: string, emailSalt: string, explicitSaltHex?: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const saltBytes = explicitSaltHex
      ? hexToBytes(explicitSaltHex)
      : crypto.getRandomValues(new Uint8Array(16));
    const saltHex = bytesToHex(saltBytes);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(`${emailSalt}::${password}`),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return `pbkdf2$${PBKDF2_ITERATIONS}$${saltHex}$${bytesToHex(new Uint8Array(derived))}`;
  }
  return legacyHashPassword(password, emailSalt);
}

async function verifyPasswordHash(
  password: string,
  emailSalt: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('pbkdf2$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const [, iterRaw, saltHex, expectedHex] = parts;
    const iterations = Number(iterRaw);
    if (!Number.isFinite(iterations) || iterations < 1000 || !saltHex || !expectedHex) {
      return false;
    }
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const saltBytes = hexToBytes(saltHex);
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(`${emailSalt}::${password}`),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const derived = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes.buffer as ArrayBuffer,
          iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return bytesToHex(new Uint8Array(derived)) === expectedHex;
    }
    return false;
  }
  // Backward-compatible verification for legacy SHA-256 hashes
  return (await legacyHashPassword(password, emailSalt)) === storedHash;
}

/**
 * Wipes cached financial records & receipt blobs from browser IndexedDB on logout
 * so shared computers retain zero leftover balances, wallets, or transactions.
 */
async function wipeLocalFinancialCache(userId?: string): Promise<void> {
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
      db.receiptBlobs,
      db.syncOutbox,
    ],
    async () => {
      if (userId) {
        const userBuckets = await db.buckets.where('user_id').equals(userId).toArray();
        const bucketIds = userBuckets.map((b) => b.id);
        await Promise.all([
          db.userProfile.delete(userId),
          db.accounts.where('user_id').equals(userId).delete(),
          db.buckets.where('user_id').equals(userId).delete(),
          db.categories.where('user_id').equals(userId).delete(),
          db.transactions.where('user_id').equals(userId).delete(),
          db.splitRules.where('user_id').equals(userId).delete(),
          db.quickLogPresets.where('user_id').equals(userId).delete(),
          db.fixedObligations.where('user_id').equals(userId).delete(),
          db.debts.where('user_id').equals(userId).delete(),
          db.streaks.where('user_id').equals(userId).delete(),
          db.dailySnapshots.where('user_id').equals(userId).delete(),
          bucketIds.length > 0
            ? db.sharedPotContributors.where('bucket_id').anyOf(bucketIds).delete()
            : Promise.resolve(),
          db.receiptBlobs.clear(),
          db.syncOutbox.clear(),
        ]);
      } else {
        await Promise.all([
          db.userProfile.clear(),
          db.accounts.clear(),
          db.buckets.clear(),
          db.categories.clear(),
          db.transactions.clear(),
          db.splitRules.clear(),
          db.quickLogPresets.clear(),
          db.fixedObligations.clear(),
          db.debts.clear(),
          db.streaks.clear(),
          db.dailySnapshots.clear(),
          db.sharedPotContributors.clear(),
          db.receiptBlobs.clear(),
          db.syncOutbox.clear(),
        ]);
      }
    }
  );
}

/**
 * Mirrors an authenticated Laravel API user + Sanctum Bearer token into Dexie
 * so the offline-first local workspace runs immediately with zero latency.
 */
async function persistRemoteAuthSession(
  user: ApiUser,
  token: string,
  plainPassword?: string
): Promise<AuthAccountRecord> {
  const ts = new Date().toISOString();
  const normalizedEmail = user.email.trim().toLowerCase();
  const existing = await db.authAccounts.get(user.id);
  const passwordHash = plainPassword
    ? await hashPassword(plainPassword, normalizedEmail)
    : (existing?.password_hash ?? '');

  const record: AuthAccountRecord = {
    id: user.id,
    email: normalizedEmail,
    first_name: user.first_name,
    middle_initial: user.middle_initial ?? '',
    last_name: user.last_name,
    contact_number: user.contact_number,
    display_name: user.display_name,
    google_linked: Boolean(user.google_linked),
    google_email: user.google_email ?? null,
    avatar_url: user.avatar_url ?? null,
    has_password: user.has_password ?? true,
    password_hash: passwordHash,
    is_demo: Boolean(user.is_demo),
    is_admin: Boolean(user.is_admin),
    email_verified: user.email_verified ?? Boolean(user.email_verified_at || user.google_linked),
    created_at: user.created_at || existing?.created_at || ts,
    updated_at: user.updated_at || ts,
  };

  const existingProfile = await db.userProfile.get(user.id);
  const hydratedProfile: UserProfile = {
    id: user.id,
    display_name: user.display_name,
    currency_code: (user.currency_code || 'PHP') as CurrencyCode,
    tracker_preset: (user.tracker_preset || 'GENERAL') as TrackerPresetId,
    color_theme: (user.color_theme || 'charcoal-emerald') as ColorThemeId,
    savings_target_percent: user.savings_target_percent ?? 20,
    enabled_modules:
      user.enabled_modules ?? existingProfile?.enabled_modules ?? DEFAULT_TRACKER_MODULES,
    allowance_cycle: (user.allowance_cycle || 'IRREGULAR') as AllowanceCycle,
    next_allowance_date: user.next_allowance_date ?? null,
    rollover_mode: (user.rollover_mode || 'SPREAD_REMAINING') as RolloverMode,
    essential_daily_floor_cents: user.essential_daily_floor_cents ?? 10000,
    sweep_prompt_hour: user.sweep_prompt_hour ?? 21,
    default_sweep_bucket_id: user.default_sweep_bucket_id ?? null,
    simple_wallet_mode: Boolean(user.simple_wallet_mode),
    cycle_base_daily_cents: user.cycle_base_daily_cents ?? null,
    yesterday_rollover_cents: user.yesterday_rollover_cents ?? 0,
    last_rollover_date: user.last_rollover_date ?? null,
    onboarding_completed: Boolean(user.onboarding_completed),
    created_at: user.created_at || existingProfile?.created_at || ts,
    updated_at: user.updated_at || ts,
  };

  await db.transaction('rw', [db.authAccounts, db.userProfile, db.authSession], async () => {
    await db.authAccounts.put(record);
    await db.userProfile.put(hydratedProfile);
    await db.authSession.put({
      key: 'current',
      user_id: record.id,
      email: record.email,
      token,
      signed_in_at: ts,
    });
  });

  markTabSessionActive(record.id);

  return record;
}

export async function getActiveSession(): Promise<AuthSessionRecord | null> {
  const session = await db.authSession.get('current');
  return session ?? null;
}

export async function getAuthToken(): Promise<string | null> {
  const session = await db.authSession.get('current');
  return session?.token ?? null;
}

export async function registerAccount(input: {
  lastName: string;
  firstName: string;
  middleInitial?: string;
  email: string;
  contactNumber: string;
  password: string;
  passwordConfirmation?: string;
  acceptedTerms: boolean;
  termsVersion?: string;
  autoSignIn?: boolean;
}): Promise<AuthAccountRecord> {
  const lastName = input.lastName.trim();
  const firstName = input.firstName.trim();
  const middleInitial = (input.middleInitial ?? '')
    .replace(/\./g, '')
    .trim()
    .toUpperCase();
  const normalizedEmail = input.email.trim().toLowerCase();
  const contactNumber = input.contactNumber.trim();
  const contactDigits = contactNumber.replace(/\D/g, '');
  const autoSignIn = input.autoSignIn ?? true;

  if (!lastName) {
    throw new Error('Please enter your last name.');
  }
  if (!firstName) {
    throw new Error('Please enter your first name.');
  }
  if (middleInitial && !/^[A-Z]{1,2}$/.test(middleInitial)) {
    throw new Error('Middle initial should contain letters only (e.g., M).');
  }
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (
    !contactNumber ||
    !/^[\d+\-\s()]+$/.test(contactNumber) ||
    contactDigits.length < 7 ||
    contactDigits.length > 15
  ) {
    throw new Error('Please enter a valid contact number.');
  }
  if (input.password.length < 8 || !/[A-Za-z]/.test(input.password) || !/\d/.test(input.password)) {
    throw new Error('Password must be at least 8 characters and include both letters and numbers.');
  }
  if (!input.acceptedTerms) {
    throw new Error('Please read and accept the Terms of Service and Privacy Policy.');
  }

  // Primary path: authenticate & register via Laravel 13 Sanctum API when online & reachable
  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isApiConfigured() && !isBrowserOffline) {
    try {
      const response = await apiRegister({
        lastName,
        firstName,
        middleInitial,
        email: normalizedEmail,
        contactNumber,
        password: input.password,
        passwordConfirmation: input.passwordConfirmation ?? input.password,
        acceptedTerms: input.acceptedTerms,
        termsVersion: input.termsVersion,
        autoLogin: autoSignIn,
        deviceName: getClientDeviceName(),
      });

      if (!autoSignIn || !response.token) {
        const ts = new Date().toISOString();
        const passwordHash = await hashPassword(input.password, normalizedEmail);
        const record: AuthAccountRecord = {
          id: response.user.id,
          email: response.user.email.trim().toLowerCase(),
          first_name: response.user.first_name,
          middle_initial: response.user.middle_initial ?? '',
          last_name: response.user.last_name,
          contact_number: response.user.contact_number,
          display_name: response.user.display_name,
          google_linked: Boolean(response.user.google_linked),
          google_email: response.user.google_email ?? null,
          avatar_url: response.user.avatar_url ?? null,
          has_password: response.user.has_password ?? true,
          password_hash: passwordHash,
          is_demo: Boolean(response.user.is_demo),
          is_admin: Boolean(response.user.is_admin),
          created_at: response.user.created_at || ts,
          updated_at: response.user.updated_at || ts,
        };
        await db.authAccounts.put(record);
        return record;
      }

      const record = await persistRemoteAuthSession(response.user, response.token, input.password);
      // On a fresh/wiped browser with no local wallets yet, await the initial cloud pull
      // so existing users land straight on their dashboard with zero Onboarding flash.
      const hasLocalAccounts = (await db.accounts.where('user_id').equals(record.id).count()) > 0;
      if (!hasLocalAccounts) {
        await syncNow({ forceFullPull: true });
      } else {
        void syncNow({ forceFullPull: true });
      }
      return record;
    } catch (err) {
      if (!(err instanceof ApiNetworkError)) {
        throw err;
      }
      // Backend unreachable / offline: fall back gracefully to local IndexedDB auth
    }
  }

  const existing = await db.authAccounts
    .where('email')
    .equals(normalizedEmail)
    .first();
  if (existing) {
    throw new Error('An account with this email already exists. Try signing in instead.');
  }

  const displayName = middleInitial
    ? `${firstName} ${middleInitial}. ${lastName}`
    : `${firstName} ${lastName}`;

  const ts = new Date().toISOString();
  const passwordHash = await hashPassword(input.password, normalizedEmail);
  const account: AuthAccountRecord = {
    id: newId(),
    email: normalizedEmail,
    first_name: firstName,
    middle_initial: middleInitial,
    last_name: lastName,
    contact_number: contactNumber,
    display_name: displayName,
    password_hash: passwordHash,
    is_demo: false,
    created_at: ts,
    updated_at: ts,
  };

  if (autoSignIn) {
    await db.transaction('rw', [db.authAccounts, db.authSession], async () => {
      await db.authAccounts.put(account);
      await db.authSession.put({
        key: 'current',
        user_id: account.id,
        email: account.email,
        token: null,
        signed_in_at: ts,
      });
    });
    markTabSessionActive(account.id);
  } else {
    await db.authAccounts.put(account);
  }

  return account;
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthAccountRecord> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  let fellBackOffline = isBrowserOffline;

  // Primary path: verify credentials against Laravel 13 Sanctum API when online & reachable
  if (isApiConfigured() && !isBrowserOffline) {
    try {
      const response = await apiLogin({
        email: normalizedEmail,
        password: input.password,
        deviceName: getClientDeviceName(),
      });
      const record = await persistRemoteAuthSession(response.user, response.token, input.password);
      // On a fresh/wiped browser with no local wallets yet, await the initial cloud pull
      // so existing users land straight on their dashboard with zero Onboarding flash.
      const hasLocalAccounts = (await db.accounts.where('user_id').equals(record.id).count()) > 0;
      if (!hasLocalAccounts) {
        await syncNow({ forceFullPull: true });
      } else {
        void syncNow({ forceFullPull: true });
      }
      return record;
    } catch (err) {
      if (!(err instanceof ApiNetworkError)) {
        throw err;
      }
      // Backend unreachable / offline: fall back gracefully to local IndexedDB auth
      fellBackOffline = true;
    }
  }

  const account = await db.authAccounts
    .where('email')
    .equals(normalizedEmail)
    .first();

  if (!account) {
    throw new Error(
      fellBackOffline
        ? 'You are offline and this account has not signed in on this device yet. Connect to the internet to sign in first.'
        : 'No account found for that email. Please create an account first.'
    );
  }

  if (!account.password_hash) {
    throw new Error(
      account.google_linked
        ? 'Offline sign-in is not set up on this device yet. Connect to the internet and sign in once with your email and password (or use Google while online).'
        : 'Offline sign-in is not cached on this device yet. Connect to the internet and sign in once with your email and password.'
    );
  }

  const OFFLINE_LOCK_KEY = 'allocat_offline_lock';
  const MAX_OFFLINE_ATTEMPTS = 5;
  const OFFLINE_LOCK_MS = 5 * 60 * 1000;

  type OfflineLockEntry = { count: number; lockedUntil: number };
  const readOfflineLock = (): Record<string, OfflineLockEntry> => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(OFFLINE_LOCK_KEY) : null;
      return raw ? (JSON.parse(raw) as Record<string, OfflineLockEntry>) : {};
    } catch {
      return {};
    }
  };
  const writeOfflineLock = (map: Record<string, OfflineLockEntry>) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(OFFLINE_LOCK_KEY, JSON.stringify(map));
      }
    } catch {
      // Ignore storage errors
    }
  };

  const locks = readOfflineLock();
  const lockEntry = locks[normalizedEmail];
  if (lockEntry && lockEntry.lockedUntil > Date.now()) {
    const secs = Math.ceil((lockEntry.lockedUntil - Date.now()) / 1000);
    throw new Error(
      `Too many failed sign-in attempts. Please wait ${secs} seconds before trying again.`
    );
  }

  const validPassword = await verifyPasswordHash(
    input.password,
    normalizedEmail,
    account.password_hash
  );
  if (!validPassword) {
    const nextCount = (lockEntry && lockEntry.lockedUntil <= Date.now() ? 0 : lockEntry?.count ?? 0) + 1;
    locks[normalizedEmail] = {
      count: nextCount,
      lockedUntil: nextCount >= MAX_OFFLINE_ATTEMPTS ? Date.now() + OFFLINE_LOCK_MS : 0,
    };
    writeOfflineLock(locks);
    if (nextCount >= MAX_OFFLINE_ATTEMPTS) {
      throw new Error(
        'Too many failed sign-in attempts. Offline sign-in is locked for 5 minutes.'
      );
    }
    throw new Error('Incorrect password. Please try again.');
  }

  if (locks[normalizedEmail]) {
    delete locks[normalizedEmail];
    writeOfflineLock(locks);
  }

  // Transparently upgrade legacy SHA-256 local hash to PBKDF2-SHA256
  if (!account.password_hash.startsWith('pbkdf2$')) {
    const upgraded = await hashPassword(input.password, normalizedEmail);
    await db.authAccounts.put({ ...account, password_hash: upgraded });
  }

  const ts = new Date().toISOString();
  await db.authSession.put({
    key: 'current',
    user_id: account.id,
    email: account.email,
    token: null,
    signed_in_at: ts,
  });

  markTabSessionActive(account.id);

  return account;
}

export async function loginWithGoogleAccount(
  code: string,
  options?: { acceptedTerms?: boolean; termsVersion?: string }
): Promise<AuthAccountRecord> {
  if (!isApiConfigured()) {
    throw new Error('Google Sign-In requires an active connection to the Allocat server.');
  }

  const response = await apiGoogleAuthenticate(code, {
    ...options,
    deviceName: getClientDeviceName(),
  });
  const record = await persistRemoteAuthSession(response.user, response.token);
  const hasLocalAccounts = (await db.accounts.where('user_id').equals(record.id).count()) > 0;
  if (!hasLocalAccounts) {
    await syncNow({ forceFullPull: true });
  } else {
    void syncNow({ forceFullPull: true });
  }
  return record;
}

export async function refreshAuthAccountFromUser(user: ApiUser): Promise<void> {
  const existing = await db.authAccounts.get(user.id);
  await db.authAccounts.put({
    id: user.id,
    email: user.email.trim().toLowerCase(),
    first_name: user.first_name,
    middle_initial: user.middle_initial ?? '',
    last_name: user.last_name,
    contact_number: user.contact_number,
    display_name: user.display_name,
    google_linked: Boolean(user.google_linked),
    google_email: user.google_email ?? null,
    avatar_url: user.avatar_url ?? null,
    has_password: user.has_password ?? existing?.has_password ?? true,
    password_hash: existing?.password_hash ?? '',
    is_demo: Boolean(user.is_demo),
    is_admin: Boolean(user.is_admin),
    email_verified: user.email_verified ?? Boolean(user.email_verified_at || user.google_linked),
    created_at: user.created_at || existing?.created_at || new Date().toISOString(),
    updated_at: user.updated_at || new Date().toISOString(),
  });
}

export async function verifyRemoteSession(): Promise<boolean> {
  if (!isApiConfigured()) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;

  const session = await db.authSession.get('current');
  if (!session?.token) return Boolean(session);

  try {
    const { user, system_notice } = await apiMe(session.token);
    await refreshAuthAccountFromUser(user);
    if (system_notice && typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(SYSTEM_NOTICE_STORAGE_KEY, JSON.stringify(system_notice));
        window.dispatchEvent(new CustomEvent('allocat:system-notice', { detail: system_notice }));
      } catch {
        // Ignore storage failures
      }
    }
    return true;
  } catch (err) {
    if (err instanceof ApiHttpError && err.status === 401) {
      clearSessionActivity();
      clearTabSessionMarkers();
      await db.authSession.delete('current');
      if (!isStandalonePwa()) {
        await wipeLocalFinancialCache(session.user_id);
      }
      broadcastSessionLogout(session.user_id);
      return false;
    }
    return true;
  }
}

export async function changeAccountPassword(input: {
  currentPassword: string;
  password: string;
  passwordConfirmation: string;
}): Promise<void> {
  const session = await db.authSession.get('current');
  if (!session) {
    throw new Error('You must be signed in to change your password.');
  }

  if (session.token && isApiConfigured()) {
    await apiChangePassword(session.token, input);
  } else {
    const account = await db.authAccounts.get(session.user_id);
    if (!account) throw new Error('Account not found.');
    const validCurrent = await verifyPasswordHash(
      input.currentPassword,
      account.email,
      account.password_hash
    );
    if (!validCurrent) {
      throw new Error('Current password is incorrect.');
    }
    if (
      input.password.length < 8 ||
      !/[A-Za-z]/.test(input.password) ||
      !/\d/.test(input.password)
    ) {
      throw new Error(
        'New password must be at least 8 characters and include both letters and numbers.'
      );
    }
    if (input.password !== input.passwordConfirmation) {
      throw new Error('New passwords do not match.');
    }
  }

  const account = await db.authAccounts.get(session.user_id);
  if (account) {
    const newHash = await hashPassword(input.password, account.email);
    await db.authAccounts.put({
      ...account,
      has_password: true,
      password_hash: newHash,
      updated_at: new Date().toISOString(),
    });
  }
}

export async function updateAccountDetails(input: {
  firstName: string;
  middleInitial?: string;
  lastName: string;
  contactNumber: string;
}): Promise<AuthAccountRecord> {
  const session = await db.authSession.get('current');
  if (!session) {
    throw new Error('You must be signed in to update your account details.');
  }
  const existing = await db.authAccounts.get(session.user_id);
  if (!existing) {
    throw new Error('Account not found.');
  }

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const middleInitial = (input.middleInitial ?? '')
    .replace(/\./g, '')
    .trim()
    .toUpperCase();
  const contactNumber = input.contactNumber.trim();
  const contactDigits = contactNumber.replace(/\D/g, '');

  if (!firstName || !lastName) {
    throw new Error('Please enter both your first name and last name.');
  }
  if (middleInitial && !/^[A-Z]{1,2}$/.test(middleInitial)) {
    throw new Error('Middle initial should contain letters only (e.g., M).');
  }
  if (
    !contactNumber ||
    !/^[\d+\-\s()]+$/.test(contactNumber) ||
    contactDigits.length < 7 ||
    contactDigits.length > 15
  ) {
    throw new Error('Please enter a valid contact number.');
  }

  let displayName = middleInitial
    ? `${firstName} ${middleInitial}. ${lastName}`
    : `${firstName} ${lastName}`;

  if (session.token && isApiConfigured()) {
    try {
      const res = await apiUpdateProfile(session.token, {
        first_name: firstName,
        middle_initial: middleInitial,
        last_name: lastName,
        contact_number: contactNumber,
        display_name: displayName,
      });
      displayName = res.user.display_name;
    } catch (err) {
      if (!(err instanceof ApiNetworkError)) {
        throw err;
      }
    }
  }

  const ts = new Date().toISOString();
  const updated: AuthAccountRecord = {
    ...existing,
    first_name: firstName,
    middle_initial: middleInitial,
    last_name: lastName,
    contact_number: contactNumber,
    display_name: displayName,
    updated_at: ts,
  };

  await db.transaction('rw', [db.authAccounts, db.userProfile], async () => {
    await db.authAccounts.put(updated);
    const prof = await db.userProfile.get(existing.id);
    if (prof) {
      await db.userProfile.put({ ...prof, display_name: displayName, updated_at: ts });
    }
  });

  return updated;
}

export async function deleteCurrentAccount(input: { password: string }): Promise<void> {
  const session = await db.authSession.get('current');
  if (!session) {
    throw new Error('You must be signed in to delete your account.');
  }
  const existing = await db.authAccounts.get(session.user_id);

  if (session.token && isApiConfigured()) {
    await apiDeleteAccount(session.token, input.password);
  } else if (existing) {
    const valid = await verifyPasswordHash(input.password, existing.email, existing.password_hash);
    if (!valid) {
      throw new Error('Incorrect password. Please try again.');
    }
  }

  const uid = session.user_id;
  await db.transaction(
    'rw',
    [
      db.authAccounts,
      db.authSession,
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
      const userBuckets = await db.buckets.where('user_id').equals(uid).toArray();
      const bucketIds = userBuckets.map((b) => b.id);
      if (bucketIds.length > 0) {
        await db.sharedPotContributors.where('bucket_id').anyOf(bucketIds).delete();
      }
      await Promise.all([
        db.userProfile.delete(uid),
        db.authAccounts.delete(uid),
        db.accounts.where('user_id').equals(uid).delete(),
        db.buckets.where('user_id').equals(uid).delete(),
        db.categories.where('user_id').equals(uid).delete(),
        db.transactions.where('user_id').equals(uid).delete(),
        db.splitRules.where('user_id').equals(uid).delete(),
        db.quickLogPresets.where('user_id').equals(uid).delete(),
        db.fixedObligations.where('user_id').equals(uid).delete(),
        db.debts.where('user_id').equals(uid).delete(),
        db.streaks.where('user_id').equals(uid).delete(),
        db.dailySnapshots.where('user_id').equals(uid).delete(),
        db.syncOutbox.clear(),
        db.authSession.delete('current'),
      ]);
    }
  );
  clearSessionActivity();
  clearTabSessionMarkers();
  broadcastSessionLogout(uid);
}

export async function logoutAccount(opts?: {
  backgroundRemoteRevoke?: boolean;
}): Promise<void> {
  const session = await db.authSession.get('current');
  const token = session?.token ?? null;
  const userId = session?.user_id;
  const standalone = isStandalonePwa();

  clearSessionActivity();
  clearTabSessionMarkers();

  if (standalone) {
    // Installed standalone PWA (personal phone/tablet/desktop app):
    // Keep cached financial data and unsynced offline mutations on-device
    // so the user can sign back in offline and continue using every feature,
    // then sync queued changes automatically once back online.
    await db.authSession.delete('current');
  } else {
    // Regular web browser (potentially shared computer):
    // Wipe pending outbox and cached financial records on logout.
    await db.transaction('rw', [db.authSession, db.syncOutbox], async () => {
      await db.syncOutbox.clear();
      await db.authSession.delete('current');
    });

    if (token && isApiConfigured()) {
      await wipeLocalFinancialCache(userId);
    }
  }

  // Notify every other open tab AFTER local session + cache are cleared so sibling tabs
  // immediately re-read IndexedDB as signed-out and redirect to /login with zero race condition.
  broadcastSessionLogout(userId);

  if (
    token &&
    isApiConfigured() &&
    (typeof navigator === 'undefined' || navigator.onLine !== false)
  ) {
    const revokePromise = apiLogout(token).catch(() => {
      // Best-effort token revocation; local session is already cleared
    });
    if (!opts?.backgroundRemoteRevoke) {
      await revokePromise;
    }
  }
}
