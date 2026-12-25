import React, { useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BookOpen,
  Calendar,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Scale,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { AlmanacTab } from './components/AlmanacTab';
import { DashboardTab } from './components/DashboardTab';
import { DonateTab } from './components/DonateTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FastingTab } from './components/FastingTab';
import { JotterTab } from './components/JotterTab';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PersonalRecordTab } from './components/PersonalRecordTab';
import { PlannerTab } from './components/PlannerTab';
import { PWAInstallButton } from './components/PWAInstallButton';
import { WTappLogo } from './components/WTappLogo';
import { isAdminUser } from './config/admin';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import type {
  DonationConfig,
  FastingMethodId,
  FastingSession,
  FastingSettings,
  PersonalRecordEntry,
  PlannedWorkout,
  TabId,
  WorkoutEntry,
  WorkoutFormDraft,
} from './types/workout';

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'jotter', label: 'Jotter', mobileLabel: 'Jotter', icon: NotebookPen },
  { id: 'planner', label: 'Workout Planner', mobileLabel: 'Planner', icon: Calendar },
  { id: 'almanac', label: 'Exercise Almanac', mobileLabel: 'Almanac', icon: BookOpen },
  { id: 'donate', label: 'Donate', mobileLabel: 'Donate', icon: Heart },
];

const SIDE_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'personal-record', label: 'Personal Record', icon: Scale },
  { id: 'fasting', label: 'Fasting', icon: Timer },
];

function WTappShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem('wtapp_theme');
    return saved ? saved === 'dark' : true;
  });

  const [workouts, setWorkouts] = useState<WorkoutEntry[]>([]);
  const [workoutsLoading, setWorkoutsLoading] = useState<boolean>(true);

  const [plans, setPlans] = useState<PlannedWorkout[]>([]);
  const [plansLoading, setPlansLoading] = useState<boolean>(true);

  const [donationConfig, setDonationConfig] = useState<DonationConfig | null>(null);

  const [personalRecords, setPersonalRecords] = useState<PersonalRecordEntry[]>([]);
  const [personalRecordsLoading, setPersonalRecordsLoading] = useState<boolean>(true);

  const [fastingSessions, setFastingSessions] = useState<FastingSession[]>([]);
  const [fastingSessionsLoading, setFastingSessionsLoading] = useState<boolean>(true);
  const [fastingSettings, setFastingSettings] = useState<FastingSettings | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [jotterDraft, setJotterDraft] = useState<WorkoutFormDraft | null>(null);
  const [plannerDraft, setPlannerDraft] = useState<WorkoutFormDraft | null>(null);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Share latest age from Personal Record with Fasting tab for under-18 safety check
  const latestRecordedAge = useMemo(() => {
    if (personalRecords.length === 0) return null;
    const latest = personalRecords
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    return latest?.age > 0 ? latest.age : null;
  }, [personalRecords]);

  const handleSelectTab = (tab: TabId): void => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      window.localStorage.setItem('wtapp_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('wtapp_theme', 'light');
    }
  }, [isDark]);

  const syncUserProfile = (nextUser: User): void => {
    if (!nextUser.email) return;
    const profilePath = `users/${nextUser.uid}`;
    void setDoc(
      doc(db, 'users', nextUser.uid),
      {
        uid: nextUser.uid,
        displayName: (nextUser.displayName || '').slice(0, 120),
        email: nextUser.email,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch((err) => {
      console.error('Profile sync error:', err, profilePath);
    });
  };

  // Auth listener, persisted auto sign-in restoration, redirect completion, & profile upsert
  useEffect(() => {
    let mounted = true;
    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (mounted && !settled) {
        setAuthReady(true);
      }
    }, 3000);

    void auth.authStateReady().then(() => {
      if (!mounted) return;
      if (auth.currentUser) {
        setUser(auth.currentUser);
        setAuthReady(true);
        syncUserProfile(auth.currentUser);
      }
    });

    const hadPendingRedirect =
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem('wtapp_redirect_pending') === '1';

    void getRedirectResult(auth)
      .then((result) => {
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('wtapp_redirect_pending');
        }
        if (!mounted) return;
        if (result?.user) {
          setUser(result.user);
          setAuthReady(true);
          setAuthError(null);
          syncUserProfile(result.user);
        } else if (hadPendingRedirect && !auth.currentUser) {
          setAuthError(
            'Google redirect sign-in could not complete because your browser blocked cross-site storage on return. Please tap "Sign in with Google" to use popup sign-in (and allow popups if prompted).'
          );
        }
      })
      .catch((err) => {
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('wtapp_redirect_pending');
        }
        if (!mounted) return;
        const msg = err instanceof Error ? err.message : 'Google redirect sign-in failed.';
        setAuthError(msg);
      });

    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (!mounted) return;
      settled = true;
      window.clearTimeout(fallbackTimer);
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setAuthError(null);
        syncUserProfile(nextUser);
      }
    });
    return () => {
      mounted = false;
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  // Firestore listeners (attached ONLY when signed in)
  useEffect(() => {
    if (!authReady || !user) {
      setWorkouts([]);
      setPlans([]);
      setDonationConfig(null);
      setPersonalRecords([]);
      setFastingSessions([]);
      setFastingSettings(null);
      setWorkoutsLoading(false);
      setPlansLoading(false);
      setPersonalRecordsLoading(false);
      setFastingSessionsLoading(false);
      return;
    }

    setWorkoutsLoading(true);
    setPlansLoading(true);
    setPersonalRecordsLoading(true);
    setFastingSessionsLoading(true);

    const workoutsPath = `users/${user.uid}/workouts`;
    const workoutsQuery = query(
      collection(db, 'users', user.uid, 'workouts'),
      where('uid', '==', user.uid)
    );

    const unsubWorkouts = onSnapshot(
      workoutsQuery,
      (snap) => {
        const list: WorkoutEntry[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<WorkoutEntry, 'id'>),
          }))
          .sort((a, b) => b.date.localeCompare(a.date));
        setWorkouts(list);
        setWorkoutsLoading(false);
      },
      (err) => {
        setWorkoutsLoading(false);
        handleFirestoreError(err, OperationType.LIST, workoutsPath);
      }
    );

    const plansPath = `users/${user.uid}/plans`;
    const plansQuery = query(
      collection(db, 'users', user.uid, 'plans'),
      where('uid', '==', user.uid)
    );

    const unsubPlans = onSnapshot(
      plansQuery,
      (snap) => {
        const list: PlannedWorkout[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PlannedWorkout, 'id'>),
          }))
          .sort((a, b) => a.date.localeCompare(b.date));
        setPlans(list);
        setPlansLoading(false);
      },
      (err) => {
        setPlansLoading(false);
        handleFirestoreError(err, OperationType.LIST, plansPath);
      }
    );

    const personalRecordsPath = `users/${user.uid}/personalRecords`;
    const personalRecordsQuery = query(
      collection(db, 'users', user.uid, 'personalRecords'),
      where('uid', '==', user.uid)
    );

    const unsubPersonalRecords = onSnapshot(
      personalRecordsQuery,
      (snap) => {
        const list: PersonalRecordEntry[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PersonalRecordEntry, 'id'>),
          }))
          .sort((a, b) => b.date.localeCompare(a.date));
        setPersonalRecords(list);
        setPersonalRecordsLoading(false);
      },
      (err) => {
        setPersonalRecordsLoading(false);
        handleFirestoreError(err, OperationType.LIST, personalRecordsPath);
      }
    );

    const fastingSessionsPath = `users/${user.uid}/fastingSessions`;
    const fastingSessionsQuery = query(
      collection(db, 'users', user.uid, 'fastingSessions'),
      where('uid', '==', user.uid)
    );

    const unsubFastingSessions = onSnapshot(
      fastingSessionsQuery,
      (snap) => {
        const list: FastingSession[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FastingSession, 'id'>),
          }))
          .sort((a, b) => b.startTimeMs - a.startTimeMs);
        setFastingSessions(list);
        setFastingSessionsLoading(false);
      },
      (err) => {
        setFastingSessionsLoading(false);
        handleFirestoreError(err, OperationType.LIST, fastingSessionsPath);
      }
    );

    const fastingSettingsPath = `users/${user.uid}/settings/fasting`;
    const unsubFastingSettings = onSnapshot(
      doc(db, 'users', user.uid, 'settings', 'fasting'),
      (snap) => {
        if (snap.exists()) {
          setFastingSettings(snap.data() as FastingSettings);
        } else {
          setFastingSettings(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, fastingSettingsPath);
      }
    );

    const donationConfigPath = 'appConfig/donations';
    const unsubDonationConfig = onSnapshot(
      doc(db, 'appConfig', 'donations'),
      (snap) => {
        if (snap.exists()) {
          setDonationConfig(snap.data() as DonationConfig);
        } else {
          setDonationConfig(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, donationConfigPath);
      }
    );

    return () => {
      unsubWorkouts();
      unsubPlans();
      unsubPersonalRecords();
      unsubFastingSessions();
      unsubFastingSettings();
      unsubDonationConfig();
    };
  }, [authReady, user]);

  // Workout CRUD handlers
  const handleAddWorkout = async (
    data: Omit<WorkoutEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/workouts`;
    try {
      await addDoc(collection(db, 'users', user.uid, 'workouts'), {
        ...data,
        uid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateWorkout = async (
    id: string,
    data: Omit<WorkoutEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/workouts/${id}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'workouts', id), {
        date: data.date,
        exerciseName: data.exerciseName,
        weight: data.weight,
        sets: data.sets ?? 0,
        reps: data.reps ?? 0,
        unit: data.unit,
        equipment: data.equipment,
        notes: data.notes,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteWorkout = async (id: string): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/workouts/${id}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'workouts', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Planner CRUD handlers
  const handleAddPlan = async (
    data: Omit<PlannedWorkout, 'id' | 'uid' | 'done' | 'copiedToJotter' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/plans`;
    try {
      await addDoc(collection(db, 'users', user.uid, 'plans'), {
        ...data,
        uid: user.uid,
        done: false,
        copiedToJotter: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdatePlan = async (
    id: string,
    data: Omit<PlannedWorkout, 'id' | 'uid' | 'done' | 'copiedToJotter' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/plans/${id}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'plans', id), {
        date: data.date,
        exerciseName: data.exerciseName,
        weight: data.weight,
        sets: data.sets ?? 0,
        reps: data.reps ?? 0,
        unit: data.unit,
        equipment: data.equipment,
        notes: data.notes,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleTogglePlanDone = async (
    plan: PlannedWorkout,
    nextDone: boolean
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/plans/${plan.id}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'plans', plan.id), {
        done: nextDone,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCopyPlanToJotter = async (plan: PlannedWorkout): Promise<void> => {
    if (!user) return;
    const workoutPath = `users/${user.uid}/workouts`;
    const planPath = `users/${user.uid}/plans/${plan.id}`;
    try {
      await addDoc(collection(db, 'users', user.uid, 'workouts'), {
        uid: user.uid,
        date: plan.date,
        exerciseName: plan.exerciseName,
        weight: plan.weight,
        sets: plan.sets ?? 0,
        reps: plan.reps ?? 0,
        unit: plan.unit,
        equipment: plan.equipment,
        notes: plan.notes,
        sourcePlanId: plan.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid, 'plans', plan.id), {
        done: true,
        copiedToJotter: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${workoutPath} -> ${planPath}`);
    }
  };

  const handleDeletePlan = async (id: string): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/plans/${id}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'plans', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const isAdmin = isAdminUser(user);

  // Donation Portal handlers
  const handleSaveDonationConfig = async (
    data: Omit<DonationConfig, 'updatedBy' | 'updatedAt'>
  ): Promise<void> => {
    if (!user || !isAdmin) return;
    const path = 'appConfig/donations';
    try {
      await setDoc(doc(db, 'appConfig', 'donations'), {
        ...data,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  // Personal Record CRUD handlers
  const handleAddPersonalRecord = async (
    data: Omit<PersonalRecordEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/personalRecords`;
    try {
      await addDoc(collection(db, 'users', user.uid, 'personalRecords'), {
        ...data,
        uid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdatePersonalRecord = async (
    id: string,
    data: Omit<PersonalRecordEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/personalRecords/${id}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'personalRecords', id), {
        date: data.date,
        weightKg: data.weightKg,
        weightUnit: data.weightUnit,
        displayWeight: data.displayWeight,
        heightCm: data.heightCm,
        heightUnit: data.heightUnit,
        age: Math.round(data.age),
        cutoffStandard: data.cutoffStandard,
        bmi: data.bmi,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeletePersonalRecord = async (id: string): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/personalRecords/${id}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'personalRecords', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Fasting CRUD handlers
  const handleSaveFastingSettings = async (data: {
    method: FastingMethodId;
    fastStartTime: string;
    age: number;
  }): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/settings/fasting`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'fasting'), {
        uid: user.uid,
        method: data.method,
        fastStartTime: data.fastStartTime,
        age: Math.max(0, Math.min(120, Math.round(data.age))),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleStartFast = async (data: {
    method: FastingMethodId;
    fastingHours: number;
    eatingHours: number;
    startTimeMs: number;
    plannedEndTimeMs: number;
  }): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/fastingSessions`;
    try {
      await addDoc(collection(db, 'users', user.uid, 'fastingSessions'), {
        uid: user.uid,
        method: data.method,
        fastingHours: data.fastingHours,
        eatingHours: data.eatingHours,
        startTimeMs: Math.round(data.startTimeMs),
        plannedEndTimeMs: Math.round(data.plannedEndTimeMs),
        endTimeMs: 0,
        status: 'active',
        completedFull: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleStopFast = async (
    session: FastingSession,
    endTimeMs: number,
    completedFull: boolean
  ): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/fastingSessions/${session.id}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'fastingSessions', session.id), {
        endTimeMs: Math.max(session.startTimeMs, Math.round(endTimeMs)),
        status: completedFull ? 'completed' : 'stopped',
        completedFull,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteFastingSession = async (id: string): Promise<void> => {
    if (!user) return;
    const path = `users/${user.uid}/fastingSessions/${id}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'fastingSessions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSignOut = async (): Promise<void> => {
    setWorkouts([]);
    setPlans([]);
    setDonationConfig(null);
    setPersonalRecords([]);
    setFastingSessions([]);
    setFastingSettings(null);
    setMobileMenuOpen(false);
    setJotterDraft(null);
    setPlannerDraft(null);
    setActiveTab('dashboard');
    setAuthError(null);
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#F1F3F6] dark:bg-[#060709] text-zinc-600 dark:text-[#8E98A8] text-sm">
        <WTappLogo size="lg" showWordmark={false} />
        <span>Loading WTapp...</span>
      </div>
    );
  }

  // Strictly block access to all tabs unless signed in
  if (!user) {
    return (
      <LoginView
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        initialError={authError}
        onAuthSuccess={(signedInUser) => {
          setUser(signedInUser);
          setAuthReady(true);
          setAuthError(null);
          syncUserProfile(signedInUser);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F1F3F6] dark:bg-[#060709] text-zinc-950 dark:text-[#EDF1F7] flex flex-col md:flex-row">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#0C0F14] px-4 py-6 justify-between overflow-y-auto">
        <div className="space-y-7">
          <div className="px-2">
            <WTappLogo size="md" subtitle="Forged Iron Tracker" />
          </div>

          <nav aria-label="Primary navigation" className="space-y-5">
            <div className="space-y-1.5">
              <p className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-[#636D7E]">
                Training
              </p>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E] font-semibold'
                        : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-[#222833] space-y-1.5">
              <p className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-[#636D7E]">
                Side Menu
              </p>
              {SIDE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E] font-semibold'
                        : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        <div className="pt-5 mt-6 border-t border-zinc-200 dark:border-[#222833] space-y-3">
          <PWAInstallButton className="w-full" />

          <div className="flex items-center gap-3 px-2">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Account avatar'}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover border border-zinc-300 dark:border-[#2C3442] shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-full bg-zinc-200 dark:bg-[#1A202B] text-zinc-900 dark:text-[#E2E8F0] border border-zinc-300 dark:border-[#2C3442] flex items-center justify-center text-sm font-semibold shrink-0">
                {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-950 dark:text-[#EDF1F7] truncate">
                {user.displayName || 'Athlete'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-[#8E98A8] truncate">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] px-3 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-In Side Menu Drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        />
        <aside
          aria-label="Side menu"
          className={`absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white dark:bg-[#0C0F14] border-r border-zinc-200 dark:border-[#222833] px-4 py-5 flex flex-col justify-between overflow-y-auto shadow-2xl transition-transform duration-200 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
              <WTappLogo size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Mobile side menu navigation" className="space-y-5">
              <div className="space-y-1.5">
                <p className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-[#636D7E]">
                  Side Menu
                </p>
                {SIDE_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E] font-semibold'
                          : 'text-zinc-700 dark:text-[#CBD5E1] hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-[#222833] space-y-1.5">
                <p className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-[#636D7E]">
                  Training
                </p>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E] font-semibold'
                          : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>

          <div className="pt-4 mt-6 border-t border-zinc-200 dark:border-[#222833] space-y-3">
            <div className="flex items-center gap-3 px-1">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-full object-cover border border-zinc-300 dark:border-[#2C3442] shrink-0"
                />
              ) : (
                <div className="h-9 w-9 rounded-full bg-zinc-200 dark:bg-[#1A202B] text-zinc-900 dark:text-[#E2E8F0] border border-zinc-300 dark:border-[#2C3442] flex items-center justify-center text-sm font-semibold shrink-0">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-950 dark:text-[#EDF1F7] truncate">
                  {user.displayName || 'Athlete'}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-[#8E98A8] truncate">
                  {user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] px-3 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Top Header + Upper Tabs */}
      <header className="md:hidden sticky top-0 z-40 border-b border-zinc-200 dark:border-[#222833] bg-white/95 dark:bg-[#0C0F14]/95 backdrop-blur-md">
        <div className="h-14 px-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open side menu"
              aria-expanded={mobileMenuOpen}
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                SIDE_NAV_ITEMS.some((i) => i.id === activeTab)
                  ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                  : 'text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24]'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>
            <WTappLogo size="sm" />
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton compact className="px-2.5" />
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="border-t border-zinc-100 dark:border-[#1B2029] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 py-1 rounded-xl transition-colors ${
                    active
                      ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E] font-semibold'
                      : 'text-zinc-500 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-10">
        <OfflineIndicator />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeTab === 'dashboard' && (
            <DashboardTab
              workouts={workouts}
              loading={workoutsLoading}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'jotter' && (
            <JotterTab
              workouts={workouts}
              loading={workoutsLoading}
              prefillDraft={jotterDraft}
              onClearPrefill={() => setJotterDraft(null)}
              onAddWorkout={handleAddWorkout}
              onUpdateWorkout={handleUpdateWorkout}
              onDeleteWorkout={handleDeleteWorkout}
            />
          )}

          {activeTab === 'planner' && (
            <PlannerTab
              plans={plans}
              loading={plansLoading}
              prefillDraft={plannerDraft}
              onClearPrefill={() => setPlannerDraft(null)}
              onAddPlan={handleAddPlan}
              onUpdatePlan={handleUpdatePlan}
              onTogglePlanDone={handleTogglePlanDone}
              onCopyPlanToJotter={handleCopyPlanToJotter}
              onDeletePlan={handleDeletePlan}
            />
          )}

          {activeTab === 'almanac' && (
            <AlmanacTab
              onSendToJotter={(draft) => {
                setJotterDraft(draft);
                setActiveTab('jotter');
              }}
              onSendToPlanner={(draft) => {
                setPlannerDraft(draft);
                setActiveTab('planner');
              }}
            />
          )}

          {activeTab === 'donate' && (
            <DonateTab
              config={donationConfig}
              isAdmin={isAdmin}
              onSaveConfig={handleSaveDonationConfig}
            />
          )}

          {activeTab === 'personal-record' && (
            <PersonalRecordTab
              records={personalRecords}
              loading={personalRecordsLoading}
              onAddRecord={handleAddPersonalRecord}
              onUpdateRecord={handleUpdatePersonalRecord}
              onDeleteRecord={handleDeletePersonalRecord}
            />
          )}

          {activeTab === 'fasting' && (
            <FastingTab
              sessions={fastingSessions}
              settings={fastingSettings}
              latestRecordedAge={latestRecordedAge}
              loading={fastingSessionsLoading}
              onSaveSettings={handleSaveFastingSettings}
              onStartFast={handleStartFast}
              onStopFast={handleStopFast}
              onDeleteSession={handleDeleteFastingSession}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WTappShell />
    </ErrorBoundary>
  );
}
