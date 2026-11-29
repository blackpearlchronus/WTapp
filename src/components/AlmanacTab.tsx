import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronRight,
  NotebookPen,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react';
import exercisesJson from '../data/exercises.json';
import { ExerciseMotionPreview } from './ExerciseMotionPreview';
import {
  BODY_PARTS,
  EQUIPMENT_CATEGORIES,
  type BodyPart,
  type EquipmentCategory,
  type ExerciseItem,
  type WorkoutFormDraft,
} from '../types/workout';

interface AlmanacTabProps {
  onSendToJotter: (draft: WorkoutFormDraft) => void;
  onSendToPlanner: (draft: WorkoutFormDraft) => void;
}

const exercises = exercisesJson as ExerciseItem[];

export const AlmanacTab: React.FC<AlmanacTabProps> = ({
  onSendToJotter,
  onSendToPlanner,
}) => {
  const [selectedBodyPart, setSelectedBodyPart] = useState<BodyPart | 'All'>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeExercise, setActiveExercise] = useState<ExerciseItem | null>(null);
  const [modalMotionPaused, setModalMotionPaused] = useState<boolean>(false);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedBodyPart !== 'All' && ex.bodyPart !== selectedBodyPart) {
        return false;
      }
      if (selectedEquipment !== 'All' && ex.equipment !== selectedEquipment) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.bodyPart.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.targetMuscles.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [selectedBodyPart, selectedEquipment, searchQuery]);

  const openExerciseGuide = (ex: ExerciseItem): void => {
    setModalMotionPaused(false);
    setActiveExercise(ex);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Exercise Almanac
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
            Animated movement demonstrations by body part with target muscles and form cues
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-zinc-400 dark:text-[#7D8796] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search exercises"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercise or muscle..."
              className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] pl-9 pr-3.5 py-2 text-sm text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
            />
          </div>

          <select
            aria-label="Filter by equipment"
            value={selectedEquipment}
            onChange={(e) => setSelectedEquipment(e.target.value as EquipmentCategory | 'All')}
            className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] px-3.5 py-2 text-sm text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="All">All Equipment</option>
            {EQUIPMENT_CATEGORIES.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Body part filter strip */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
        role="group"
        aria-label="Filter exercises by body part"
      >
        {(['All', ...BODY_PARTS] as const).map((part) => (
          <button
            key={part}
            type="button"
            onClick={() => setSelectedBodyPart(part)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              selectedBodyPart === part
                ? 'bg-[#181C24] text-white border-[#181C24] dark:bg-[#D5DCE6] dark:text-[#080A0E] dark:border-[#D5DCE6]'
                : 'bg-white dark:bg-[#101318] text-zinc-600 dark:text-[#8E98A8] border-zinc-200 dark:border-[#222833] hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            {part}
          </button>
        ))}
      </div>

      {filteredExercises.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-12 text-center text-sm text-zinc-500 dark:text-[#8E98A8]">
          No exercises match your current search and filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredExercises.map((ex) => (
            <article
              key={ex.id}
              className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] w-full bg-[#07090D]">
                <ExerciseMotionPreview exercise={ex} className="h-full w-full" />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                    {ex.name}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-1">
                    {ex.bodyPart} · {ex.equipment}
                  </p>
                  <p className="text-xs text-zinc-700 dark:text-[#CBD5E1] mt-2.5">
                    <span className="font-medium text-zinc-950 dark:text-white">Target:</span>{' '}
                    {ex.targetMuscles.join(', ')}
                  </p>
                  <ol className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-[#8E98A8] list-decimal list-inside">
                    {ex.instructions.slice(0, 2).map((step, i) => (
                      <li key={i} className="line-clamp-2">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                <button
                  type="button"
                  onClick={() => openExerciseGuide(ex)}
                  className="w-full min-h-[44px] inline-flex items-center justify-between rounded-xl border border-zinc-300 dark:border-[#2C3442] px-4 py-2 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                >
                  <span>View Step-by-Step Guide</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Exercise Detail Modal */}
      {activeExercise && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="almanac-detail-title"
          onClick={() => setActiveExercise(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-200 dark:border-[#2A313E] bg-white dark:bg-[#101318]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] w-full bg-[#07090D]">
              <ExerciseMotionPreview
                exercise={activeExercise}
                paused={modalMotionPaused}
                className="h-full w-full"
              />

              <div className="absolute top-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalMotionPaused((prev) => !prev)}
                  aria-label={modalMotionPaused ? 'Play animation' : 'Pause animation'}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-black/70 border border-white/15 px-3 text-xs font-semibold text-white hover:bg-black/90 transition-colors whitespace-nowrap"
                >
                  {modalMotionPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Play
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveExercise(null)}
                  aria-label="Close exercise guide"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-black/70 border border-white/15 text-white hover:bg-black/90 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-xs text-zinc-600 dark:text-[#A3B0C2] font-semibold">
                  {activeExercise.bodyPart} · {activeExercise.equipment}
                </p>
                <h3
                  id="almanac-detail-title"
                  className="font-display text-2xl font-bold text-zinc-950 dark:text-white mt-0.5"
                >
                  {activeExercise.name}
                </h3>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-zinc-500 dark:text-[#8E98A8]">
                  Target Muscles
                </h4>
                <p className="mt-1 text-sm text-zinc-950 dark:text-[#EDF1F7]">
                  {activeExercise.targetMuscles.join(' · ')}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-zinc-500 dark:text-[#8E98A8] mb-2.5">
                  Step-by-Step Instructions
                </h4>
                <ol className="space-y-3">
                  {activeExercise.instructions.map((step, index) => (
                    <li key={index} className="flex items-start gap-3 text-sm text-zinc-700 dark:text-[#CBD5E1]">
                      <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] pt-0.5 tabular-nums shrink-0">
                        0{index + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-[#222833] flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSendToJotter({
                      exerciseName: activeExercise.name,
                      equipment: activeExercise.equipment,
                    });
                    setActiveExercise(null);
                  }}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white transition-colors whitespace-nowrap"
                >
                  <NotebookPen className="h-4 w-4" />
                  Log in Jotter
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSendToPlanner({
                      exerciseName: activeExercise.name,
                      equipment: activeExercise.equipment,
                    });
                    setActiveExercise(null);
                  }}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] px-4 py-2.5 text-sm font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
                >
                  <CalendarPlus className="h-4 w-4" />
                  Schedule in Planner
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
