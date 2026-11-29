import React, { useEffect, useState } from 'react';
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
  Moon,
  NotebookPen,
  Sun,
} from 'lucide-react';
import { AlmanacTab } from './components/AlmanacTab';
import { DashboardTab } from './components/DashboardTab';
import { DonateTab } from './components/DonateTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JotterTab } from './components/JotterTab';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlannerTab } from './components/PlannerTab';
import { PWAInstallButton } from './components/PWAInstallButton';
import { WTappLogo } from './components/WTappLogo';
import { isAdminEmail } from './config/admin';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import type {
  DonationConfig,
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

  const [jotterDraft, setJotterDraft] = useState<WorkoutFormDraft | null>(null);
  const [plannerDraft, setPlannerDraft] = useState<WorkoutFormDraft | null>(null);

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
      setWorkoutsLoading(false);
      setPlansLoading(false);
      return;
    }

    setWorkoutsLoading(true);
    setPlansLoading(true);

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

  const isAdmin = isAdminEmail(user?.email);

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

  const handleSignOut = async (): Promise<void> => {
    setWorkouts([]);
    setPlans([]);
    setDonationConfig(null);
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
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#0C0F14] px-4 py-6 justify-between">
        <div className="space-y-8">
          <div className="px-2">
            <WTappLogo size="md" subtitle="Forged Iron Tracker" />
          </div>

          <nav aria-label="Primary navigation" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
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
          </nav>
        </div>

        <div className="pt-5 border-t border-zinc-200 dark:border-[#222833] space-y-3">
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

      {/* Mobile Sticky Top Header + Upper Tabs */}
      <header className="md:hidden sticky top-0 z-40 border-b border-zinc-200 dark:border-[#222833] bg-white/95 dark:bg-[#0C0F14]/95 backdrop-blur-md">
        <div className="h-14 px-3.5 flex items-center justify-between gap-2">
          <WTappLogo size="sm" />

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
                  onClick={() => setActiveTab(item.id)}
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
