import React, { useMemo, useState } from 'react';
import { Award, CalendarDays, Dumbbell, Flame, Layers, Plus, Repeat, TrendingUp } from 'lucide-react';
import {
  calculateWorkoutStreaks,
  convertWeight,
  formatDisplayDate,
  isDateInRange,
} from '../lib/dateUtils';
import {
  computeDashboardMetrics,
  formatMetricNumber,
  getEntryRepsPerSet,
  getEntrySets,
  getEntryTotalReps,
  getEntryVolume,
} from '../lib/workoutMetrics';
import type { DateRangeFilter, TabId, WeightUnit, WorkoutEntry } from '../types/workout';
import { WeightChart, type ChartMetricMode, type ChartPoint } from './WeightChart';

interface DashboardTabProps {
  workouts: WorkoutEntry[];
  loading: boolean;
  onNavigateTab: (tab: TabId) => void;
}

const DATE_RANGE_OPTIONS: Array<{ id: DateRangeFilter; label: string }> = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'all', label: 'All' },
];

const CHART_METRIC_OPTIONS: Array<{ id: ChartMetricMode; label: string }> = [
  { id: 'weight', label: 'Weight' },
  { id: 'volume', label: 'Volume' },
  { id: 'reps', label: 'Total Reps' },
];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  workouts,
  loading,
  onNavigateTab,
}) => {
  const [dateRange, setDateRange] = useState<DateRangeFilter>('month');
  const [chartUnit, setChartUnit] = useState<WeightUnit>('LBS');
  const [chartMetric, setChartMetric] = useState<ChartMetricMode>('weight');
  const [selectedExercise, setSelectedExercise] = useState<string>('');

  const filteredWorkouts = useMemo(
    () => workouts.filter((w) => isDateInRange(w.date, dateRange)),
    [workouts, dateRange]
  );

  const weeklyCount = useMemo(
    () => workouts.filter((w) => isDateInRange(w.date, 'week')).length,
    [workouts]
  );

  const monthlyCount = useMemo(
    () => workouts.filter((w) => isDateInRange(w.date, 'month')).length,
    [workouts]
  );

  const streaks = useMemo(() => calculateWorkoutStreaks(workouts), [workouts]);

  const metrics = useMemo(
    () => computeDashboardMetrics(filteredWorkouts, chartUnit),
    [filteredWorkouts, chartUnit]
  );

  const exerciseNames = useMemo(() => {
    const names = Array.from(new Set(workouts.map((w) => w.exerciseName.trim()))).filter(Boolean);
    return names.sort((a, b) => a.localeCompare(b));
  }, [workouts]);

  const activeExercise = useMemo(() => {
    if (selectedExercise && exerciseNames.includes(selectedExercise)) {
      return selectedExercise;
    }
    return exerciseNames[0] || '';
  }, [selectedExercise, exerciseNames]);

  const chartPoints: ChartPoint[] = useMemo(() => {
    if (!activeExercise) return [];
    return filteredWorkouts
      .filter((w) => w.exerciseName.trim().toLowerCase() === activeExercise.toLowerCase())
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((w) => ({
        id: w.id,
        date: w.date,
        weight: convertWeight(w.weight, w.unit, chartUnit),
        sets: getEntrySets(w),
        reps: getEntryRepsPerSet(w),
        totalReps: getEntryTotalReps(w),
        volume: getEntryVolume(w, chartUnit),
        unit: chartUnit,
        equipment: w.equipment,
      }));
  }, [filteredWorkouts, activeExercise, chartUnit]);

  const personalBests = useMemo(() => {
    const map = new Map<
      string,
      {
        exerciseName: string;
        weight: number;
        sets: number;
        reps: number;
        totalReps: number;
        volume: number;
        unit: WeightUnit;
        normalizedLbs: number;
        date: string;
        equipment: string;
      }
    >();

    for (const w of filteredWorkouts) {
      const key = w.exerciseName.trim().toLowerCase();
      const normalizedLbs = convertWeight(w.weight, w.unit, 'LBS');
      const existing = map.get(key);
      if (!existing || normalizedLbs > existing.normalizedLbs) {
        map.set(key, {
          exerciseName: w.exerciseName.trim(),
          weight: w.weight,
          sets: getEntrySets(w),
          reps: getEntryRepsPerSet(w),
          totalReps: getEntryTotalReps(w),
          volume: getEntryVolume(w, w.unit),
          unit: w.unit,
          normalizedLbs,
          date: w.date,
          equipment: w.equipment,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.normalizedLbs - a.normalizedLbs);
  }, [filteredWorkouts]);

  const recentEntries = useMemo(() => {
    return filteredWorkouts.slice(0, 8);
  }, [filteredWorkouts]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] animate-pulse" />
      </div>
    );
  }

  if (workouts.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-200 dark:border-[#242B37] bg-white dark:bg-[#101318] p-8 sm:p-12 text-center max-w-2xl mx-auto">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-900/5 dark:bg-[#1B2029] text-zinc-800 dark:text-[#CBD5E1] border border-zinc-200 dark:border-[#2C3442]">
          <TrendingUp className="h-7 w-7" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-zinc-950 dark:text-white">
          Your training dashboard is ready
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-[#8E98A8] max-w-md mx-auto">
          Log your first lift with weights, sets, and repetitions in the Jotter to unlock streaks, volume calculations, and progression charts.
        </p>
        <button
          type="button"
          onClick={() => onNavigateTab('jotter')}
          className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Log First Workout
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Progress Overview
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
            Synced from your private Jotter workout logs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-1"
            role="group"
            aria-label="Filter dashboard by date range"
          >
            {DATE_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  dateRange === opt.id
                    ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                    : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-1"
            role="group"
            aria-label="Select dashboard display unit"
          >
            {(['LBS', 'KG'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setChartUnit(u)}
                className={`min-h-[38px] px-3 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  chartUnit === u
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

      {/* Primary Session & Streak Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>This Week</span>
            <CalendarDays className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {weeklyCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8]">
            {weeklyCount === 1 ? 'workout logged' : 'workouts logged'}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>This Month</span>
            <TrendingUp className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {monthlyCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8]">
            {monthlyCount === 1 ? 'workout logged' : 'workouts logged'}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>Workout Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {streaks.currentStreak}d
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8] tabular-nums">
            Best streak · {streaks.longestStreak}d
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>Personal Bests</span>
            <Award className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {personalBests.length}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8]">
            {filteredWorkouts.length} entries in range
          </p>
        </div>
      </div>

      {/* Computed Sets, Repetitions & Volume Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>Total Sets</span>
            <Layers className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {formatMetricNumber(metrics.totalSets)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8] tabular-nums">
            Avg {metrics.avgSetsPerEntry} sets / entry
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>Total Repetitions</span>
            <Repeat className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {formatMetricNumber(metrics.totalReps)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8] tabular-nums">
            Avg {metrics.avgRepsPerSet} reps / set
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
            <span>Total Volume ({chartUnit})</span>
            <Dumbbell className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-zinc-950 dark:text-white">
            {formatMetricNumber(metrics.totalVolume)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-[#8E98A8]">
            Computed as Weight × Sets × Reps
          </p>
        </div>
      </div>

      {/* Progression Chart */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              {chartMetric === 'volume'
                ? 'Training Volume Over Time'
                : chartMetric === 'reps'
                  ? 'Total Repetitions Over Time'
                  : 'Weight Lifted Over Time'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5">
              Select an exercise and metric to inspect your progression curve
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select exercise for chart"
              value={activeExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="min-h-[42px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2 text-sm text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400 max-w-[240px]"
            >
              {exerciseNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <div
              className="inline-flex rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] p-1"
              role="group"
              aria-label="Chart metric"
            >
              {CHART_METRIC_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMetric(m.id)}
                  className={`min-h-[34px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    chartMetric === m.id
                      ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                      : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <WeightChart
          points={chartPoints}
          displayUnit={chartUnit}
          exerciseName={activeExercise}
          metric={chartMetric}
        />
      </section>

      {/* Exercise Breakdown Table */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Exercise Sets, Reps & Volume Breakdown
            </h2>
            <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5">
              Totals computed per lift for the selected date range
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-500 dark:text-[#8E98A8] tabular-nums">
            {metrics.exerciseBreakdown.length} exercises
          </span>
        </div>

        {metrics.exerciseBreakdown.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-[#8E98A8] py-6 text-center">
            No workouts in the selected date range.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-[#222833] text-xs font-semibold text-zinc-500 dark:text-[#8E98A8]">
                  <th className="py-2.5 pr-4">Exercise</th>
                  <th className="py-2.5 px-3 text-right">Sessions</th>
                  <th className="py-2.5 px-3 text-right">Total Sets</th>
                  <th className="py-2.5 px-3 text-right">Total Reps</th>
                  <th className="py-2.5 px-3 text-right">Best Weight</th>
                  <th className="py-2.5 pl-3 text-right">Total Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
                {metrics.exerciseBreakdown.map((row) => (
                  <tr key={row.exerciseName}>
                    <td className="py-3 pr-4 font-medium text-zinc-950 dark:text-[#EDF1F7]">
                      {row.exerciseName}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-600 dark:text-[#8E98A8]">
                      {row.sessions}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
                      {formatMetricNumber(row.totalSets)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
                      {formatMetricNumber(row.totalReps)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
                      {formatMetricNumber(row.bestWeight)} {chartUnit}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono font-semibold tabular-nums text-zinc-950 dark:text-white">
                      {formatMetricNumber(row.totalVolume)} {chartUnit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Personal Bests & Recent Entries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Personal Bests
            </h2>
            <span className="text-xs text-zinc-500 dark:text-[#8E98A8] tabular-nums">
              {personalBests.length} lifts
            </span>
          </div>

          {personalBests.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#8E98A8] py-6 text-center">
              No workouts in the selected date range.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
              {personalBests.slice(0, 8).map((pb) => (
                <li
                  key={pb.exerciseName}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-950 dark:text-[#EDF1F7] truncate">
                      {pb.exerciseName}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5 tabular-nums">
                      {pb.equipment} · {formatDisplayDate(pb.date)}
                      {pb.totalReps > 0 && ` · ${pb.sets} × ${pb.reps}`}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900 dark:text-[#E2E8F0] shrink-0">
                    {pb.weight} {pb.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Recent Entries
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('jotter')}
              className="text-xs font-semibold text-zinc-800 dark:text-[#CBD5E1] hover:underline whitespace-nowrap"
            >
              Open Jotter
            </button>
          </div>

          {recentEntries.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-[#8E98A8] py-6 text-center">
              No entries found in this date range.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
              {recentEntries.map((entry) => {
                const entrySets = getEntrySets(entry);
                const entryReps = getEntryRepsPerSet(entry);
                const totalReps = getEntryTotalReps(entry);
                const volume = getEntryVolume(entry, entry.unit);

                return (
                  <li
                    key={entry.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-950 dark:text-[#EDF1F7] truncate">
                        {entry.exerciseName}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5 truncate tabular-nums">
                        {formatDisplayDate(entry.date)} · {entry.equipment}
                        {totalReps > 0 && ` · ${formatMetricNumber(totalReps)} reps`}
                        {volume > 0 && ` (${formatMetricNumber(volume)} ${entry.unit} vol)`}
                        {entry.notes ? ` · ${entry.notes}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-zinc-900 dark:text-[#E2E8F0] shrink-0">
                      {entry.weight} {entry.unit}
                      {(entrySets > 0 || entryReps > 0) && (
                        <span className="text-zinc-500 dark:text-[#8E98A8]">
                          {' '}· {entrySets} × {entryReps}
                        </span>
                      )}
                    </span>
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
