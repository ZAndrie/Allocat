import {
  ApiHttpError,
  ApiNetworkError,
  apiSyncPull,
  apiSyncPush,
  apiUploadReceipt,
  isApiConfigured,
  type SyncMutationDto,
} from '../api';
import { DEFAULT_TRACKER_MODULES, type UserProfile } from '../core';
import { isPersistentDevice } from '../utils/device';
import { db } from './database';

export interface SyncResult {
  status: 'synced' | 'offline' | 'unauthenticated' | 'error';
  pushedCount: number;
  pulledCount: number;
  serverTime?: string;
  message?: string;
}

let inFlightSync: Promise<SyncResult> | null = null;
let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Schedules a fast debounced background sync (350ms) after local mutations.
 * Never blocks UI writes and silently skips when offline or unauthenticated.
 */
export function scheduleBackgroundSync(): void {
  if (typeof window === 'undefined' || !isApiConfigured()) return;
  if (syncDebounceTimer !== null) {
    clearTimeout(syncDebounceTimer);
  }
  syncDebounceTimer = setTimeout(() => {
    syncDebounceTimer = null;
    void syncNow();
  }, 350);
}

/**
 * Runs an atomic Push → Pull delta sync against Laravel /api/v1/sync/*.
 * Concurrent callers share the same in-flight promise.
 */
export async function syncNow(options: { forceFullPull?: boolean } = {}): Promise<SyncResult> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = runSyncInternal(options).finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}

async function runSyncInternal(options: { forceFullPull?: boolean }): Promise<SyncResult> {
  if (!isApiConfigured()) {
    return { status: 'offline', pushedCount: 0, pulledCount: 0 };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', pushedCount: 0, pulledCount: 0 };
  }

  const session = await db.authSession.get('current');
  if (!session || !session.token) {
    return { status: 'unauthenticated', pushedCount: 0, pulledCount: 0 };
  }

  const token = session.token;
  let pushedCount = 0;

  try {
    // 0. Upload any offline receipt images waiting for a cloud URL before pushing outbox
    const pendingReceiptTxs = await db.transactions
      .where('user_id')
      .equals(session.user_id)
      .filter(
        (tx) => !tx.deleted_at && Boolean(tx.receipt_local_id) && !tx.receipt_remote_url
      )
      .limit(10)
      .toArray();

    for (const tx of pendingReceiptTxs) {
      if (!tx.receipt_local_id) continue;
      const blobRec = await db.receiptBlobs.get(tx.receipt_local_id);
      if (!blobRec) continue;
      try {
        const res = await fetch(blobRec.data_url);
        const blob = await res.blob();
        const uploaded = await apiUploadReceipt(token, blob, `${tx.receipt_local_id}.jpg`);
        const updatedAt = new Date().toISOString();
        const updatedTx = {
          ...tx,
          receipt_remote_url: uploaded.receipt_remote_url,
          updated_at: updatedAt,
        };
        await db.transaction('rw', [db.transactions, db.syncOutbox], async () => {
          await db.transactions.put(updatedTx);
          await db.syncOutbox.add({
            entity_type: 'transactions',
            entity_id: updatedTx.id,
            operation: 'UPSERT',
            payload_json: JSON.stringify(updatedTx),
            created_at: updatedAt,
            synced_at: null,
          });
        });
      } catch {
        // Best-effort upload; leave local receipt intact to retry on next sync
      }
    }

    // 1. PUSH pending local outbox mutations belonging to the active user in strict FIFO seq order
    let lastCheckedSeq = 0;
    while (true) {
      const pending = await db.syncOutbox
        .filter((item) => item.synced_at === null && (item.seq ?? 0) > lastCheckedSeq)
        .limit(200)
        .toArray();

      if (pending.length === 0) break;
      lastCheckedSeq = pending[pending.length - 1]?.seq ?? lastCheckedSeq + 1;

      const mutations: SyncMutationDto[] = [];
      for (const item of pending) {
        try {
          const parsed = JSON.parse(item.payload_json) as Record<string, unknown>;
          const payloadUserId =
            typeof parsed.user_id === 'string'
              ? parsed.user_id
              : item.entity_type === 'user_profile'
                ? item.entity_id
                : null;
          // Preserve unsynced offline mutations belonging to another account on this device
          if (payloadUserId && payloadUserId !== session.user_id) {
            continue;
          }
          // For brand-new records created while offline (created_at === updated_at and older than 30s),
          // refresh updated_at to the online sync time so other active devices always catch them on delta pull
          // while preserving original created_at / occurred_at and strict Last-Write-Wins on edits.
          if (
            item.operation === 'UPSERT' &&
            typeof parsed.created_at === 'string' &&
            typeof parsed.updated_at === 'string' &&
            parsed.created_at === parsed.updated_at
          ) {
            const ageMs = Date.now() - Date.parse(parsed.updated_at);
            if (Number.isFinite(ageMs) && ageMs > 30_000) {
              parsed.updated_at = new Date().toISOString();
            }
          }
          mutations.push({
            seq: item.seq,
            entity_type: item.entity_type,
            entity_id: item.entity_id,
            operation: item.operation,
            payload: parsed,
          });
        } catch {
          // Malformed local payload — mark synced so it doesn't wedge the queue
          if (item.seq !== undefined) {
            await db.syncOutbox.update(item.seq, { synced_at: new Date().toISOString() });
          }
        }
      }

      if (mutations.length === 0) {
        if (pending.length < 200) break;
        continue;
      }

      const pushRes = await apiSyncPush(token, mutations);
      const syncedAt = pushRes.server_time || new Date().toISOString();

      await db.transaction('rw', [db.syncOutbox], async () => {
        for (const seq of pushRes.accepted_seqs) {
          await db.syncOutbox.update(seq, { synced_at: syncedAt });
        }
        // Also clear permanently rejected rows (e.g. stale cross-account outbox rows)
        for (const rej of pushRes.rejected) {
          if (typeof rej.seq === 'number') {
            await db.syncOutbox.update(rej.seq, { synced_at: syncedAt });
          }
        }
      });

      pushedCount += pushRes.accepted_seqs.length;

      if (pending.length < 200) break;
    }

    // 2. PULL remote changes in paginated chunks since last_synced_at (or full snapshot on first login).
    // Include a 60s lookback buffer on delta pulls so slight phone/PC clock skew or brief
    // offline edits pushed from another device are never missed by strict `updated_at > since`.
    const CLOCK_SKEW_LOOKBACK_MS = 60_000;
    let since: string | null = null;
    if (!options.forceFullPull && session.last_synced_at) {
      const parsedMs = Date.parse(session.last_synced_at);
      since = Number.isFinite(parsedMs)
        ? new Date(Math.max(0, parsedMs - CLOCK_SKEW_LOOKBACK_MS)).toISOString()
        : session.last_synced_at;
    }
    let pulledCount = 0;
    let page = 1;
    let finalServerTime: string | undefined;

    while (page <= 50) {
      const pullRes = await apiSyncPull(token, since, {
        page,
        limit: 500,
        includeTrashed: Boolean(options.forceFullPull),
      });
      finalServerTime = pullRes.server_time;

      const pagePulledCount =
        pullRes.accounts.length +
        pullRes.buckets.length +
        pullRes.categories.length +
        pullRes.transactions.length +
        pullRes.split_rules.length +
        pullRes.quick_log_presets.length +
        pullRes.fixed_obligations.length +
        pullRes.debts.length +
        pullRes.streaks.length +
        pullRes.daily_snapshots.length +
        pullRes.shared_pot_contributors.length;

      pulledCount += pagePulledCount;
      const hasMore = Boolean(pullRes.pagination?.has_more);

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
        ],
        async () => {
          // Sync authenticated account metadata on first page (preserving Google & password flags)
          if (page === 1 && pullRes.user) {
            const existingAcc = await db.authAccounts.get(pullRes.user.id);
            await db.authAccounts.put({
              id: pullRes.user.id,
              email: pullRes.user.email,
              first_name: pullRes.user.first_name,
              middle_initial: pullRes.user.middle_initial,
              last_name: pullRes.user.last_name,
              contact_number: pullRes.user.contact_number,
              display_name: pullRes.user.display_name,
              google_linked: Boolean(pullRes.user.google_linked),
              google_email: pullRes.user.google_email ?? null,
              avatar_url: pullRes.user.avatar_url ?? null,
              has_password: pullRes.user.has_password ?? existingAcc?.has_password ?? true,
              password_hash: existingAcc?.password_hash ?? '',
              is_demo: Boolean(pullRes.user.is_demo),
              is_admin: Boolean(pullRes.user.is_admin),
              created_at: pullRes.user.created_at,
              updated_at: pullRes.user.updated_at,
            });
          }

          // Hydrate UserProfile on first page
          if (page === 1 && pullRes.user_profile) {
            const localProfile = await db.userProfile.get(pullRes.user_profile.id);
            const serverProfile: UserProfile = {
              ...pullRes.user_profile,
              next_allowance_date: pullRes.user_profile.next_allowance_date ?? null,
              enabled_modules:
                pullRes.user_profile.enabled_modules ??
                localProfile?.enabled_modules ??
                DEFAULT_TRACKER_MODULES,
            };

            if (
              serverProfile.onboarding_completed ||
              !localProfile ||
              !localProfile.onboarding_completed
            ) {
              await db.userProfile.put(serverProfile);
            }
          }

          if (pullRes.accounts.length > 0) await db.accounts.bulkPut(pullRes.accounts);
          if (pullRes.buckets.length > 0) await db.buckets.bulkPut(pullRes.buckets);
          if (pullRes.categories.length > 0) await db.categories.bulkPut(pullRes.categories);
          if (pullRes.transactions.length > 0) await db.transactions.bulkPut(pullRes.transactions);
          if (pullRes.split_rules.length > 0) await db.splitRules.bulkPut(pullRes.split_rules);
          if (pullRes.quick_log_presets.length > 0) {
            await db.quickLogPresets.bulkPut(pullRes.quick_log_presets);
          }
          if (pullRes.fixed_obligations.length > 0) {
            await db.fixedObligations.bulkPut(pullRes.fixed_obligations);
          }
          if (pullRes.debts.length > 0) await db.debts.bulkPut(pullRes.debts);
          if (pullRes.streaks.length > 0) await db.streaks.bulkPut(pullRes.streaks);
          if (pullRes.daily_snapshots.length > 0) {
            await db.dailySnapshots.bulkPut(pullRes.daily_snapshots);
          }
          if (pullRes.shared_pot_contributors.length > 0) {
            await db.sharedPotContributors.bulkPut(pullRes.shared_pot_contributors);
          }

          // Advance cursor once all pages are drained
          if (!hasMore) {
            await db.authSession.update('current', {
              last_synced_at: pullRes.server_time,
            });
          }
        }
      );

      if (!hasMore) break;
      page += 1;
    }

    return {
      status: 'synced',
      pushedCount,
      pulledCount,
      serverTime: finalServerTime,
    };
  } catch (err) {
    if (err instanceof ApiNetworkError) {
      return { status: 'offline', pushedCount, pulledCount: 0 };
    }
    if (err instanceof ApiHttpError && err.status === 401) {
      // On personal phones, tablets, and installed PWA apps, NEVER kick the user out
      // automatically. Drop only the expired remote token while keeping their local
      // session and workspace active until they explicitly log out.
      if (isPersistentDevice()) {
        await db.authSession.update('current', { token: null });
        return {
          status: 'unauthenticated',
          pushedCount,
          pulledCount: 0,
          message: 'Cloud sync paused. Sign in while online to resume syncing.',
        };
      }

      // Desktop PC web browser: token expired or revoked server-side — clear session cleanly
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('allocat_last_activity_at');
        }
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem('allocat_tab_session_user');
          sessionStorage.removeItem('allocat_tab_alive_at');
        }
      } catch {
        // Ignore storage failures
      }
      await db.authSession.delete('current');
      return {
        status: 'unauthenticated',
        pushedCount,
        pulledCount: 0,
        message: 'Session expired. Please sign in again.',
      };
    }
    return {
      status: 'error',
      pushedCount,
      pulledCount: 0,
      message: err instanceof Error ? err.message : 'Sync failed.',
    };
  }
}
