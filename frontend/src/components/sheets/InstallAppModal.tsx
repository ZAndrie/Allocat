import { useEffect, useState } from 'react';
import { Check, Download, X } from 'lucide-react';
import { AllocatLogo } from '../brand/AllocatLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Module-level capture so we never miss the browser's `beforeinstallprompt` event
let capturedPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    capturedPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    capturedPrompt = null;
    installedInSession = true;
    notifyListeners();
  });
}

function detectPlatform(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    installedInSession ||
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

type ModalStep = 'notice' | 'instructions' | 'installed';

export function InstallAppModal({ open, onClose }: InstallAppModalProps) {
  const [step, setStep] = useState<ModalStep>('notice');
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    () => capturedPrompt
  );
  const [alreadyInstalled, setAlreadyInstalled] = useState<boolean>(() =>
    isRunningStandalone()
  );
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const sync = () => {
      setPromptEvent(capturedPrompt);
      setAlreadyInstalled(isRunningStandalone());
      if (installedInSession) {
        setStep('installed');
      }
    };
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setStep(isRunningStandalone() ? 'installed' : 'notice');
    setInstalling(false);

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

  const handleProceedInstall = async () => {
    if (alreadyInstalled) {
      setStep('installed');
      return;
    }

    if (promptEvent) {
      setInstalling(true);
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        capturedPrompt = null;
        setPromptEvent(null);
        if (choice.outcome === 'accepted') {
          installedInSession = true;
          setAlreadyInstalled(true);
          setStep('installed');
        }
      } catch {
        setStep('instructions');
      } finally {
        setInstalling(false);
      }
      return;
    }

    // Browser did not expose a one-click install prompt (e.g., iOS Safari or desktop fallback)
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

            <div className="mt-5 w-full border-l-2 border-[#F59E0B] bg-[#FFFBEB] px-4 py-3 text-left text-sm text-[#92400E] leading-relaxed">
              Your budget records stay saved privately on this device for now until cloud
              sync arrives.
            </div>

            <div className="mt-6 flex w-full flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={installing}
                onClick={handleProceedInstall}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] px-6 py-2.5 text-[15px] text-white hover:bg-[#27272A] transition cursor-pointer disabled:opacity-50"
              >
                <Download className="h-4 w-4 text-[#34D399]" />
                {installing ? 'Opening installer...' : 'Continue to install'}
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
