import { db, type AuthAccountRecord, type AuthSessionRecord } from './database';
import { seedFullDemoData } from './demoSeed';
import { newId } from './repository';

export const DEMO_ACCOUNT = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'demo@allocat.ph',
  password: 'demo1234',
  displayName: 'Alex Reyes',
} as const;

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
 * Ensures the single pre-configured Demo Testing Account exists in IndexedDB
 * (idempotent — safe to call on every auth action).
 */
export async function ensureDemoAccountExists(): Promise<AuthAccountRecord> {
  const existing = await db.authAccounts.get(DEMO_ACCOUNT.id);
  if (existing) return existing;

  const byEmail = await db.authAccounts
    .where('email')
    .equals(DEMO_ACCOUNT.email)
    .first();
  if (byEmail) return byEmail;

  const ts = new Date().toISOString();
  const passwordHash = await hashPassword(DEMO_ACCOUNT.password, DEMO_ACCOUNT.email);
  const record: AuthAccountRecord = {
    id: DEMO_ACCOUNT.id,
    email: DEMO_ACCOUNT.email,
    display_name: DEMO_ACCOUNT.displayName,
    password_hash: passwordHash,
    is_demo: true,
    created_at: ts,
    updated_at: ts,
  };
  await db.authAccounts.put(record);
  return record;
}

export async function getActiveSession(): Promise<AuthSessionRecord | null> {
  const session = await db.authSession.get('current');
  return session ?? null;
}

export async function registerAccount(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthAccountRecord> {
  await ensureDemoAccountExists();

  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim();

  if (!displayName) {
    throw new Error('Please enter your name.');
  }
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const existing = await db.authAccounts
    .where('email')
    .equals(normalizedEmail)
    .first();
  if (existing) {
    throw new Error('An account with this email already exists. Try signing in instead.');
  }

  const ts = new Date().toISOString();
  const passwordHash = await hashPassword(input.password, normalizedEmail);
  const account: AuthAccountRecord = {
    id: newId(),
    email: normalizedEmail,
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
      signed_in_at: ts,
    });
  });

  return account;
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthAccountRecord> {
  await ensureDemoAccountExists();

  const normalizedEmail = input.email.trim().toLowerCase();
  const account = await db.authAccounts
    .where('email')
    .equals(normalizedEmail)
    .first();

  if (!account) {
    throw new Error('No account found for that email. Register or use the Demo account.');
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
    signed_in_at: ts,
  });

  // If signing into the Demo account and it doesn't have its profile seeded yet, seed it now!
  if (account.is_demo) {
    const demoProfile = await db.userProfile.get(account.id);
    if (!demoProfile || !demoProfile.onboarding_completed) {
      await seedFullDemoData(account.id);
    }
  }

  return account;
}

export async function loginAsDemoAccount(): Promise<AuthAccountRecord> {
  return loginAccount({
    email: DEMO_ACCOUNT.email,
    password: DEMO_ACCOUNT.password,
  });
}

export async function logoutAccount(): Promise<void> {
  await db.authSession.delete('current');
}
