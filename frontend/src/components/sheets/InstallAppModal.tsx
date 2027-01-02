import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { AllocatLogo } from '../brand/AllocatLogo';
import {
  canTriggerNativeInstall,
  detectInAppBrowser,
  initPwaInstallListener,
  isPwaInstalled,
  openInAndroidChromeForInstall,
  subscribePwaInstall,
  triggerNativeInstallPrompt,
  waitForNativeInstallPrompt,
} from '../../utils/pwaInstall';

initPwaInstallListener();

function detectPlatform(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

type ModalStep = 'notice' | 'in-app' | 'instructions' | 'installed';

export function InstallAppModal({ open, onClose }: InstallAppModalProps) {
  const [step, setStep] = useState<ModalStep>('notice');
  const [installing, setInstalling] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [nativeReady, setNativeReady] = useState<boolean>(() => canTriggerNativeInstall());
  const [alreadyInstalled, setAlreadyInstalled] = useState<boolean>(() => isPwaInstalled());

  useEffect(() => {
    const sync = () => {
      setNativeReady(canTriggerNativeInstall());
      const installed = isPwaInstalled();
      setAlreadyInstalled(installed);
      if (installed) {
        setStep('installed');
      }
    };
    sync();
    return subscribePwaInstall(sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    setNativeReady(canTriggerNativeInstall());
    setCopiedLink(false);
    setStep(isPwaInstalled() ? 'installed' : 'notice');

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const platform = detectPlatform();
  const inApp = detectInAppBrowser();

  const handleCopyInstallLink = async () => {
    const url = `${window.location.origin}/?install=1`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback: ignore clipboard error in restricted WebViews
    }
  };

  const handleProceedInstall = async () => {
    if (alreadyInstalled) {
      setStep('installed');
      return;
    }

    // In-app browsers (Messenger, Facebook, Instagram, etc.) block Android/iOS install popups.
    // On Android, launch Google Chrome directly in 1 tap so Chrome shows the real Install popup.
    if (inApp.isInApp) {
      if (platform === 'android') {
        openInAndroidChromeForInstall();
        setStep('in-app');
        return;
      }
      setStep('in-app');
      return;
    }

    setInstalling(true);
    try {
      // Give Chrome/Edge up to 3.5s to finish firing `beforeinstallprompt` if the user tapped early
      const ready = canTriggerNativeInstall()
        ? true
        : platform !== 'ios'
          ? await waitForNativeInstallPrompt(3500)
          : false;

      if (ready) {
        const outcome = await triggerNativeInstallPrompt();
        if (outcome === 'accepted') {
          setStep('installed');
          return;
        }
        if (outcome === 'dismissed') {
          return;
        }
      }
    } finally {
      setInstalling(false);
    }

    // Fallback for iOS Safari or browsers where the native prompt is unsupported
    setStep('instructions');
  };

  const manualSteps =
    platform === 'ios'
      ? [
          'Tap the Share button at the bottom of Safari.',
          'Scroll down, tap Add to Home Screen, then tap Add.',
        ]
      : platform === 'android'
        ? [
            'Open your browser menu (⋮) in the top-right corner.',
            'Tap Install app or Add to Home screen, then confirm.',
          ]
        : [
            'Click the Install icon in your browser’s address bar (next to the bookmark star).',
            'Click Install to open Allocat in its own app window.',
          ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/50 backdrop-blur-[2px] p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ animationDuration: '240ms' }}
        className="anim-editorial-rise relative w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white px-7 py-8 sm:px-9 sm:py-9 text-center shadow-[0_24px_64px_rgba(24,24,27,0.2)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition cursor-pointer"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {step === 'notice' && (
          <div className="flex flex-col items-center">
            <AllocatLogo size="lg" />

            <p className="mt-4 text-sm italic text-[#059669]">Temporary web app</p>

            <h2
              id="install-modal-title"
              className="mt-1.5 text-3xl sm:text-[2rem] font-normal tracking-[-0.02em] text-[#18181B] leading-tight"
            >
              Install temporary app
            </h2>

            <p className="mt-3.5 text-base text-[#52525B] leading-relaxed">
              This installs a temporary web version of Allocat on your phone or computer so
              it opens like an app and works offline. The actual native app is still coming
              soon.
            </p>

            <div className="mt-5 w-full border-l-2 border-[#10B981] bg-[#ECFDF5] px-4 py-3 text-left text-sm text-[#065F46] leading-relaxed">
              {inApp.isInApp
                ? `${inApp.appName ?? 'This app'}’s built-in browser blocks app installs. Tap below to open in ${platform === 'ios' ? 'Safari' : 'Chrome'} and install in one tap.`
                : 'Works offline and syncs automatically to your account whenever you are online.'}
            </div>

            <div className="mt-6 flex w-full flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleProceedInstall()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] px-6 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-50"
              >
                {inApp.isInApp && platform === 'android' ? (
                  <ExternalLink className="h-4 w-4 text-[#34D399]" />
                ) : (
                  <Download className="h-4 w-4 text-[#34D399]" />
                )}
                {installing
                  ? 'Opening installer...'
                  : inApp.isInApp && platform === 'android'
                    ? 'Open in Chrome to install'
                    : nativeReady
                      ? 'Install app now'
                      : 'Install app'}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-[#D4D4D8] bg-white px-6 py-2.5 text-[15px] text-[#18181B] hover:bg-[#F4F4F5] transition cursor-pointer"
              >
                Not now
              </button>
            </div>
          </div>
        )}

        {step === 'in-app' && (
          <div className="flex flex-col items-center">
            <AllocatLogo size="lg" />

            <p className="mt-4 text-sm italic text-[#059669]">
              Opened inside {inApp.appName ?? 'an in-app browser'}
            </p>

            <h2
              id="install-modal-title"
              className="mt-1.5 text-3xl font-normal tracking-[-0.02em] text-[#18181B] leading-tight"
            >
              Open in {platform === 'ios' ? 'Safari' : 'Chrome'}
            </h2>

            <p className="mt-3 text-[15px] text-[#52525B] leading-relaxed">
              {inApp.appName ?? 'This app'} doesn’t allow installing apps directly inside chat.
              Open Allocat in {platform === 'ios' ? 'Safari' : 'Chrome'} to see the one-tap
              Install popup:
            </p>

            <ol className="mt-5 w-full divide-y divide-[#E4E4E7] border-y border-[#E4E4E7] text-left">
              <li className="flex items-baseline gap-3.5 py-3.5 text-[15px]">
                <span className="text-xs italic text-[#059669] tabular-nums">01</span>
                <span className="text-[#18181B] leading-relaxed">
                  Tap <strong>•••</strong> in the top-right corner of {inApp.appName ?? 'this screen'}.
                </span>
              </li>
              <li className="flex items-baseline gap-3.5 py-3.5 text-[15px]">
                <span className="text-xs italic text-[#059669] tabular-nums">02</span>
                <span className="text-[#18181B] leading-relaxed">
                  Tap <strong>Open in external browser</strong> (or{' '}
                  <strong>Open in {platform === 'ios' ? 'Safari' : 'Chrome'}</strong>), then tap{' '}
                  <strong>Install app</strong>.
                </span>
              </li>
            </ol>

            <div className="mt-6 flex w-full flex-col sm:flex-row items-center justify-center gap-2.5">
              {platform === 'android' && (
                <button
                  type="button"
                  onClick={() => openInAndroidChromeForInstall()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] px-6 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
                >
                  <ExternalLink className="h-4 w-4 text-[#34D399]" />
                  Try opening Chrome
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopyInstallLink()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#D4D4D8] bg-white px-5 py-2.5 text-[15px] text-[#18181B] hover:bg-[#F4F4F5] transition cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-4 w-4 text-[#059669]" />
                    Link copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#52525B]" />
                    Copy link
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 'instructions' && (
          <div className="flex flex-col items-center">
            <AllocatLogo size="lg" />

            <p className="mt-4 text-sm italic text-[#059669]">
              {platform === 'ios'
                ? 'iPhone & iPad'
                : platform === 'android'
                  ? 'Android browser'
                  : 'Desktop browser'}
            </p>

            <h2
              id="install-modal-title"
              className="mt-1.5 text-3xl font-normal tracking-[-0.02em] text-[#18181B] leading-tight"
            >
              Finish installing
            </h2>

            <p className="mt-3 text-[15px] text-[#52525B] leading-relaxed">
              Follow these two quick steps in your browser to add the temporary Allocat web
              app to your device:
            </p>

            <ol className="mt-5 w-full divide-y divide-[#E4E4E7] border-y border-[#E4E4E7] text-left">
              {manualSteps.map((text, index) => (
                <li key={text} className="flex items-baseline gap-3.5 py-3.5 text-[15px]">
                  <span className="text-xs italic text-[#059669] tabular-nums">
                    0{index + 1}
                  </span>
                  <span className="text-[#18181B] leading-relaxed">{text}</span>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex w-full items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep('notice')}
                className="inline-flex items-center justify-center rounded-full border border-[#D4D4D8] bg-white px-5 py-2.5 text-[15px] text-[#18181B] hover:bg-[#F4F4F5] transition cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-full bg-[#18181B] px-7 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}

        {step === 'installed' && (
          <div className="flex flex-col items-center">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#10B981]/12 text-[#059669]">
              <Check className="h-5 w-5" />
            </div>

            <p className="mt-4 text-sm italic text-[#059669]">Temporary web app</p>

            <h2
              id="install-modal-title"
              className="mt-1.5 text-3xl font-normal tracking-[-0.02em] text-[#18181B] leading-tight"
            >
              Ready on your device.
            </h2>

            <p className="mt-3 text-base text-[#52525B] leading-relaxed">
              The temporary Allocat web app is installed. You can open it anytime from your
              home screen or apps menu—even offline.
            </p>

            <div className="mt-6 flex items-center justify-center">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center rounded-full bg-[#18181B] px-8 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
