import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async (): Promise<void> => {
    if (canPromptInstall) {
      await promptInstall();
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install WTapp on your phone"
        className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-zinc-100 dark:bg-[#141820] px-3.5 text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] hover:bg-zinc-200 dark:hover:bg-[#1E2430] transition-colors whitespace-nowrap shrink-0 ${className}`}
      >
        {compact ? (
          <Smartphone className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1] shrink-0" />
        ) : (
          <Download className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1] shrink-0" />
        )}
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2A313E] bg-white dark:bg-[#101318] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#040507] border border-[#2C3442] overflow-hidden shrink-0">
                  <img
                    src="/wtapp-logo.png"
                    alt="WTapp icon"
                    className="h-full w-full object-cover scale-110"
                  />
                </div>
                <div>
                  <h2
                    id="pwa-install-title"
                    className="font-display text-lg font-semibold text-zinc-950 dark:text-[#F1F5F9]"
                  >
                    Install WTapp on Phone
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#8E98A8]">
                    Launch full-screen from your home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-zinc-700 dark:text-[#CBD5E1]">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                    01.
                  </span>
                  <span>
                    Open WTapp in <strong className="font-semibold text-zinc-950 dark:text-white">Safari</strong> and tap the{' '}
                    <Share className="inline h-4 w-4 mx-0.5 align-text-bottom" /> <strong className="font-semibold text-zinc-950 dark:text-white">Share</strong> button at the bottom of the screen.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                    02.
                  </span>
                  <span>
                    Scroll down and tap <PlusSquare className="inline h-4 w-4 mx-0.5 align-text-bottom" />{' '}
                    <strong className="font-semibold text-zinc-950 dark:text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                    03.
                  </span>
                  <span>
                    Tap <strong className="font-semibold text-zinc-950 dark:text-white">Add</strong> in the upper right corner to install the WTapp icon.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-zinc-700 dark:text-[#CBD5E1]">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                    01.
                  </span>
                  <span>
                    Open your phone browser menu (the three-dot menu in Chrome, Edge, or Samsung Internet).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                    02.
                  </span>
                  <span>
                    Select <strong className="font-semibold text-zinc-950 dark:text-white">Install app</strong> or{' '}
                    <strong className="font-semibold text-zinc-950 dark:text-white">Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                    03.
                  </span>
                  <span>
                    Confirm <strong className="font-semibold text-zinc-950 dark:text-white">Install</strong> to add WTapp directly to your home screen.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-zinc-900 dark:bg-[#D5DCE6] text-white dark:text-[#080A0E] text-sm font-semibold hover:bg-zinc-800 dark:hover:bg-white transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
