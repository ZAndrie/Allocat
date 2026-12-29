import {
  ApiHttpError,
  ApiNetworkError,
  apiChangePassword,
  apiDeleteAccount,
  apiLogin,
  apiLogout,
  apiMe,
  apiRegister,
  apiUpdateProfile,
  isApiConfigured,
  type ApiUser,
} from '../api';
import { db, type AuthAccountRecord, type AuthSessionRecord } from './database';
import { newId } from './repository';
import { syncNow } from './sync';

export const LAST_ACTIVITY_STORAGE_KEY = 'allocat_last_activity_at';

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

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}::allocat-v1::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure test contexts
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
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
    password_hash: passwordHash,
    is_demo: Boolean(user.is_demo),
    created_at: user.created_at || existing?.created_at || ts,
    updated_at: user.updated_at || ts,
  };

  await db.transaction('rw', [db.authAccounts, db.authSession], async () => {
    await db.authAccounts.put(record);
    await db.authSession.put({
      key: 'current',
      user_id: record.id,
      email: record.email,
      token,
      signed_in_at: ts,
    });
  });

  touchSessionActivity();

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
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  // Primary path: authenticate & register via Laravel 13 Sanctum API when reachable
  if (isApiConfigured()) {
    try {
      const response = await apiRegister({
        lastName,
        firstName,
        middleInitial,
        email: normalizedEmail,
        contactNumber,
        password: input.password,
        passwordConfirmation: input.passwordConfirmation ?? input.password,
      });
      const record = await persistRemoteAuthSession(response.user, response.token, input.password);
      void syncNow({ forceFullPull: true });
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

  touchSessionActivity();

  return account;
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthAccountRecord> {
  const normalizedEmail = input.email.trim().toLowerCase();

  // Primary path: verify credentials against Laravel 13 Sanctum API when reachable
  if (isApiConfigured()) {
    try {
      const response = await apiLogin({
        email: normalizedEmail,
        password: input.password,
      });
      const record = await persistRemoteAuthSession(response.user, response.token, input.password);
      void syncNow({ forceFullPull: true });
      return record;
    } catch (err) {
      if (!(err instanceof ApiNetworkError)) {
        throw err;
      }
      // Backend unreachable / offline: fall back gracefully to local IndexedDB auth
    }
  }

  const account = await db.authAccounts
    .where('email')
    .equals(normalizedEmail)
    .first();

  if (!account) {
    throw new Error('No account found for that email. Please create an account first.');
  }

  const attemptedHash = await hashPassword(input.password, normalizedEmail);
  if (attemptedHash !== account.password_hash) {
    throw new Error('Incorrect password. Please try again.');
  }

  const ts = new Date().toISOString();
  await db.authSession.put({
    key: 'current',
    user_id: account.id,
    email: account.email,
    token: null,
    signed_in_at: ts,
  });

  touchSessionActivity();

  return account;
}

export async function verifyRemoteSession(): Promise<boolean> {
  if (!isApiConfigured()) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;

  const session = await db.authSession.get('current');
  if (!session?.token) return Boolean(session);

  try {
    const { user } = await apiMe(session.token);
    const existing = await db.authAccounts.get(user.id);
    await db.authAccounts.put({
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      middle_initial: user.middle_initial,
      last_name: user.last_name,
      contact_number: user.contact_number,
      display_name: user.display_name,
      password_hash: existing?.password_hash ?? '',
      is_demo: Boolean(user.is_demo),
      created_at: user.created_at,
      updated_at: user.updated_at,
    });
    return true;
  } catch (err) {
    if (err instanceof ApiHttpError && err.status === 401) {
      clearSessionActivity();
      await db.authSession.delete('current');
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
    if (account.is_demo) {
      throw new Error('The built-in Demo Account password cannot be changed.');
    }
    const currentHash = await hashPassword(input.currentPassword, account.email);
    if (currentHash !== account.password_hash) {
      throw new Error('Current password is incorrect.');
    }
    if (input.password.length < 6) {
      throw new Error('New password must be at least 6 characters.');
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
  if (existing.is_demo) {
    throw new Error('The built-in Demo Account identity cannot be changed.');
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
  if (existing?.is_demo) {
    throw new Error('The built-in Demo Account cannot be deleted.');
  }

  if (session.token && isApiConfigured()) {
    await apiDeleteAccount(session.token, input.password);
  } else if (existing) {
    const attemptedHash = await hashPassword(input.password, existing.email);
    if (attemptedHash !== existing.password_hash) {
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
}

export async function logoutAccount(): Promise<void> {
  const session = await db.authSession.get('current');
  if (session?.token && isApiConfigured()) {
    try {
      await apiLogout(session.token);
    } catch {
      // Best-effort token revocation; always clear local session even if offline
    }
  }
  clearSessionActivity();
  await db.authSession.delete('current');
}
