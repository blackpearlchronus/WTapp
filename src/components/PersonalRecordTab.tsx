import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Plus,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { formatDisplayDate, getTodayDateString } from '../lib/dateUtils';
import {
  BMI_CUTOFF_SPECS,
  cmToFtIn,
  evaluateBmi,
  formatBodyWeight,
  formatHeight,
  formatWeightDelta,
  ftInToCm,
  kgToLbs,
  lbsToKg,
  round1,
} from '../lib/healthCalculations';
import {
  VALIDATION_LIMITS,
  type BmiCutoffStandard,
  type HeightUnit,
  type PersonalRecordEntry,
  type WeightUnit,
} from '../types/workout';
import { PersonalRecordChart } from './PersonalRecordChart';

interface PersonalRecordTabProps {
  records: PersonalRecordEntry[];
  loading: boolean;
  onAddRecord: (
    data: Omit<PersonalRecordEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateRecord: (
    id: string,
    data: Omit<PersonalRecordEntry, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
}

function sanitizeDecimalInput(raw: string): string {
  const normalized = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const dotIndex = normalized.indexOf('.');
  if (dotIndex === -1) return normalized;
  return `${normalized.slice(0, dotIndex + 1)}${normalized
    .slice(dotIndex + 1)
    .replace(/\./g, '')}`;
}

export const PersonalRecordTab: React.FC<PersonalRecordTabProps> = ({
  records,
  loading,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
}) => {
  // Latest record provides smart defaults for height/age/unit if available
  const latestRecord = useMemo(() => {
    if (records.length === 0) return null;
    return records
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [records]);

  const [date, setDate] = useState<string>(getTodayDateString());
  const [weightInput, setWeightInput] = useState<string>('');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('KG');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('CM');
  const [heightCmInput, setHeightCmInput] = useState<string>('');
  const [heightFtInput, setHeightFtInput] = useState<string>('');
  const [heightInInput, setHeightInInput] = useState<string>('');
  const [ageInput, setAgeInput] = useState<string>('');
  const [cutoffStandard, setCutoffStandard] = useState<BmiCutoffStandard>('WHO');
  const [historyUnit, setHistoryUnit] = useState<WeightUnit>('KG');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const prefilledFromLatestRef = useRef<boolean>(false);

  // One-time prefill of height, age, units, and cutoff standard from latest saved record
  useEffect(() => {
    if (prefilledFromLatestRef.current || !latestRecord || editingId) return;
    prefilledFromLatestRef.current = true;
    setWeightUnit(latestRecord.weightUnit);
    setHistoryUnit(latestRecord.weightUnit);
    setHeightUnit(latestRecord.heightUnit);
    if (latestRecord.heightUnit === 'CM') {
      setHeightCmInput(String(round1(latestRecord.heightCm)));
    } else {
      const { feet, inches } = cmToFtIn(latestRecord.heightCm);
      setHeightFtInput(String(feet));
      setHeightInInput(String(inches));
    }
    setAgeInput(String(latestRecord.age));
    setCutoffStandard(latestRecord.cutoffStandard);
  }, [latestRecord, editingId]);

  // Convert displayed weight cleanly when switching KG/LBS in the form
  const handleSwitchWeightUnit = (nextUnit: WeightUnit): void => {
    if (nextUnit === weightUnit) return;
    const val = Number(weightInput.trim());
    if (weightInput.trim() !== '' && Number.isFinite(val) && val > 0) {
      const converted = nextUnit === 'LBS' ? kgToLbs(val) : round1(lbsToKg(val));
      setWeightInput(String(converted));
    }
    setWeightUnit(nextUnit);
  };

  // Convert displayed height cleanly when switching CM / FT_IN
  const handleSwitchHeightUnit = (nextUnit: HeightUnit): void => {
    if (nextUnit === heightUnit) return;
    if (nextUnit === 'FT_IN') {
      const cmVal = Number(heightCmInput.trim());
      if (heightCmInput.trim() !== '' && Number.isFinite(cmVal) && cmVal > 0) {
        const { feet, inches } = cmToFtIn(cmVal);
        setHeightFtInput(String(feet));
        setHeightInInput(String(inches));
      }
    } else {
      const ft = Number(heightFtInput.trim() || 0);
      const inch = Number(heightInInput.trim() || 0);
      if ((heightFtInput.trim() !== '' || heightInInput.trim() !== '') && (ft > 0 || inch > 0)) {
        setHeightCmInput(String(ftInToCm(ft, inch)));
      }
    }
    setHeightUnit(nextUnit);
  };

  // Live computed BMI preview from current form inputs
  const liveValues = useMemo(() => {
    const rawWeight = weightInput.trim() === '' ? 0 : Number(weightInput.trim());
    const weightKg =
      Number.isFinite(rawWeight) && rawWeight > 0
        ? weightUnit === 'LBS'
          ? lbsToKg(rawWeight)
          : round1(rawWeight)
        : 0;

    let heightCm = 0;
    if (heightUnit === 'CM') {
      const rawCm = heightCmInput.trim() === '' ? 0 : Number(heightCmInput.trim());
      heightCm = Number.isFinite(rawCm) && rawCm > 0 ? round1(rawCm) : 0;
    } else {
      const ft = heightFtInput.trim() === '' ? 0 : Number(heightFtInput.trim());
      const inch = heightInInput.trim() === '' ? 0 : Number(heightInInput.trim());
      if (Number.isFinite(ft) && Number.isFinite(inch) && (ft > 0 || inch > 0)) {
        heightCm = ftInToCm(ft, inch);
      }
    }

    const rawAge = ageInput.trim() === '' ? 0 : Number(ageInput.trim());
    const age = Number.isInteger(rawAge) && rawAge > 0 ? rawAge : 0;

    const validForCalc =
      weightKg > 0 &&
      weightKg <= VALIDATION_LIMITS.MAX_BODY_WEIGHT_KG &&
      heightCm >= VALIDATION_LIMITS.MIN_HEIGHT_CM &&
      heightCm <= VALIDATION_LIMITS.MAX_HEIGHT_CM &&
      age >= VALIDATION_LIMITS.MIN_AGE &&
      age <= VALIDATION_LIMITS.MAX_AGE;

    return {
      weightKg,
      heightCm,
      age,
      validForCalc,
      assessment: validForCalc
        ? evaluateBmi(weightKg, heightCm, age, cutoffStandard)
        : null,
    };
  }, [
    weightInput,
    weightUnit,
    heightUnit,
    heightCmInput,
    heightFtInput,
    heightInInput,
    ageInput,
    cutoffStandard,
  ]);

  // Compute history rows with difference from previous entry and from first entry
  const historyRows = useMemo(() => {
    const ascending = records
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
    if (ascending.length === 0) return [];

    const firstWeightKg = ascending[0].weightKg;
    const enriched = ascending.map((entry, idx) => {
      const prevKg = idx > 0 ? ascending[idx - 1].weightKg : null;
      return {
        entry,
        diffFromPrevKg: prevKg !== null ? entry.weightKg - prevKg : null,
        diffFromFirstKg: idx > 0 ? entry.weightKg - firstWeightKg : null,
        isFirst: idx === 0,
      };
    });

    // Show newest first in the history list
    return enriched.reverse();
  }, [records]);

  const latestAssessment = useMemo(() => {
    if (!latestRecord) return null;
    return evaluateBmi(
      latestRecord.weightKg,
      latestRecord.heightCm,
      latestRecord.age,
      latestRecord.cutoffStandard
    );
  }, [latestRecord]);

  const resetForm = (): void => {
    setEditingId(null);
    setDate(getTodayDateString());
    setWeightInput('');
    if (latestRecord) {
      setWeightUnit(latestRecord.weightUnit);
      setHeightUnit(latestRecord.heightUnit);
      if (latestRecord.heightUnit === 'CM') {
        setHeightCmInput(String(round1(latestRecord.heightCm)));
        setHeightFtInput('');
        setHeightInInput('');
      } else {
        const { feet, inches } = cmToFtIn(latestRecord.heightCm);
        setHeightFtInput(String(feet));
        setHeightInInput(String(inches));
        setHeightCmInput('');
      }
      setAgeInput(String(latestRecord.age));
      setCutoffStandard(latestRecord.cutoffStandard);
    } else {
      setHeightCmInput('');
      setHeightFtInput('');
      setHeightInInput('');
      setAgeInput('');
    }
    setFormError(null);
  };

  const handleEdit = (entry: PersonalRecordEntry): void => {
    setEditingId(entry.id);
    setDate(entry.date);
    setWeightUnit(entry.weightUnit);
    setWeightInput(String(round1(entry.displayWeight)));
    setHeightUnit(entry.heightUnit);
    if (entry.heightUnit === 'CM') {
      setHeightCmInput(String(round1(entry.heightCm)));
      setHeightFtInput('');
      setHeightInInput('');
    } else {
      const { feet, inches } = cmToFtIn(entry.heightCm);
      setHeightFtInput(String(feet));
      setHeightInInput(String(inches));
      setHeightCmInput('');
    }
    setAgeInput(String(entry.age));
    setCutoffStandard(entry.cutoffStandard);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setFormError(null);

    if (!VALIDATION_LIMITS.DATE_PATTERN.test(date)) {
      setFormError('Please select a valid date.');
      return;
    }

    const rawWeight = Number(weightInput.trim());
    if (!weightInput.trim() || !Number.isFinite(rawWeight) || rawWeight <= 0) {
      setFormError('Enter a valid weight greater than 0.');
      return;
    }

    const weightKg = weightUnit === 'LBS' ? lbsToKg(rawWeight) : round1(rawWeight);
    if (weightKg <= 0 || weightKg > VALIDATION_LIMITS.MAX_BODY_WEIGHT_KG) {
      setFormError(`Weight must be within a valid range (up to ${VALIDATION_LIMITS.MAX_BODY_WEIGHT_KG} kg).`);
      return;
    }

    let heightCm = 0;
    if (heightUnit === 'CM') {
      const rawCm = Number(heightCmInput.trim());
      if (!heightCmInput.trim() || !Number.isFinite(rawCm) || rawCm <= 0) {
        setFormError('Enter a valid height in centimeters.');
        return;
      }
      heightCm = round1(rawCm);
    } else {
      const ft = Number(heightFtInput.trim() || 0);
      const inch = Number(heightInInput.trim() || 0);
      if (
        (heightFtInput.trim() === '' && heightInInput.trim() === '') ||
        !Number.isFinite(ft) ||
        !Number.isFinite(inch) ||
        ft < 0 ||
        inch < 0 ||
        inch >= 12
      ) {
        setFormError('Enter a valid height in feet and inches (inches 0–11.9).');
        return;
      }
      heightCm = ftInToCm(ft, inch);
    }

    if (
      heightCm < VALIDATION_LIMITS.MIN_HEIGHT_CM ||
      heightCm > VALIDATION_LIMITS.MAX_HEIGHT_CM
    ) {
      setFormError(
        `Height must be between ${VALIDATION_LIMITS.MIN_HEIGHT_CM} cm and ${VALIDATION_LIMITS.MAX_HEIGHT_CM} cm.`
      );
      return;
    }

    const parsedAge = Number(ageInput.trim());
    if (
      !ageInput.trim() ||
      !Number.isInteger(parsedAge) ||
      parsedAge < VALIDATION_LIMITS.MIN_AGE ||
      parsedAge > VALIDATION_LIMITS.MAX_AGE
    ) {
      setFormError(
        `Age must be a whole number between ${VALIDATION_LIMITS.MIN_AGE} and ${VALIDATION_LIMITS.MAX_AGE}.`
      );
      return;
    }

    const assessment = evaluateBmi(weightKg, heightCm, parsedAge, cutoffStandard);

    setSubmitting(true);
    try {
      const payload = {
        date,
        weightKg,
        weightUnit,
        displayWeight: round1(rawWeight),
        heightCm,
        heightUnit,
        age: parsedAge,
        cutoffStandard,
        bmi: assessment.bmi,
      };
      if (editingId) {
        await onUpdateRecord(editingId, payload);
      } else {
        await onAddRecord(payload);
      }
      setHistoryUnit(weightUnit);
      setEditingId(null);
      setDate(getTodayDateString());
      setWeightInput('');
      setFormError(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save record.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderCategoryBadge = (category: string): React.ReactElement => {
    let classes =
      'bg-zinc-200 text-zinc-900 dark:bg-[#1E2530] dark:text-[#E2E8F0]';
    if (category === 'Normal') {
      classes =
        'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25';
    } else if (category === 'Overweight') {
      classes =
        'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25';
    } else if (category === 'Obese') {
      classes =
        'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25';
    } else if (category === 'Underweight') {
      classes =
        'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25';
    }
    return (
      <span
        className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-semibold ${classes}`}
      >
        {category}
      </span>
    );
  };

  // Display summary uses live preview when valid, else latest saved record
  const displayAssessment = liveValues.validForCalc
    ? liveValues.assessment
    : latestAssessment;
  const displayWeightKg = liveValues.validForCalc
    ? liveValues.weightKg
    : latestRecord?.weightKg ?? 0;
  const displayUnitForSummary = liveValues.validForCalc
    ? weightUnit
    : latestRecord?.weightUnit ?? historyUnit;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Personal Record
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
            Track body weight, height, age, BMI cutoffs, and ideal weight progress
          </p>
        </div>

        <div
          className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-1 self-start"
          role="group"
          aria-label="History and chart weight unit"
        >
          {(['KG', 'LBS'] as WeightUnit[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setHistoryUnit(u)}
              className={`min-h-[38px] px-3.5 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap ${
                historyUnit === u
                  ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                  : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      {/* Live / Latest BMI Summary Card */}
      {displayAssessment && displayWeightKg > 0 && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
                <Scale className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
                <span>
                  {liveValues.validForCalc ? 'Live Preview Calculation' : 'Latest Recorded BMI'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-3xl sm:text-4xl font-bold tabular-nums text-zinc-950 dark:text-white">
                  {displayAssessment.bmi.toFixed(1)}
                </span>
                <span className="text-xs font-medium text-zinc-500 dark:text-[#8E98A8]">
                  BMI (kg/m²)
                </span>
                {displayAssessment.isAdult && displayAssessment.category
                  ? renderCategoryBadge(displayAssessment.category)
                  : null}
              </div>
            </div>

            {displayAssessment.isAdult ? (
              <div className="rounded-xl border border-zinc-200 dark:border-[#222833] bg-[#F6F8FA] dark:bg-[#090B0F] p-4 sm:min-w-[260px] space-y-1.5">
                <p className="text-xs font-semibold text-zinc-700 dark:text-[#CBD5E1]">
                  Ideal Weight Range ({displayAssessment.spec.label})
                </p>
                <p className="font-mono text-base font-bold tabular-nums text-zinc-950 dark:text-white">
                  {formatBodyWeight(displayAssessment.idealMinKg!, displayUnitForSummary)} –{' '}
                  {formatBodyWeight(displayAssessment.idealMaxKg!, displayUnitForSummary)}
                </p>
                {displayAssessment.deltaDirection === 'in-range' ? (
                  <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    Within your ideal weight range
                  </p>
                ) : displayAssessment.deltaDirection === 'lose' ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-medium tabular-nums">
                    Lose about{' '}
                    {formatBodyWeight(Math.abs(displayAssessment.deltaKg!), displayUnitForSummary)}{' '}
                    to reach the ideal range
                  </p>
                ) : (
                  <p className="text-xs text-sky-700 dark:text-sky-300 font-medium tabular-nums">
                    Gain about{' '}
                    {formatBodyWeight(Math.abs(displayAssessment.deltaKg!), displayUnitForSummary)}{' '}
                    to reach the ideal range
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-300/60 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 max-w-md flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>
                  For ages under 20, adult BMI cutoffs are not used. BMI for children and teens depends on age and sex percentiles—please consult a doctor or healthcare provider to interpret this result.
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Panel */}
        <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              {editingId ? 'Edit Record' : 'New Measurement'}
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
              <label htmlFor="pr-date" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Date
              </label>
              <input
                id="pr-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>

            <div>
              <label htmlFor="pr-weight" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Weight
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  id="pr-weight"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={weightInput}
                  onChange={(e) => setWeightInput(sanitizeDecimalInput(e.target.value))}
                  placeholder={weightUnit === 'KG' ? 'e.g. 72.5' : 'e.g. 160'}
                  required
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
                <div className="inline-flex rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] p-1 shrink-0">
                  {(['KG', 'LBS'] as WeightUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => handleSwitchWeightUnit(u)}
                      className={`min-h-[34px] px-3 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        weightUnit === u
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

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="pr-height-cm" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1]">
                  Height
                </label>
                <div className="inline-flex rounded-lg border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] p-0.5">
                  {([
                    { id: 'CM', label: 'cm' },
                    { id: 'FT_IN', label: 'ft/in' },
                  ] as const).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSwitchHeightUnit(u.id)}
                      className={`min-h-[28px] px-2.5 text-[11px] font-mono font-semibold rounded-md transition-colors whitespace-nowrap ${
                        heightUnit === u.id
                          ? 'bg-[#181C24] text-white dark:bg-[#D5DCE6] dark:text-[#080A0E]'
                          : 'text-zinc-600 dark:text-[#8E98A8] hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>

              {heightUnit === 'CM' ? (
                <input
                  id="pr-height-cm"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={heightCmInput}
                  onChange={(e) => setHeightCmInput(sanitizeDecimalInput(e.target.value))}
                  placeholder="e.g. 175"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <input
                      id="pr-height-cm"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={heightFtInput}
                      onChange={(e) => setHeightFtInput(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="5"
                      aria-label="Height feet"
                      required
                      className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] pl-3.5 pr-9 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500 dark:text-[#8E98A8] pointer-events-none">
                      ft
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={heightInInput}
                      onChange={(e) => setHeightInInput(sanitizeDecimalInput(e.target.value))}
                      placeholder="9"
                      aria-label="Height inches"
                      className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] pl-3.5 pr-9 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500 dark:text-[#8E98A8] pointer-events-none">
                      in
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="pr-age" className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5">
                Age
              </label>
              <input
                id="pr-age"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 28"
                required
                className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>

            {/* BMI Cutoff Selector (applies to adults 20+) */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1]">
                BMI Classification Cutoffs (Ages 20+)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(['WHO', 'ASIAN'] as BmiCutoffStandard[]).map((std) => {
                  const spec = BMI_CUTOFF_SPECS[std];
                  const active = cutoffStandard === std;
                  return (
                    <button
                      key={std}
                      type="button"
                      onClick={() => setCutoffStandard(std)}
                      className={`text-left rounded-xl border p-3 transition-colors min-h-[44px] ${
                        active
                          ? 'border-zinc-900 bg-zinc-900/5 dark:border-[#CBD5E1] dark:bg-[#CBD5E1]/10'
                          : 'border-zinc-200 dark:border-[#222833] hover:border-zinc-300 dark:hover:border-[#353E4E]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white">
                        {spec.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-[#8E98A8] mt-0.5 leading-snug">
                        {spec.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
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
                  : 'Save Personal Record'}
            </button>
          </form>
        </section>

        {/* Chart + History Panel */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                  Weight Progress Chart
                </h2>
                <p className="text-xs text-zinc-500 dark:text-[#8E98A8] mt-0.5">
                  Tap or hover points to inspect weight, BMI, and change from start
                </p>
              </div>
            </div>

            <PersonalRecordChart records={records} displayUnit={historyUnit} />
          </section>

          <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                Measurement History ·{' '}
                <span className="font-mono tabular-nums text-sm font-normal text-zinc-500 dark:text-[#8E98A8]">
                  {historyRows.length}
                </span>
              </h2>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-xl bg-zinc-100 dark:bg-[#161B24] animate-pulse"
                  />
                ))}
              </div>
            ) : historyRows.length === 0 ? (
              <div className="py-10 text-center text-sm text-zinc-500 dark:text-[#8E98A8]">
                No personal records yet. Save your first entry to begin tracking BMI and weight changes.
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-[#1D222C]">
                {historyRows.map(({ entry, diffFromPrevKg, diffFromFirstKg, isFirst }) => {
                  const rowAssessment = evaluateBmi(
                    entry.weightKg,
                    entry.heightCm,
                    entry.age,
                    entry.cutoffStandard
                  );

                  return (
                    <li key={entry.id} className="py-4 first:pt-1 last:pb-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="font-mono text-base font-semibold tabular-nums text-zinc-950 dark:text-white">
                              {formatBodyWeight(entry.weightKg, historyUnit)}
                            </span>
                            <span className="font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-[#CBD5E1]">
                              BMI {entry.bmi.toFixed(1)}
                            </span>
                            {rowAssessment.isAdult && rowAssessment.category ? (
                              renderCategoryBadge(rowAssessment.category)
                            ) : (
                              <span className="inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                Under 20 · Consult doctor
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-zinc-500 dark:text-[#8E98A8] tabular-nums">
                            {formatDisplayDate(entry.date)} · {formatHeight(entry.heightCm, entry.heightUnit)} · Age {entry.age}
                            {rowAssessment.isAdult ? ` · ${entry.cutoffStandard}` : ''}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                            {isFirst ? (
                              <span className="text-zinc-500 dark:text-[#8E98A8]">
                                Starting entry
                              </span>
                            ) : (
                              <>
                                <span
                                  className={
                                    diffFromPrevKg === 0
                                      ? 'text-zinc-500 dark:text-[#8E98A8]'
                                      : (diffFromPrevKg ?? 0) < 0
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                  }
                                >
                                  vs prev: {formatWeightDelta(diffFromPrevKg ?? 0, historyUnit)}
                                </span>
                                <span
                                  className={
                                    diffFromFirstKg === 0
                                      ? 'text-zinc-500 dark:text-[#8E98A8]'
                                      : (diffFromFirstKg ?? 0) < 0
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                  }
                                >
                                  vs first: {formatWeightDelta(diffFromFirstKg ?? 0, historyUnit)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEdit(entry)}
                            aria-label={`Edit record from ${entry.date}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          {confirmDeleteId === entry.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteRecord(entry.id);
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
                              aria-label={`Delete record from ${entry.date}`}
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
