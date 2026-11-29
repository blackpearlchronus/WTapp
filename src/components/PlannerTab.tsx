import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDays,
  formatDisplayDate,
  getMonthGridDates,
  getTodayDateString,
  getWeekDates,
  parseDateLocal,
} from '../lib/dateUtils';
import {
  formatMetricNumber,
  getEntryRepsPerSet,
  getEntrySets,
  getEntryTotalReps,
  getEntryVolume,
} from '../lib/workoutMetrics';
import exercisesData from '../data/exercises.json';
import {
  EQUIPMENT_CATEGORIES,
  VALIDATION_LIMITS,
  type EquipmentCategory,
  type PlannedWorkout,
  type PlannerViewMode,
  type WeightUnit,
  type WorkoutFormDraft,
} from '../types/workout';

interface PlannerTabProps {
  plans: PlannedWorkout[];
  loading: boolean;
  prefillDraft: WorkoutFormDraft | null;
  onClearPrefill: () => void;
  onAddPlan: (
    data: Omit<PlannedWorkout, 'id' | 'uid' | 'done' | 'copiedToJotter' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdatePlan: (
    id: string,
    data: Omit<PlannedWorkout, 'id' | 'uid' | 'done' | 'copiedToJotter' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onTogglePlanDone: (plan: PlannedWorkout, nextDone: boolean) => Promise<void>;
  onCopyPlanToJotter: (plan: PlannedWorkout) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const PlannerTab: React.FC<PlannerTabProps> = ({
  plans,
  loading,
  prefillDraft,
  onClearPrefill,
  onAddPlan,
  onUpdatePlan,
  onTogglePlanDone,
  onCopyPlanToJotter,
  onDeletePlan,
}) => {
  const [viewMode, setViewMode] = useState<PlannerViewMode>('weekly');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Form state
  const [date, setDate] = useState<string>(getTodayDateString());
  const [exerciseName, setExerciseName] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [sets, setSets] = useState<string>('');
  const [reps, setReps] = useState<string>('');
  const [unit, setUnit] = useState<WeightUnit>('LBS');
  const [equipment, setEquipment] = useState<EquipmentCategory>('Barbell');
  const [notes, setNotes] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Copy-to-Jotter prompt after marking a planned workout Done
  const [copyPromptPlan, setCopyPromptPlan] = useState<PlannedWorkout | null>(null);
  const [copying, setCopying] = useState<boolean>(false);

  useEffect(() => {
    if (prefillDraft) {
      setEditingId(null);
      setDate(prefillDraft.date || selectedDate || getTodayDateString());
      setExerciseName(prefillDraft.exerciseName);
      setWeight(prefillDraft.weight !== undefined ? String(prefillDraft.weight) : '');
      setSets(prefillDraft.sets !== undefined && prefillDraft.sets > 0 ? String(prefillDraft.sets) : '');
      setReps(prefillDraft.reps !== undefined && prefillDraft.reps > 0 ? String(prefillDraft.reps) : '');
      setUnit(prefillDraft.unit || 'LBS');
      setEquipment(prefillDraft.equipment || 'Barbell');
      setNotes(prefillDraft.notes || '');
      onClearPrefill();
    }
  }, [prefillDraft, selectedDate, onClearPrefill]);

  const exerciseSuggestions = useMemo(() => {
    const set = new Set<string>();
    exercisesData.forEach((ex) => set.add(ex.name));
    plans.forEach((p) => set.add(p.exerciseName));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [plans]);

  const plansByDate = useMemo(() => {
    const map = new Map<string, PlannedWorkout[]>();
    for (const p of plans) {
      const list = map.get(p.date) || [];
      list.push(p);
      map.set(p.date, list);
    }
    return map;
  }, [plans]);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const monthGrid = useMemo(
    () => getMonthGridDates(calendarMonth.year, calendarMonth.month),
    [calendarMonth]
  );

  const monthTitle = useMemo(() => {
    const d = new Date(calendarMonth.year, calendarMonth.month, 1);
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }, [calendarMonth]);

  const visiblePlans = useMemo(() => {
    if (viewMode === 'daily') {
      return plans.filter((p) => p.date === selectedDate);
    }
    if (viewMode === 'weekly') {
      const weekSet = new Set(weekDates);
      return plans
        .filter((p) => weekSet.has(p.date))
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date));
    }
    return plans.filter((p) => p.date === selectedDate);
  }, [plans, viewMode, selectedDate, weekDates]);

  const resetForm = (targetDate?: string): void => {
    setEditingId(null);
    setDate(targetDate || selectedDate || getTodayDateString());
    setExerciseName('');
    setWeight('');
    setSets('');
    setReps('');
    setUnit('LBS');
    setEquipment('Barbell');
    setNotes('');
    setFormError(null);
  };

  const handleEdit = (plan: PlannedWorkout): void => {
    if (plan.done) return;
    setEditingId(plan.id);
    setDate(plan.date);
    setExerciseName(plan.exerciseName);
    setWeight(String(plan.weight));
    setSets(plan.sets !== undefined ? String(plan.sets) : '');
    setReps(plan.reps !== undefined ? String(plan.reps) : '');
    setUnit(plan.unit);
    setEquipment(plan.equipment);
    setNotes(plan.notes);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = exerciseName.trim();
    const trimmedNotes = notes.trim();
    const trimmedWeight = weight.trim();
    const parsedWeight = trimmedWeight === '' ? 0 : Number(trimmedWeight);

    const trimmedReps = reps.trim();
    const parsedReps = trimmedReps === '' ? 0 : Number(trimmedReps);

    const trimmedSets = sets.trim();
    const parsedSets =
      trimmedSets === '' ? (parsedReps > 0 ? 1 : 0) : Number(trimmedSets);

    if (!VALIDATION_LIMITS.DATE_PATTERN.test(date)) {
      setFormError('Please select a valid future or target date.');
      return;
    }
    if (!trimmedName || trimmedName.length > VALIDATION_LIMITS.MAX_EXERCISE_NAME_LENGTH) {
      setFormError(
        `Exercise name must be between 1 and ${VALIDATION_LIMITS.MAX_EXERCISE_NAME_LENGTH} characters.`
      );
      return;
    }
    if (
      !Number.isFinite(parsedWeight) ||
      parsedWeight < 0 ||
      parsedWeight > VALIDATION_LIMITS.MAX_WEIGHT
    ) {
      setFormError(`Weight must be a number between 0 and ${VALIDATION_LIMITS.MAX_WEIGHT}.`);
      return;
    }
    if (
      !Number.isInteger(parsedSets) ||
      parsedSets < 0 ||
      parsedSets > VALIDATION_LIMITS.MAX_SETS
    ) {
      setFormError(`Sets must be a whole number between 0 and ${VALIDATION_LIMITS.MAX_SETS}.`);
      return;
    }
    if (
      !Number.isInteger(parsedReps) ||
      parsedReps < 0 ||
      parsedReps > VALIDATION_LIMITS.MAX_REPS
    ) {
      setFormError(`Reps must be a whole number between 0 and ${VALIDATION_LIMITS.MAX_REPS}.`);
      return;
    }
    if (trimmedNotes.length > VALIDATION_LIMITS.MAX_NOTES_LENGTH) {
      setFormError(`Notes cannot exceed ${VALIDATION_LIMITS.MAX_NOTES_LENGTH} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date,
        exerciseName: trimmedName,
        weight: parsedWeight,
        sets: parsedSets,
        reps: parsedReps,
        unit,
        equipment,
        notes: trimmedNotes,
      };
      if (editingId) {
        await onUpdatePlan(editingId, payload);
      } else {
        await onAddPlan(payload);
      }
      setSelectedDate(date);
      resetForm(date);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save planned workout.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkDone = async (plan: PlannedWorkout): Promise<void> => {
    const nextDone = !plan.done;
    await onTogglePlanDone(plan, nextDone);
    if (nextDone && !plan.copiedToJotter) {
      setCopyPromptPlan({ ...plan, done: true });
    }
  };

  const handleConfirmCopy = async (): Promise<void> => {
    if (!copyPromptPlan) return;
    setCopying(true);
    try {
      await onCopyPlanToJotter(copyPromptPlan);
      setCopyPromptPlan(null);
    } finally {
      setCopying(false);
    }
  };

  const shiftMonth = (delta: number): void => {
    setCalendarMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleSelectDate = (dateStr: string): void => {
    setSelectedDate(dateStr);
    if (!editingId) {
      setDate(dateStr);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Workout Planner
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
            Schedule upcoming sessions and copy completed workouts into Jotter
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-1 self-start"
          role="group"
          aria-label="Planner view mode"
        >
          {(['daily', 'weekly', 'monthly'] as PlannerViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 ${
                viewMode === mode
                  ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                  : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar / Schedule Strip */}
      {viewMode === 'monthly' ? (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              {monthTitle}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const today = getTodayDateString();
                  const now = new Date();
                  setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
                  handleSelectDate(today);
                }}
                className="min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-[#2C3442] text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-zinc-500 dark:text-[#8E98A8] mb-2">
            {WEEKDAY_HEADERS.map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthGrid.map(({ dateStr, inMonth }) => {
              const dayPlans = plansByDate.get(dateStr) || [];
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === getTodayDateString();
              const dayNum = Number(dateStr.slice(-2));
              const allDone = dayPlans.length > 0 && dayPlans.every((p) => p.done);

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => handleSelectDate(dateStr)}
                  className={`min-h-[56px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-zinc-900 bg-zinc-900/10 dark:border-[#CBD5E1] dark:bg-[#CBD5E1]/10'
                      : 'border-zinc-100 dark:border-[#1D222C] hover:border-zinc-300 dark:hover:border-[#353E4E]'
                  } ${!inMonth ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'font-bold text-zinc-950 dark:text-white underline underline-offset-4'
                          : 'text-zinc-700 dark:text-[#CBD5E1]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayPlans.length > 0 && (
                      <span
                        className={`font-mono text-[11px] tabular-nums font-semibold ${
                          allDone
                            ? 'text-zinc-950 dark:text-white'
                            : 'text-zinc-500 dark:text-[#8E98A8]'
                        }`}
                      >
                        {dayPlans.length}
                      </span>
                    )}
                  </div>
                  {dayPlans.length > 0 && (
                    <p className="hidden sm:block text-[11px] text-zinc-600 dark:text-[#8E98A8] truncate w-full">
                      {dayPlans[0].exerciseName}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-950 dark:text-white">
              <CalendarIcon className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
              <span>
                {viewMode === 'daily'
                  ? formatDisplayDate(selectedDate)
                  : `Week of ${formatDisplayDate(weekDates[0])}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  handleSelectDate(addDays(selectedDate, viewMode === 'daily' ? -1 : -7))
                }
                aria-label="Previous period"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSelectDate(getTodayDateString())}
                className="min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-[#2C3442] text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSelectDate(addDays(selectedDate, viewMode === 'daily' ? 1 : 7))
                }
                aria-label="Next period"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-zinc-300 dark:border-[#2C3442] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekDates.map((dStr) => {
              const d = parseDateLocal(dStr);
              const dayName = d.toLocaleDateString(undefined, { weekday: 'short' });
              const dayNum = d.getDate();
              const count = (plansByDate.get(dStr) || []).length;
              const isSelected = dStr === selectedDate;
              return (
                <button
                  key={dStr}
                  type="button"
                  onClick={() => handleSelectDate(dStr)}
                  className={`min-h-[58px] rounded-xl border p-2 flex flex-col items-center justify-center transition-colors ${
                    isSelected
                      ? 'border-[#181C24] bg-[#181C24] text-white dark:border-[#D5DCE6] dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                      : 'border-zinc-200 dark:border-[#222833] hover:border-zinc-300 dark:hover:border-[#353E4E] text-zinc-700 dark:text-[#CBD5E1]'
                  }`}
                >
                  <span className="text-[11px] opacity-80">{dayName}</span>
                  <span className="font-mono text-sm font-semibold tabular-nums mt-0.5">
                    {dayNum}
                  </span>
                  {count > 0 && (
                    <span
                      className={`font-mono text-[10px] mt-0.5 tabular-nums ${
                        isSelected ? 'opacity-80' : 'text-zinc-600 dark:text-[#8E98A8]'
                      }`}
                    >
                      {count} {count === 1 ? 'plan' : 'plans'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Panel */}
        <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              {editingId ? 'Edit Planned Workout' : 'Schedule Workout'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="planner-date" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Target Date
              </label>
              <input
                id="planner-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>

            <div>
              <label htmlFor="planner-exercise" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Workout / Exercise Name
              </label>
              <input
                id="planner-exercise"
                type="text"
                list="planner-exercise-suggestions"
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                maxLength={VALIDATION_LIMITS.MAX_EXERCISE_NAME_LENGTH}
                placeholder="e.g., Barbell Back Squat"
                required
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
              <datalist id="planner-exercise-suggestions">
                {exerciseSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="planner-weight" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Target Weight
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  id="planner-weight"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={weight}
                  onChange={(e) => {
                    const normalized = e.target.value
                      .replace(/,/g, '.')
                      .replace(/[^0-9.]/g, '');
                    const dotIndex = normalized.indexOf('.');
                    const sanitized =
                      dotIndex === -1
                        ? normalized
                        : `${normalized.slice(0, dotIndex + 1)}${normalized
                            .slice(dotIndex + 1)
                            .replace(/\./g, '')}`;
                    setWeight(sanitized);
                  }}
                  placeholder="Enter weight (e.g. 135 or 62.5)"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
                <div className="inline-flex rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] p-1 shrink-0">
                  {(['LBS', 'KG'] as WeightUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`min-h-[34px] px-3 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        unit === u
                          ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                          : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="planner-sets" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                  Target Sets
                </label>
                <input
                  id="planner-sets"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={sets}
                  onChange={(e) => setSets(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 3"
                  className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>

              <div>
                <label htmlFor="planner-reps" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                  Target Reps
                </label>
                <input
                  id="planner-reps"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={reps}
                  onChange={(e) => setReps(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 10"
                  className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="planner-equipment" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Equipment Category
              </label>
              <select
                id="planner-equipment"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value as EquipmentCategory)}
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                {EQUIPMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="planner-notes" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Notes
              </label>
              <textarea
                id="planner-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={VALIDATION_LIMITS.MAX_NOTES_LENGTH}
                placeholder="Warm-up targets or coaching cues..."
                className="w-full rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Save Plan'
                  : 'Add to Planner'}
            </button>
          </form>
        </section>

        {/* Planned List Panel */}
        <section className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                {viewMode === 'weekly'
                  ? 'Planned This Week'
                  : `Planned for ${formatDisplayDate(selectedDate)}`}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5 tabular-nums">
                {visiblePlans.length} {visiblePlans.length === 1 ? 'workout' : 'workouts'} scheduled
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl bg-zinc-100 dark:bg-[#161B24] animate-pulse" />
              ))}
            </div>
          ) : visiblePlans.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500 dark:text-[#8E98A8]">
              No workouts planned for this {viewMode === 'weekly' ? 'week' : 'day'}.
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
              {visiblePlans.map((plan) => {
                const planSets = getEntrySets(plan);
                const planReps = getEntryRepsPerSet(plan);
                const totalReps = getEntryTotalReps(plan);
                const volume = getEntryVolume(plan, plan.unit);

                return (
                  <li key={plan.id} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h3
                            className={`text-sm font-semibold ${
                              plan.done
                                ? 'line-through text-zinc-400 dark:text-[#636D7E]'
                                : 'text-zinc-950 dark:text-[#EDF1F7]'
                            }`}
                          >
                            {plan.exerciseName}
                          </h3>
                          <span className="font-mono text-sm font-semibold tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
                            {plan.weight} {plan.unit}
                            {(planSets > 0 || planReps > 0) && (
                              <span className="text-zinc-500 dark:text-[#8E98A8]">
                                {' '}· {planSets} × {planReps}
                              </span>
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-1 tabular-nums">
                          {formatDisplayDate(plan.date)} · {plan.equipment}
                          {totalReps > 0 && ` · ${formatMetricNumber(totalReps)} reps`}
                          {volume > 0 && ` · ${formatMetricNumber(volume)} ${plan.unit} vol`}
                          {plan.done ? ' · Done' : ''}
                          {plan.copiedToJotter ? ' · Copied to Jotter' : ''}
                        </p>
                        {plan.notes && (
                          <p className="mt-2 text-sm text-zinc-700 dark:text-[#B4BECB] whitespace-pre-wrap break-words">
                            {plan.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMarkDone(plan)}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            plan.done
                              ? 'bg-zinc-900/10 dark:bg-[#1D232E] text-zinc-900 dark:text-[#E2E8F0] border border-zinc-300 dark:border-[#353E4E]'
                              : 'bg-[#181C24] dark:bg-[#D5DCE6] text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {plan.done ? 'Done' : 'Mark Done'}
                        </button>

                        {plan.done && !plan.copiedToJotter && (
                          <button
                            type="button"
                            onClick={() => setCopyPromptPlan(plan)}
                            className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-zinc-300 dark:border-[#2C3442] px-3 text-xs font-medium text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
                          >
                            Copy to Jotter
                          </button>
                        )}

                        {!plan.done && (
                          <button
                            type="button"
                            onClick={() => handleEdit(plan)}
                            aria-label={`Edit ${plan.exerciseName}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}

                        {confirmDeleteId === plan.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeletePlan(plan.id);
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
                            onClick={() => setConfirmDeleteId(plan.id)}
                            aria-label={`Delete ${plan.exerciseName}`}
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

      {/* Copy to Jotter Prompt Modal */}
      {copyPromptPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="copy-jotter-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2A313E] bg-white dark:bg-[#101318] p-6">
            <h3
              id="copy-jotter-title"
              className="font-display text-lg font-semibold text-zinc-950 dark:text-white"
            >
              Copy completed workout to Jotter?
            </h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-[#8E98A8]">
              Add <span className="font-semibold text-zinc-950 dark:text-[#EDF1F7]">{copyPromptPlan.exerciseName}</span> ({copyPromptPlan.weight} {copyPromptPlan.unit}
              {getEntryTotalReps(copyPromptPlan) > 0
                ? ` · ${getEntrySets(copyPromptPlan)} × ${getEntryRepsPerSet(copyPromptPlan)}`
                : ''}
              {' '}· {copyPromptPlan.equipment}) to your Jotter logs so it counts toward your dashboard stats and streaks.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={() => setCopyPromptPlan(null)}
                disabled={copying}
                className="min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-[#2C3442] text-sm font-medium text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
              >
                Keep in Planner Only
              </button>
              <button
                type="button"
                onClick={handleConfirmCopy}
                disabled={copying}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {copying ? 'Copying...' : 'Copy to Jotter'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
