import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RELOAD_GUARD_KEY = 'allocat_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

/**
 * Returns true when an error indicates a stale/missing Vite code-split chunk
 * (for example, right after a new Vercel deployment replaces hashed filenames).
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : String(error);

  return (
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Loading (CSS )?chunk [\w-]+ failed/i.test(message) ||
    /Unable to preload CSS/i.test(message)
  );
}

/**
 * Attempts a single clean reload to fetch the latest deployment manifest.
 * Returns true if a reload was initiated, or false if we already reloaded
 * within the cooldown window (preventing infinite reload loops when offline).
 */
export function reloadOnceForNewBuild(force = false): boolean {
  if (typeof window === 'undefined') return false;

  if (!force) {
    try {
      const lastRaw = sessionStorage.getItem(RELOAD_GUARD_KEY);
      const lastTs = lastRaw ? Number(lastRaw) : 0;
      if (Number.isFinite(lastTs) && Date.now() - lastTs < RELOAD_COOLDOWN_MS) {
        return false;
      }
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // Proceed even if sessionStorage is restricted
    }
  }

  // Ask any active Service Worker to check for the newest build before reloading
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => Promise.all(registrations.map((reg) => reg.update())))
      .catch(() => undefined)
      .finally(() => {
        window.location.reload();
      });
    return true;
  }

  window.location.reload();
  return true;
}

/**
 * Registers Vite's global `vite:preloadError` listener so stale CSS or JS
 * chunk requests automatically recover after a fresh deployment.
 */
export function installChunkErrorHandlers(): void {
  if (typeof window === 'undefined') return;

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadOnceForNewBuild();
  });
}

/**
 * Drop-in replacement for React.lazy() that transparently recovers from stale
 * deployment chunk 404s by triggering a single reload.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error) && reloadOnceForNewBuild()) {
        // Keep Suspense fallback visible while the browser completes the reload
        return await new Promise<{ default: T }>(() => {});
      }
      throw error;
    }
  });
}
