import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Info,
  Play,
  ShieldAlert,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeFastingSchedule,
  formatCountdown,
  formatDateTimeShort,
  formatDurationShort,
  getFastingMethod,
  playCompletionChime,
} from '../lib/healthCalculations';
import {
  FASTING_METHODS,
  VALIDATION_LIMITS,
  type FastingMethodId,
  type FastingSession,
  type FastingSettings,
} from '../types/workout';

interface FastingTabProps {
  sessions: FastingSession[];
  settings: FastingSettings | null;
  latestRecordedAge: number | null;
  loading: boolean;
  onSaveSettings: (data: {
    method: FastingMethodId;
    fastStartTime: string;
    age: number;
  }) => Promise<void>;
  onStartFast: (data: {
    method: FastingMethodId;
    fastingHours: number;
    eatingHours: number;
    startTimeMs: number;
    plannedEndTimeMs: number;
  }) => Promise<void>;
  onStopFast: (
    session: FastingSession,
    endTimeMs: number,
    completedFull: boolean
  ) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

const DEFAULT_METHOD: FastingMethodId = '16:8';
const DEFAULT_START_TIME = '20:00'; // 8:00 PM fast start -> 12:00 PM fast end (Eat 12 PM – 8 PM)

export const FastingTab: React.FC<FastingTabProps> = ({
  sessions,
  settings,
  latestRecordedAge,
  loading,
  onSaveSettings,
  onStartFast,
  onStopFast,
  onDeleteSession,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<FastingMethodId>(DEFAULT_METHOD);
  const [fastStartTime, setFastStartTime] = useState<string>(DEFAULT_START_TIME);
  const [ageInput, setAgeInput] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [completionAlertSessionId, setCompletionAlertSessionId] = useState<string | null>(null);
  const [showBgNotificationInfo, setShowBgNotificationInfo] = useState<boolean>(false);

  const [notifPermission, setNotifPermission] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const alertedIdsRef = useRef<Set<string>>(new Set());
  const hydratedSettingsRef = useRef<boolean>(false);

  // Sync saved settings from Firestore once loaded
  useEffect(() => {
    if (!settings) return;
    if (!hydratedSettingsRef.current) {
      hydratedSettingsRef.current = true;
      setSelectedMethod(settings.method || DEFAULT_METHOD);
      setFastStartTime(settings.fastStartTime || DEFAULT_START_TIME);
      if (settings.age > 0) {
        setAgeInput(String(settings.age));
      } else if (latestRecordedAge && latestRecordedAge > 0) {
        setAgeInput(String(latestRecordedAge));
      }
    }
  }, [settings, latestRecordedAge]);

  // If no fasting settings exist yet, prefill age from latest Personal Record once available
  useEffect(() => {
    if (
      !hydratedSettingsRef.current &&
      !ageInput &&
      latestRecordedAge &&
      latestRecordedAge > 0
    ) {
      setAgeInput(String(latestRecordedAge));
    }
  }, [latestRecordedAge, ageInput]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.status === 'active') || null,
    [sessions]
  );

  const historySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.status !== 'active')
        .slice()
        .sort((a, b) => b.startTimeMs - a.startTimeMs),
    [sessions]
  );

  // Tick every second while a fast is active
  useEffect(() => {
    if (!activeSession) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  // Trigger in-app alert + chime (+ browser notification if granted) when fast finishes while app is open
  useEffect(() => {
    if (!activeSession) return;
    if (nowMs >= activeSession.plannedEndTimeMs) {
      if (!alertedIdsRef.current.has(activeSession.id)) {
        alertedIdsRef.current.add(activeSession.id);
        setCompletionAlertSessionId(activeSession.id);
        playCompletionChime();
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          try {
            new window.Notification('Fasting Complete — WTapp', {
              body: `Your ${activeSession.method} (${activeSession.fastingHours}h) fast has finished. Your eating window is now open.`,
              icon: '/pwa-192x192.png',
            });
          } catch {
            // Ignore browser notification restrictions
          }
        }
      }
    }
  }, [activeSession, nowMs]);

  const parsedAge = useMemo(() => {
    const trimmed = ageInput.trim();
    if (!trimmed) return 0;
    const n = Number(trimmed);
    return Number.isInteger(n) && n >= VALIDATION_LIMITS.MIN_AGE && n <= VALIDATION_LIMITS.MAX_AGE
      ? n
      : 0;
  }, [ageInput]);

  // Enforce age lock if either the confirmed Fasting age OR the latest Personal Record age is < 18
  const isUnder18 =
    (parsedAge > 0 && parsedAge < 18) ||
    (parsedAge === 0 && latestRecordedAge !== null && latestRecordedAge > 0 && latestRecordedAge < 18);

  const ageMissing = parsedAge === 0 && !isUnder18;

  const activeMethodInfo = getFastingMethod(
    activeSession ? activeSession.method : selectedMethod
  );

  const schedule = useMemo(
    () => computeFastingSchedule(fastStartTime, getFastingMethod(selectedMethod).fastingHours),
    [fastStartTime, selectedMethod]
  );

  // Timer math
  const timerState = useMemo(() => {
    if (!activeSession) {
      return {
        isRunning: false,
        isComplete: false,
        elapsedMs: 0,
        remainingMs: getFastingMethod(selectedMethod).fastingHours * 3600000,
        totalMs: getFastingMethod(selectedMethod).fastingHours * 3600000,
        progress: 0,
      };
    }
    const totalMs = Math.max(1000, activeSession.plannedEndTimeMs - activeSession.startTimeMs);
    const elapsedMs = Math.max(0, nowMs - activeSession.startTimeMs);
    const remainingMs = Math.max(0, activeSession.plannedEndTimeMs - nowMs);
    const progress = Math.min(1, elapsedMs / totalMs);
    return {
      isRunning: true,
      isComplete: remainingMs === 0,
      elapsedMs,
      remainingMs,
      totalMs,
      progress,
    };
  }, [activeSession, nowMs, selectedMethod]);

  const persistPreferences = async (
    nextMethod: FastingMethodId,
    nextStartTime: string,
    nextAge: number
  ): Promise<void> => {
    try {
      await onSaveSettings({
        method: nextMethod,
        fastStartTime: nextStartTime,
        age: nextAge,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save fasting schedule.');
    }
  };

  const handleSelectMethod = (methodId: FastingMethodId): void => {
    setSelectedMethod(methodId);
    setErrorMsg(null);
    void persistPreferences(methodId, fastStartTime, parsedAge);
  };

  const handleStartTimeChange = (nextTime: string): void => {
    setFastStartTime(nextTime);
    setErrorMsg(null);
    if (VALIDATION_LIMITS.TIME_24H_PATTERN.test(nextTime)) {
      void persistPreferences(selectedMethod, nextTime, parsedAge);
    }
  };

  const handleSaveAge = (): void => {
    setErrorMsg(null);
    void persistPreferences(selectedMethod, fastStartTime, parsedAge);
  };

  const handleRequestNotifications = async (): Promise<void> => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      // Ignore permission request errors
    }
  };

  const handleStartFast = async (): Promise<void> => {
    setErrorMsg(null);
    if (isUnder18) {
      setErrorMsg('The fasting timer is turned off for users under 18 for safety.');
      return;
    }
    if (parsedAge < 18) {
      setErrorMsg('Please enter your age (18 or older) before starting a fast.');
      return;
    }

    const method = getFastingMethod(selectedMethod);
    const startTimeMs = Date.now();
    const plannedEndTimeMs = startTimeMs + method.fastingHours * 3600000;

    setSubmitting(true);
    try {
      await persistPreferences(selectedMethod, fastStartTime, parsedAge);
      await onStartFast({
        method: method.id,
        fastingHours: method.fastingHours,
        eatingHours: method.eatingHours,
        startTimeMs,
        plannedEndTimeMs,
      });
      setCompletionAlertSessionId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start fasting timer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStopFast = async (): Promise<void> => {
    if (!activeSession) return;
    setErrorMsg(null);
    const endTimeMs = Math.max(activeSession.startTimeMs, Date.now());
    const completedFull = endTimeMs >= activeSession.plannedEndTimeMs;

    setSubmitting(true);
    try {
      await onStopFast(activeSession, endTimeMs, completedFull);
      setCompletionAlertSessionId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not stop fasting timer.');
    } finally {
      setSubmitting(false);
    }
  };

  // Progress ring SVG constants
  const ringSize = 232;
  const strokeWidth = 12;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - timerState.progress);

  const showCompletedBanner =
    activeSession &&
    (completionAlertSessionId === activeSession.id || timerState.isComplete);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Fasting
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
            Track fasting windows, automatic meal schedules, and session history
          </p>
        </div>

        {notifPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={handleRequestNotifications}
            disabled={notifPermission === 'granted'}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] disabled:opacity-75 transition-colors self-start whitespace-nowrap"
          >
            {notifPermission === 'granted' ? (
              <>
                <BellRing className="h-4 w-4 text-emerald-500" />
                Open-app alerts on
              </>
            ) : (
              <>
                <Bell className="h-4 w-4" />
                Enable end-of-fast alert
              </>
            )}
          </button>
        )}
      </div>

      {/* Prominent Safety Note */}
      <section
        role="note"
        aria-label="Fasting safety notice"
        className="rounded-2xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 sm:p-5 flex items-start gap-3"
      >
        <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs sm:text-sm text-amber-950 dark:text-amber-100 leading-relaxed">
          <p className="font-semibold">Safety Note</p>
          <p className="text-amber-900 dark:text-amber-200">
            Fasting is not for people under 18, those who are pregnant or breastfeeding, anyone with a history of an eating disorder, or people with diabetes or on medication unless a doctor approves.
          </p>
        </div>
      </section>

      {/* In-app alert when fast ends while the app is open */}
      {showCompletedBanner && activeSession && (
        <div
          role="alert"
          className="rounded-2xl border border-emerald-400/60 dark:border-emerald-700/80 bg-emerald-50 dark:bg-emerald-950/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                Your {activeSession.method} fast is complete!
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-200 mt-0.5">
                Target of {activeSession.fastingHours} hours reached. Tap Stop Fast to save this completed session to your history.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStopFast}
              disabled={submitting}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Finish & Save
            </button>
            <button
              type="button"
              onClick={() => setCompletionAlertSessionId(null)}
              aria-label="Dismiss completion alert"
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Timer Card */}
        <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                {activeSession
                  ? timerState.isComplete
                    ? 'Fast Complete'
                    : 'Fasting in Progress'
                  : 'Fasting Timer'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#8E98A8]">
                {activeMethodInfo.label} · {activeMethodInfo.fastingHours}h fast / {activeMethodInfo.eatingHours}h eat
              </p>
            </div>
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] text-zinc-800 dark:text-[#CBD5E1] tabular-nums">
              {Math.round(timerState.progress * 100)}%
            </span>
          </div>

          {/* Age Verification for Timer Safety */}
          <div className="w-full mb-5 rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="fasting-age"
                className="text-xs font-medium text-zinc-700 dark:text-[#CBD5E1]"
              >
                Your Age
                <span className="block text-[11px] font-normal text-zinc-500 dark:text-[#8E98A8]">
                  Required to unlock the timer (18+)
                </span>
              </label>
              <input
                id="fasting-age"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={ageInput}
                onChange={(e) => {
                  setAgeInput(e.target.value.replace(/[^0-9]/g, ''));
                  setErrorMsg(null);
                }}
                onBlur={handleSaveAge}
                placeholder="Age"
                className="w-24 min-h-[42px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] px-3 py-2 text-center text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
            {isUnder18 && (
              <p className="mt-2.5 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Timer is turned off for users under 18. Growing bodies should not fast—focus on balanced meals and consult a doctor if needed.
                </span>
              </p>
            )}
          </div>

          {/* Progress Ring */}
          <div className="relative my-2 flex items-center justify-center">
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="-rotate-90"
              role="img"
              aria-label={`Fasting progress ring at ${Math.round(timerState.progress * 100)} percent`}
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                className="stroke-zinc-200 dark:stroke-[#1E242E]"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className={`transition-[stroke-dashoffset] duration-500 ${
                  timerState.isComplete
                    ? 'stroke-emerald-500'
                    : 'stroke-zinc-900 dark:stroke-[#D5DCE6]'
                }`}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#8E98A8]">
                {activeSession
                  ? timerState.isComplete
                    ? 'Goal Reached'
                    : 'Time Remaining'
                  : 'Target Fast'}
              </span>
              <span className="mt-1 font-mono text-3xl sm:text-4xl font-bold tabular-nums tracking-tight text-zinc-950 dark:text-white">
                {formatCountdown(timerState.remainingMs)}
              </span>
              <span className="mt-1.5 text-xs font-mono tabular-nums text-zinc-500 dark:text-[#8E98A8]">
                {activeSession
                  ? `Elapsed ${formatCountdown(timerState.elapsedMs)}`
                  : `${activeMethodInfo.fastingHours}h 00m window`}
              </span>
            </div>
          </div>

          {activeSession && (
            <div className="w-full mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-3">
                <span className="text-zinc-500 dark:text-[#8E98A8] block">Started</span>
                <span className="font-mono font-semibold text-zinc-900 dark:text-[#E2E8F0] tabular-nums">
                  {formatDateTimeShort(activeSession.startTimeMs)}
                </span>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-3">
                <span className="text-zinc-500 dark:text-[#8E98A8] block">Ends</span>
                <span className="font-mono font-semibold text-zinc-900 dark:text-[#E2E8F0] tabular-nums">
                  {formatDateTimeShort(activeSession.plannedEndTimeMs)}
                </span>
              </div>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="w-full mt-4 text-xs text-rose-600 dark:text-rose-400 text-center">
              {errorMsg}
            </p>
          )}

          {/* Start / Stop Controls */}
          <div className="w-full mt-5 flex gap-2.5">
            {!activeSession ? (
              <button
                type="button"
                onClick={handleStartFast}
                disabled={submitting || loading || isUnder18 || ageMissing}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] px-5 py-3 text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Play className="h-4 w-4" />
                {isUnder18
                  ? 'Timer Disabled (Under 18)'
                  : ageMissing
                    ? 'Enter Age to Start'
                    : submitting
                      ? 'Starting...'
                      : 'Start Fast'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopFast}
                disabled={submitting}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Square className="h-4 w-4" />
                {submitting
                  ? 'Saving...'
                  : timerState.isComplete
                    ? 'Complete & Save Fast'
                    : 'Stop Fast'}
              </button>
            )}
          </div>

          <p className="mt-3 text-[11px] text-center text-zinc-500 dark:text-[#8E98A8]">
            Your active start time is saved to your account, so refreshing or closing the app keeps the timer accurate.
          </p>
        </section>

        {/* Schedule, Methods, Closed-App Notification Note & History */}
        <div className="lg:col-span-7 space-y-6">
          {/* Method Selector */}
          <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                Fasting Method
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5">
                Format: fasting hours : eating hours
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {FASTING_METHODS.map((m) => {
                const active = selectedMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={Boolean(activeSession)}
                    onClick={() => handleSelectMethod(m.id)}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-center transition-colors disabled:opacity-60 ${
                      active
                        ? 'bg-[#181C24] text-white border-[#181C24] dark:bg-[#D5DCE6] dark:text-[#080A0E] dark:border-[#D5DCE6]'
                        : 'border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] text-zinc-700 dark:text-[#CBD5E1] hover:border-zinc-400 dark:hover:border-[#3D4759]'
                    }`}
                  >
                    <span className="font-mono text-sm font-bold block">{m.label}</span>
                    <span className="text-[10px] opacity-80 block">
                      {m.fastingHours}h / {m.eatingHours}h
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-sm text-zinc-700 dark:text-[#CBD5E1] rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] px-4 py-3">
              <span className="font-mono font-semibold text-zinc-950 dark:text-white mr-1.5">
                {getFastingMethod(selectedMethod).label}:
              </span>
              {getFastingMethod(selectedMethod).description}
            </p>
          </section>

          {/* Daily Schedule Planner */}
          <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                  Daily Schedule
                </h2>
                <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5">
                  Change your fast start time—end time and eating window update automatically
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Clock className="h-4 w-4 text-zinc-500 dark:text-[#8E98A8]" />
                <label htmlFor="fast-start-time" className="text-xs font-medium text-zinc-600 dark:text-[#CBD5E1] whitespace-nowrap">
                  Fast starts
                </label>
                <input
                  id="fast-start-time"
                  type="time"
                  value={fastStartTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3 py-1.5 text-sm font-mono text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-[#8E98A8]">
                  Fasting Window ({getFastingMethod(selectedMethod).fastingHours}h)
                </span>
                <p className="mt-1.5 font-mono text-base font-bold text-zinc-950 dark:text-white tabular-nums">
                  {schedule.fastStartLabel} – {schedule.fastEndLabel}
                  {schedule.fastEndsNextDay ? ' (next day)' : ''}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-[#8E98A8]">
                  Eating Window ({getFastingMethod(selectedMethod).eatingHours}h)
                </span>
                <p className="mt-1.5 font-mono text-base font-bold text-zinc-950 dark:text-white tabular-nums">
                  {schedule.eatingStartLabel} – {schedule.eatingEndLabel}
                  {schedule.eatingEndsNextDay ? ' (next day)' : ''}
                </p>
              </div>
            </div>

            {/* Closed-App Background Notification Requirement */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowBgNotificationInfo((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-[#A3B0C2] hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <Info className="h-3.5 w-3.5 shrink-0" />
                {showBgNotificationInfo
                  ? 'Hide closed-app notification details'
                  : 'What is needed for notifications when the app is closed?'}
              </button>

              {showBgNotificationInfo && (
                <div className="mt-2 rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-4 text-xs text-zinc-600 dark:text-[#A3B0C2] space-y-2 leading-relaxed">
                  <p className="font-semibold text-zinc-950 dark:text-white">
                    Sending alerts while WTapp is closed requires Web Push + a server scheduler:
                  </p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>
                      A backend push service (e.g., Firebase Cloud Messaging or Web Push with VAPID keys) so a server can trigger alerts when your browser tab is not running.
                    </li>
                    <li>
                      A scheduled job (e.g., Firebase Cloud Functions / Cloud Scheduler) that checks each active fast&apos;s <span className="font-mono">plannedEndTimeMs</span> and dispatches the push message.
                    </li>
                    <li>
                      A Service Worker <span className="font-mono">push</span> event listener (WTapp already includes a PWA service worker) plus the user&apos;s saved push subscription token in Firestore.
                    </li>
                  </ul>
                  <p>
                    Right now, WTapp shows an in-app alert banner, plays a gentle chime, and sends a browser notification if enabled while the app is open.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Fasting History */}
          <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                Fasting History ·{' '}
                <span className="font-mono tabular-nums text-sm font-normal text-zinc-500 dark:text-[#8E98A8]">
                  {historySessions.length}
                </span>
              </h2>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 rounded-xl bg-zinc-100 dark:bg-[#161B24] animate-pulse"
                  />
                ))}
              </div>
            ) : historySessions.length === 0 ? (
              <div className="py-10 text-center text-sm text-zinc-500 dark:text-[#8E98A8]">
                No completed fasts yet. Start a fast when you&apos;re ready to build your history.
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
                {historySessions.map((session) => {
                  const durationMs = Math.max(0, session.endTimeMs - session.startTimeMs);
                  return (
                    <li key={session.id} className="py-4 first:pt-1 last:pb-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-zinc-950 dark:text-white">
                              {session.method}
                            </span>
                            <span className="font-mono text-sm font-semibold tabular-nums text-zinc-700 dark:text-[#CBD5E1]">
                              {formatDurationShort(durationMs)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                                session.completedFull
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                                  : 'bg-zinc-200 text-zinc-700 dark:bg-[#1D232E] dark:text-[#A3B0C2]'
                              }`}
                            >
                              {session.completedFull ? 'Completed' : 'Stopped Early'}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-[#8E98A8] tabular-nums">
                            {formatDateTimeShort(session.startTimeMs)} →{' '}
                            {formatDateTimeShort(session.endTimeMs)}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {confirmDeleteId === session.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteSession(session.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-500 transition-colors whitespace-nowrap"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(session.id)}
                              aria-label={`Delete fasting session from ${formatDateTimeShort(session.startTimeMs)}`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-rose-600 dark:text-[#8E98A8] dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
