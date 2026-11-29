import React, { useEffect, useMemo, useState } from 'react';
import {
  signInWithPopup,
  signInWithRedirect,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  Calendar,
  ExternalLink,
  Moon,
  NotebookPen,
  ShieldCheck,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { applyAuthPersistence, auth, googleProvider } from '../lib/firebase';
import { PWAInstallButton } from './PWAInstallButton';
import { WTappLogo } from './WTappLogo';

interface LoginViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthSuccess: (user: User) => void;
  initialError?: string | null;
}

const AUTO_SIGNIN_STORAGE_KEY = 'wtapp_auto_signin';

function getAuthErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: string }).code || '')
    : '';
}

function formatAuthError(error: unknown): string {
  const code = getAuthErrorCode(error);
  const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';

  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return 'Google Sign-In popup was blocked by your browser. Allow popups for this site or open WTapp in a new tab.';
  }
  if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
    return 'The Google sign-in window closed before finishing. Click Sign in with Google again.';
  }
  if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
    return 'Previous sign-in request was cancelled. Please try signing in again.';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Authentication. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'Google Sign-In provider is not enabled in Firebase Authentication.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'Network error while contacting Google Sign-In. Check your connection and try again.';
  }
  return msg;
}

export const LoginView: React.FC<LoginViewProps> = ({
  isDark,
  onToggleTheme,
  onAuthSuccess,
  initialError = null,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [slowSignIn, setSlowSignIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [autoSignIn, setAutoSignIn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(AUTO_SIGNIN_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });

  const isEmbeddedFrame = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const isStandalonePWA = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      nav.standalone === true
    );
  }, []);

  // Keep persistence synced in the background so signInWithPopup/signInWithRedirect
  // execute synchronously on button click without losing the browser user-gesture token.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTO_SIGNIN_STORAGE_KEY, String(autoSignIn));
    }
    void applyAuthPersistence(autoSignIn);
  }, [autoSignIn]);

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (!signingIn) {
      setSlowSignIn(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowSignIn(true), 4500);
    return () => window.clearTimeout(timer);
  }, [signingIn]);

  const handleGoogleSignIn = async (): Promise<void> => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      // On installed mobile PWAs where popups are unsupported, redirect directly
      // to Google Sign-In; otherwise trigger signInWithPopup immediately on user gesture.
      if (isStandalonePWA && !isEmbeddedFrame) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        onAuthSuccess(result.user);
      }
    } catch (error) {
      const code = getAuthErrorCode(error);
      if (
        !isEmbeddedFrame &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setErrorMsg(formatAuthError(redirectErr));
          setSigningIn(false);
          return;
        }
      }
      setErrorMsg(formatAuthError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectSignIn = async (): Promise<void> => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      setErrorMsg(formatAuthError(error));
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F3F6] dark:bg-[#060709] text-zinc-950 dark:text-[#EDF1F7] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 flex items-center justify-between gap-4">
        <WTappLogo size="md" />
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-semibold tracking-wide uppercase text-zinc-600 dark:text-[#A3B0C2]">
              Personal Workout Tracker
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-zinc-950 dark:text-white leading-[1.1] [text-wrap:balance]">
              Log every lift, plan your week, and track your strength curve.
            </h1>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-[#8E98A8] max-w-xl leading-relaxed">
              WTapp keeps your workout jotter, training calendar, and personal bests synced privately to your Google account.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-[#222833]">
              <div className="flex items-start gap-3 pt-2">
                <TrendingUp className="h-5 w-5 text-zinc-800 dark:text-[#CBD5E1] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-[#EDF1F7]">Progress Dashboard</h2>
                  <p className="text-xs text-zinc-600 dark:text-[#8E98A8] mt-0.5">Streaks, personal bests, sets, reps, and lift progression charts.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-2">
                <NotebookPen className="h-5 w-5 text-zinc-800 dark:text-[#CBD5E1] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-[#EDF1F7]">Workout Jotter</h2>
                  <p className="text-xs text-zinc-600 dark:text-[#8E98A8] mt-0.5">Log weights in LBS or KG with sets and reps across every category.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-2">
                <Calendar className="h-5 w-5 text-zinc-800 dark:text-[#CBD5E1] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-[#EDF1F7]">Workout Planner</h2>
                  <p className="text-xs text-zinc-600 dark:text-[#8E98A8] mt-0.5">Daily, weekly, and monthly views with one-tap Jotter copy.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-2">
                <BookOpen className="h-5 w-5 text-zinc-800 dark:text-[#CBD5E1] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-[#EDF1F7]">Exercise Almanac</h2>
                  <p className="text-xs text-zinc-600 dark:text-[#8E98A8] mt-0.5">Animated movement guides and target muscles across 8 body parts.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-zinc-200 dark:border-[#242B37] bg-white dark:bg-[#101318] p-6 sm:p-8 shadow-sm dark:shadow-none">
              <div className="mb-6">
                <WTappLogo
                  size="lg"
                  showWordmark={false}
                  className="mb-4"
                />
                <h2 className="font-display text-xl font-semibold text-zinc-950 dark:text-white">
                  Sign in to WTapp
                </h2>
                <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5">
                  Private cloud sync via Google
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] px-5 py-3 text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white active:scale-[0.99] disabled:opacity-60 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap"
              >
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
              </button>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                {!isEmbeddedFrame ? (
                  <button
                    type="button"
                    onClick={handleRedirectSignIn}
                    disabled={signingIn}
                    className="w-full min-h-[42px] inline-flex items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] px-4 py-2 font-medium text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] disabled:opacity-60 transition-colors"
                  >
                    Redirect directly to Google Sign-In
                  </button>
                ) : (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 dark:border-[#2C3442] px-4 py-2 font-medium text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    Open WTapp in new tab to sign in
                  </a>
                )}
              </div>

              <label className="mt-4 flex items-start gap-3 min-h-[44px] py-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSignIn}
                  onChange={(e) => setAutoSignIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 dark:border-[#353E4E] text-zinc-900 dark:text-[#CBD5E1] focus:ring-slate-400 accent-zinc-900 dark:accent-slate-300 shrink-0"
                />
                <span className="text-xs text-zinc-600 dark:text-[#A3B0C2] leading-relaxed">
                  <span className="font-semibold text-zinc-950 dark:text-[#EDF1F7]">
                    Auto sign-in on this device
                  </span>
                  <span className="block text-zinc-500 dark:text-[#8E98A8]">
                    Stay signed in automatically next time you open WTapp. Uncheck to sign out when you close the browser.
                  </span>
                </span>
              </label>

              {slowSignIn && (
                <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-500 dark:text-[#8E98A8]">
                    Popup taking too long?
                  </span>
                  <button
                    type="button"
                    onClick={() => setSigningIn(false)}
                    className="text-zinc-800 dark:text-[#CBD5E1] hover:underline font-medium"
                  >
                    Reset sign-in
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 break-words"
                >
                  {errorMsg}
                </div>
              )}

              <div className="mt-5 pt-5 border-t border-zinc-200 dark:border-[#222833] flex items-start gap-2.5 text-xs text-zinc-500 dark:text-[#8E98A8]">
                <ShieldCheck className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1] shrink-0 mt-0.5" />
                <span>
                  Your dashboard, jotter, and planner are strictly private to your account—no other member can view your personal progress.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
