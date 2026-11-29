import { convertWeight } from './dateUtils';
import type { WeightUnit, WorkoutEntry } from '../types/workout';

export function getEntrySets(entry: Pick<WorkoutEntry, 'sets' | 'reps'>): number {
  const sets =
    typeof entry.sets === 'number' && Number.isFinite(entry.sets)
      ? Math.max(0, Math.round(entry.sets))
      : 0;
  if (sets > 0) return sets;
  const reps = getEntryRepsPerSet(entry);
  return reps > 0 ? 1 : 0;
}

export function getEntryRepsPerSet(entry: Pick<WorkoutEntry, 'reps'>): number {
  return typeof entry.reps === 'number' && Number.isFinite(entry.reps)
    ? Math.max(0, Math.round(entry.reps))
    : 0;
}

export function getEntryTotalReps(entry: Pick<WorkoutEntry, 'sets' | 'reps'>): number {
  const sets = getEntrySets(entry);
  const reps = getEntryRepsPerSet(entry);
  return sets * reps;
}

export function getEntryVolume(
  entry: Pick<WorkoutEntry, 'weight' | 'unit' | 'sets' | 'reps'>,
  targetUnit: WeightUnit
): number {
  const totalReps = getEntryTotalReps(entry);
  if (totalReps <= 0 || !Number.isFinite(entry.weight) || entry.weight <= 0) {
    return 0;
  }
  const unitWeight = convertWeight(entry.weight, entry.unit, targetUnit);
  return Math.round(unitWeight * totalReps * 10) / 10;
}

export function formatMetricNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString(undefined, {
    maximumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
  });
}

export interface ExerciseComputationRow {
  exerciseName: string;
  sessions: number;
  totalSets: number;
  totalReps: number;
  totalVolume: number;
  bestWeight: number;
  bestRawWeight: number;
  bestRawUnit: WeightUnit;
  lastDate: string;
}

export interface DashboardComputedMetrics {
  totalSets: number;
  totalReps: number;
  totalVolume: number;
  avgRepsPerSet: number;
  avgSetsPerEntry: number;
  exerciseBreakdown: ExerciseComputationRow[];
}

export function computeDashboardMetrics(
  workouts: WorkoutEntry[],
  targetUnit: WeightUnit
): DashboardComputedMetrics {
  let totalSets = 0;
  let totalReps = 0;
  let totalVolume = 0;

  const byExercise = new Map<string, ExerciseComputationRow>();

  for (const w of workouts) {
    const sets = getEntrySets(w);
    const reps = getEntryTotalReps(w);
    const volume = getEntryVolume(w, targetUnit);
    const convertedWeight = convertWeight(w.weight, w.unit, targetUnit);

    totalSets += sets;
    totalReps += reps;
    totalVolume += volume;

    const key = w.exerciseName.trim().toLowerCase();
    if (!key) continue;

    const existing = byExercise.get(key);
    if (!existing) {
      byExercise.set(key, {
        exerciseName: w.exerciseName.trim(),
        sessions: 1,
        totalSets: sets,
        totalReps: reps,
        totalVolume: volume,
        bestWeight: convertedWeight,
        bestRawWeight: w.weight,
        bestRawUnit: w.unit,
        lastDate: w.date,
      });
    } else {
      existing.sessions += 1;
      existing.totalSets += sets;
      existing.totalReps += reps;
      existing.totalVolume = Math.round((existing.totalVolume + volume) * 10) / 10;
      if (convertedWeight > existing.bestWeight) {
        existing.bestWeight = convertedWeight;
        existing.bestRawWeight = w.weight;
        existing.bestRawUnit = w.unit;
      }
      if (w.date > existing.lastDate) {
        existing.lastDate = w.date;
      }
    }
  }

  const exerciseBreakdown = Array.from(byExercise.values()).sort(
    (a, b) =>
      b.totalVolume - a.totalVolume ||
      b.totalReps - a.totalReps ||
      b.bestWeight - a.bestWeight
  );

  return {
    totalSets,
    totalReps,
    totalVolume: Math.round(totalVolume * 10) / 10,
    avgRepsPerSet: totalSets > 0 ? Math.round((totalReps / totalSets) * 10) / 10 : 0,
    avgSetsPerEntry: workouts.length > 0 ? Math.round((totalSets / workouts.length) * 10) / 10 : 0,
    exerciseBreakdown,
  };
}
