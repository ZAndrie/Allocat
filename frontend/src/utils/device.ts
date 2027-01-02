/**
 * Device detection helpers used to distinguish personal phones, tablets, and
 * installed standalone PWA apps from shared desktop PC web browsers.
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

export function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  if (nav.userAgentData?.mobile === true) return true;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua)) return true;
  if (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua)) return true;
  return false;
}

/**
 * True on personal phones, tablets, and installed standalone PWA apps.
 * These devices NEVER auto-logout (not on idle, not on app close, not on 401);
 * the user remains signed in locally until they explicitly tap Log out.
 */
export function isPersistentDevice(): boolean {
  return isStandalonePwa() || isMobileOrTabletDevice();
}

export function getClientDeviceName(): string {
  if (isStandalonePwa()) return 'allocat-app';
  if (isMobileOrTabletDevice()) return 'allocat-mobile';
  return 'allocat-web';
}
