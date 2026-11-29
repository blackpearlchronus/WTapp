import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatDisplayDate, getTodayDateString } from '../lib/dateUtils';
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
  type WeightUnit,
  type WorkoutEntry,
  type WorkoutFormDraft,
} from '../types/workout';

interface JotterTabProps {
  workouts: WorkoutEntry[];
  loading: boolean;
  prefillDraft: WorkoutFormDraft | null;
  onClearPrefill: () => void;
  onAddWorkout: (data: Omit<WorkoutEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateWorkout: (
    id: string,
    data: Omit<WorkoutEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
}

export const JotterTab: React.FC<JotterTabProps> = ({
  workouts,
  loading,
  prefillDraft,
  onClearPrefill,
  onAddWorkout,
  onUpdateWorkout,
  onDeleteWorkout,
}) => {
  const [date, setDate] = useState<string>(getTodayDateString());
  const [exerciseName, setExerciseName] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [sets, setSets] = useState<string>('');
  const [reps, setReps] = useState<string>('');
  const [unit, setUnit] = useState<WeightUnit>('LBS');
  const [equipment, setEquipment] = useState<EquipmentCategory>('Barbell');
  const [notes, setNotes] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (prefillDraft) {
      setEditingId(null);
      setDate(prefillDraft.date || getTodayDateString());
      setExerciseName(prefillDraft.exerciseName);
      setWeight(prefillDraft.weight !== undefined ? String(prefillDraft.weight) : '');
      setSets(prefillDraft.sets !== undefined && prefillDraft.sets > 0 ? String(prefillDraft.sets) : '');
      setReps(prefillDraft.reps !== undefined && prefillDraft.reps > 0 ? String(prefillDraft.reps) : '');
      setUnit(prefillDraft.unit || 'LBS');
      setEquipment(prefillDraft.equipment || 'Barbell');
      setNotes(prefillDraft.notes || '');
      onClearPrefill();
    }
  }, [prefillDraft, onClearPrefill]);

  const exerciseSuggestions = useMemo(() => {
    const set = new Set<string>();
    exercisesData.forEach((ex) => set.add(ex.name));
    workouts.forEach((w) => set.add(w.exerciseName));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [workouts]);

  const filteredWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = workouts.slice().sort((a, b) => b.date.localeCompare(a.date));
    if (!q) return sorted;
    return sorted.filter(
      (w) =>
        w.exerciseName.toLowerCase().includes(q) ||
        w.equipment.toLowerCase().includes(q) ||
        w.notes.toLowerCase().includes(q) ||
        w.date.includes(q)
    );
  }, [workouts, searchQuery]);

  const liveComputation = useMemo(() => {
    const parsedWeight = weight.trim() === '' ? 0 : Number(weight.trim());
    const safeWeight = Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0;
    const rawReps = reps.trim() === '' ? 0 : Number(reps.trim());
    const safeReps = Number.isInteger(rawReps) && rawReps >= 0 ? rawReps : 0;
    const rawSets = sets.trim() === '' ? (safeReps > 0 ? 1 : 0) : Number(sets.trim());
    const safeSets = Number.isInteger(rawSets) && rawSets >= 0 ? rawSets : 0;
    const totalReps = safeSets * safeReps;
    const volume = Math.round(safeWeight * totalReps * 10) / 10;
    return { safeWeight, safeSets, safeReps, totalReps, volume };
  }, [weight, sets, reps]);

  const resetForm = (): void => {
    setEditingId(null);
    setDate(getTodayDateString());
    setExerciseName('');
    setWeight('');
    setSets('');
    setReps('');
    setUnit('LBS');
    setEquipment('Barbell');
    setNotes('');
    setFormError(null);
  };

  const handleEdit = (entry: WorkoutEntry): void => {
    setEditingId(entry.id);
    setDate(entry.date);
    setExerciseName(entry.exerciseName);
    setWeight(String(entry.weight));
    setSets(entry.sets !== undefined ? String(entry.sets) : '');
    setReps(entry.reps !== undefined ? String(entry.reps) : '');
    setUnit(entry.unit);
    setEquipment(entry.equipment);
    setNotes(entry.notes);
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
      setFormError('Please select a valid date.');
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
        await onUpdateWorkout(editingId, payload);
      } else {
        await onAddWorkout(payload);
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save workout.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Workout Jotter
        </h1>
        <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
          Record weights, sets, repetitions, and training notes for dashboard calculations
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Panel */}
        <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              {editingId ? 'Edit Workout Entry' : 'New Workout Entry'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="jotter-date" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Date
              </label>
              <input
                id="jotter-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>

            <div>
              <label htmlFor="jotter-exercise" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Workout / Exercise Name
              </label>
              <input
                id="jotter-exercise"
                type="text"
                list="jotter-exercise-suggestions"
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                maxLength={VALIDATION_LIMITS.MAX_EXERCISE_NAME_LENGTH}
                placeholder="e.g., Barbell Bench Press"
                required
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
              <datalist id="jotter-exercise-suggestions">
                {exerciseSuggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="jotter-weight" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Weight
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  id="jotter-weight"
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

            {/* Sets & Repetitions */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="jotter-sets" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                  Sets
                </label>
                <input
                  id="jotter-sets"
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
                <label htmlFor="jotter-reps" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                  Reps (per set)
                </label>
                <input
                  id="jotter-reps"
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

            {(liveComputation.safeSets > 0 || liveComputation.safeReps > 0) && (
              <div className="rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-zinc-600 dark:text-[#8E98A8]">
                  Session Totals
                </span>
                <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-[#E2E8F0]">
                  {liveComputation.safeSets} × {liveComputation.safeReps} = {formatMetricNumber(liveComputation.totalReps)} reps
                  {liveComputation.volume > 0
                    ? ` · ${formatMetricNumber(liveComputation.volume)} ${unit} vol`
                    : ''}
                </span>
              </div>
            )}

            <div>
              <label htmlFor="jotter-equipment" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Equipment Category
              </label>
              <select
                id="jotter-equipment"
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
              <label htmlFor="jotter-notes" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Notes
              </label>
              <textarea
                id="jotter-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={VALIDATION_LIMITS.MAX_NOTES_LENGTH}
                placeholder="Tempo, RPE, rest interval, or form cues..."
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
                  ? 'Save Changes'
                  : 'Log Workout'}
            </button>
          </form>
        </section>

        {/* Entries List Panel */}
        <section className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Logged Workouts · <span className="font-mono tabular-nums text-sm font-normal text-zinc-500 dark:text-[#8E98A8]">{filteredWorkouts.length}</span>
            </h2>

            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 text-zinc-400 dark:text-[#7D8796] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search logged workouts"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search exercise, notes..."
                className="w-full min-h-[42px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] pl-9 pr-3.5 py-2 text-sm text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl bg-zinc-100 dark:bg-[#161B24] animate-pulse" />
              ))}
            </div>
          ) : filteredWorkouts.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500 dark:text-[#8E98A8]">
              {searchQuery
                ? 'No workouts match your search.'
                : 'No entries yet. Use the form to record your first lift.'}
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
              {filteredWorkouts.map((entry) => {
                const entrySets = getEntrySets(entry);
                const entryReps = getEntryRepsPerSet(entry);
                const totalReps = getEntryTotalReps(entry);
                const volume = getEntryVolume(entry, entry.unit);

                return (
                  <li key={entry.id} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h3 className="text-sm font-semibold text-zinc-950 dark:text-[#EDF1F7]">
                            {entry.exerciseName}
                          </h3>
                          <span className="font-mono text-sm font-semibold tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
                            {entry.weight} {entry.unit}
                            {(entrySets > 0 || entryReps > 0) && (
                              <span className="text-zinc-500 dark:text-[#8E98A8]">
                                {' '}· {entrySets} × {entryReps}
                              </span>
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-1 tabular-nums">
                          {formatDisplayDate(entry.date)} · {entry.equipment}
                          {totalReps > 0 && (
                            <span>
                              {' '}· {formatMetricNumber(totalReps)} reps
                              {volume > 0 ? ` · ${formatMetricNumber(volume)} ${entry.unit} vol` : ''}
                            </span>
                          )}
                        </p>
                        {entry.notes && (
                          <p className="mt-2 text-sm text-zinc-700 dark:text-[#B4BECB] whitespace-pre-wrap break-words">
                            {entry.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(entry)}
                          aria-label={`Edit ${entry.exerciseName}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {confirmDeleteId === entry.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteWorkout(entry.id);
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
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label={`Delete ${entry.exerciseName}`}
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
  );
};
