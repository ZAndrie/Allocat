import { useEffect, useState } from 'react';
import { Check, Download, ExternalLink, X } from 'lucide-react';
import { AllocatLogo } from '../brand/AllocatLogo';
import {
  canTriggerNativeInstall,
  detectInAppBrowser,
  initPwaInstallListener,
  isAndroidInAppBrowser,
  isPwaInstalled,
  openInAndroidChromeForInstall,
  subscribePwaInstall,
  triggerNativeInstallPrompt,
  waitForNativeInstallPrompt,
} from '../../utils/pwaInstall';

initPwaInstallListener();

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

type ModalStep = 'notice' | 'installed';

export function InstallAppModal({ open, onClose }: InstallAppModalProps) {
  const [step, setStep] = useState<ModalStep>('notice');
  const [installing, setInstalling] = useState(false);
  const [nativeReady, setNativeReady] = useState<boolean>(() => canTriggerNativeInstall());
  const [alreadyInstalled, setAlreadyInstalled] = useState<boolean>(() => isPwaInstalled());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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
    setStatusMessage(null);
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

  const inApp = detectInAppBrowser();
  const androidInApp = isAndroidInAppBrowser();

  const handleProceedInstall = async () => {
    setStatusMessage(null);

    if (alreadyInstalled) {
      setStep('installed');
      return;
    }

    // Inside Android Messenger / Facebook / Instagram, launch Chrome directly in 1 tap
    // so Chrome triggers the native Android "Install Allocat?" home-screen installer.
    if (androidInApp) {
      openInAndroidChromeForInstall();
      return;
    }

    setInstalling(true);
    try {
      const ready = canTriggerNativeInstall()
        ? true
        : await waitForNativeInstallPrompt(4000);

      if (ready) {
        const outcome = await triggerNativeInstallPrompt();
        if (outcome === 'accepted') {
          setStep('installed');
          return;
        }
        return;
      }

      setStatusMessage(
        'Automatic install is only available in Google Chrome or Edge on Android and desktop.'
      );
    } finally {
      setInstalling(false);
    }
  };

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
              {androidInApp
                ? `${inApp.appName ?? 'This app'}’s built-in browser blocks app installs. Tap below to switch to Chrome and install automatically to your home screen.`
                : 'Installs directly onto your home screen, works offline, and syncs automatically when online.'}
            </div>

            {statusMessage && (
              <p className="mt-3 text-xs text-[#71717A] leading-relaxed">{statusMessage}</p>
            )}

            <div className="mt-6 flex w-full flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleProceedInstall()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] px-6 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-50"
              >
                {androidInApp ? (
                  <ExternalLink className="h-4 w-4 text-[#34D399]" />
                ) : (
                  <Download className="h-4 w-4 text-[#34D399]" />
                )}
                {installing
                  ? 'Opening installer...'
                  : androidInApp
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
              Added to your home screen.
            </h2>

            <p className="mt-3 text-base text-[#52525B] leading-relaxed">
              Allocat is installing on your device and will appear automatically on your
              home screen or apps menu—ready to use even offline.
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
