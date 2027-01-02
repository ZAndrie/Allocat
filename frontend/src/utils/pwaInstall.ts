export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

declare global {
  interface Window {
    __allocatDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
    __allocatAppInstalled?: boolean;
  }
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
let initialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => fn());
}

/**
 * Attaches global PWA install listeners early on app boot and hydrates any
 * `beforeinstallprompt` event already captured by `/pwa-early.js` in `<head>`.
 */
export function initPwaInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (window.__allocatDeferredInstallPrompt) {
    deferredInstallPrompt = window.__allocatDeferredInstallPrompt;
  }
  if (window.__allocatAppInstalled) {
    installedInSession = true;
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    window.__allocatDeferredInstallPrompt = deferredInstallPrompt;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    window.__allocatDeferredInstallPrompt = null;
    installedInSession = true;
    window.__allocatAppInstalled = true;
    notifyListeners();
  });

  // When a newly deployed service worker takes control over a previously cached
  // version, reload once cleanly so phones/tablets never stay stuck on stale UI/manifest.
  if ('serviceWorker' in navigator) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  }
}

export function subscribePwaInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function canTriggerNativeInstall(): boolean {
  if (!deferredInstallPrompt && typeof window !== 'undefined' && window.__allocatDeferredInstallPrompt) {
    deferredInstallPrompt = window.__allocatDeferredInstallPrompt;
  }
  return deferredInstallPrompt !== null;
}

export function isAndroidInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent) && detectInAppBrowser().isInApp;
}

/**
 * True only when automatic 1-tap installation is supported right now
 * (native browser install prompt ready, or 1-tap Chrome handoff from Android Messenger/FB/IG).
 */
export function shouldShowInstallButton(): boolean {
  if (isPwaInstalled()) return false;
  return canTriggerNativeInstall() || isAndroidInAppBrowser();
}

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: string | null;
}

/**
 * Detects restricted in-app WebViews (Messenger, Facebook, Instagram, TikTok, Viber, etc.)
 * where Android/iOS block native PWA install prompts (`beforeinstallprompt`).
 */
export function detectInAppBrowser(): InAppBrowserInfo {
  if (typeof navigator === 'undefined') {
    return { isInApp: false, appName: null };
  }
  const ua = navigator.userAgent || '';
  if (/FBAN\/Messenger|MessengerForAndroid|MessengerForiOS|\bOrca-Android\b/i.test(ua)) {
    return { isInApp: true, appName: 'Messenger' };
  }
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) {
    return { isInApp: true, appName: 'Facebook' };
  }
  if (/Instagram/i.test(ua)) {
    return { isInApp: true, appName: 'Instagram' };
  }
  if (/TikTok|BytedanceWebview|musical_ly/i.test(ua)) {
    return { isInApp: true, appName: 'TikTok' };
  }
  if (/Viber/i.test(ua)) {
    return { isInApp: true, appName: 'Viber' };
  }
  if (/Line\//i.test(ua)) {
    return { isInApp: true, appName: 'LINE' };
  }
  if (/Twitter|X-Client/i.test(ua)) {
    return { isInApp: true, appName: 'X' };
  }
  if (/Snapchat/i.test(ua)) {
    return { isInApp: true, appName: 'Snapchat' };
  }
  // Generic Android WebView marker (`; wv)`)
  if (/Android/i.test(ua) && /; wv\)/i.test(ua)) {
    return { isInApp: true, appName: 'this app' };
  }
  return { isInApp: false, appName: null };
}

/**
 * Launches Android Google Chrome directly to Allocat with `?install=1` using
 * Android's standard `intent://` deep link so users inside Messenger/Facebook
 * break out of the restricted WebView in one tap.
 */
export function openInAndroidChromeForInstall(): void {
  if (typeof window === 'undefined') return;
  const host = window.location.host;
  const fallbackUrl = `${window.location.origin}/?install=1`;
  const intentUrl = `intent://${host}/?install=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(
    fallbackUrl
  )};end`;
  window.location.href = intentUrl;
}

/**
 * Waits briefly for Chrome/Edge to finish registering the Service Worker and
 * fire `beforeinstallprompt` when the user taps "Install app" right after page load.
 */
export function waitForNativeInstallPrompt(timeoutMs = 3500): Promise<boolean> {
  if (deferredInstallPrompt !== null) {
    return Promise.resolve(true);
  }
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsubscribe();
      resolve(ready);
    };

    const unsubscribe = subscribePwaInstall(() => {
      if (deferredInstallPrompt !== null) {
        finish(true);
      }
    });

    const timer = window.setTimeout(() => finish(deferredInstallPrompt !== null), timeoutMs);
  });
}

export function isPwaInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    installedInSession ||
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

/**
 * Triggers the browser's native "Install Allocat?" dialog when available.
 * Returns 'accepted', 'dismissed', or 'unavailable' (e.g. iOS Safari).
 */
export async function triggerNativeInstallPrompt(): Promise<
  'accepted' | 'dismissed' | 'unavailable'
> {
  const promptEvent = deferredInstallPrompt;
  if (!promptEvent) {
    return 'unavailable';
  }

  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    deferredInstallPrompt = null;
    if (typeof window !== 'undefined') {
      window.__allocatDeferredInstallPrompt = null;
    }
    if (outcome === 'accepted') {
      installedInSession = true;
      if (typeof window !== 'undefined') {
        window.__allocatAppInstalled = true;
      }
    }
    notifyListeners();
    return outcome;
  } catch {
    deferredInstallPrompt = null;
    notifyListeners();
    return 'unavailable';
  }
}
