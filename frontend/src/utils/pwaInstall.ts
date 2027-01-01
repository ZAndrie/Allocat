export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
let initialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => fn());
}

/**
 * Attaches global PWA install listeners early on app boot so `beforeinstallprompt`
 * is never missed while lazy routes load.
 */
export function initPwaInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installedInSession = true;
    notifyListeners();
  });
}

export function subscribePwaInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function canTriggerNativeInstall(): boolean {
  return deferredInstallPrompt !== null;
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
    if (outcome === 'accepted') {
      installedInSession = true;
    }
    notifyListeners();
    return outcome;
  } catch {
    deferredInstallPrompt = null;
    notifyListeners();
    return 'unavailable';
  }
}
