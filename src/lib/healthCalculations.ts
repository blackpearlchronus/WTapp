import {
  FASTING_METHODS,
  type BmiCutoffStandard,
  type FastingMethodId,
  type FastingMethodInfo,
  type WeightUnit,
} from '../types/workout';

const LBS_PER_KG = 2.2046226218;
const CM_PER_INCH = 2.54;

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function kgToLbs(kg: number): number {
  return round1(kg * LBS_PER_KG);
}

export function lbsToKg(lbs: number): number {
  return round2(lbs / LBS_PER_KG);
}

export function ftInToCm(feet: number, inches: number): number {
  const totalInches = feet * 12 + inches;
  return round1(totalInches * CM_PER_INCH);
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / CM_PER_INCH;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches >= 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function formatHeight(cm: number, unit: 'CM' | 'FT_IN'): string {
  if (unit === 'FT_IN') {
    const { feet, inches } = cmToFtIn(cm);
    return `${feet} ft ${inches} in`;
  }
  return `${round1(cm)} cm`;
}

export function formatBodyWeight(weightKg: number, unit: WeightUnit): string {
  const val = unit === 'LBS' ? kgToLbs(weightKg) : round1(weightKg);
  return `${val.toFixed(1)} ${unit.toLowerCase()}`;
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
    return 0;
  }
  const heightM = heightCm / 100;
  return round1(weightKg / (heightM * heightM));
}

export type BmiCategory = 'Underweight' | 'Normal' | 'Overweight' | 'Obese';

export interface BmiCutoffSpec {
  standard: BmiCutoffStandard;
  label: string;
  normalMin: number;
  normalMax: number;
  overweightMin: number;
  overweightMax: number;
  obeseMin: number;
  summary: string;
}

export const BMI_CUTOFF_SPECS: Record<BmiCutoffStandard, BmiCutoffSpec> = {
  WHO: {
    standard: 'WHO',
    label: 'WHO Standard',
    normalMin: 18.5,
    normalMax: 24.9,
    overweightMin: 25.0,
    overweightMax: 29.9,
    obeseMin: 30.0,
    summary: 'Normal 18.5–24.9 · Overweight 25–29.9 · Obese 30+',
  },
  ASIAN: {
    standard: 'ASIAN',
    label: 'Asian Cutoffs',
    normalMin: 18.5,
    normalMax: 22.9,
    overweightMin: 23.0,
    overweightMax: 24.9,
    obeseMin: 25.0,
    summary: 'Normal 18.5–22.9 · Overweight 23–24.9 · Obese 25+',
  },
};

export interface BmiAssessment {
  bmi: number;
  isAdult: boolean;
  category: BmiCategory | null;
  idealMinKg: number | null;
  idealMaxKg: number | null;
  deltaKg: number | null; // negative = lose, positive = gain, 0 = in range
  deltaDirection: 'lose' | 'gain' | 'in-range' | null;
  spec: BmiCutoffSpec;
}

export function evaluateBmi(
  weightKg: number,
  heightCm: number,
  age: number,
  standard: BmiCutoffStandard
): BmiAssessment {
  const spec = BMI_CUTOFF_SPECS[standard];
  const bmi = calculateBmi(weightKg, heightCm);
  const isAdult = age >= 20;

  if (!isAdult || bmi <= 0 || heightCm <= 0) {
    return {
      bmi,
      isAdult: false,
      category: null,
      idealMinKg: null,
      idealMaxKg: null,
      deltaKg: null,
      deltaDirection: null,
      spec,
    };
  }

  let category: BmiCategory;
  if (bmi < spec.normalMin) {
    category = 'Underweight';
  } else if (bmi < spec.overweightMin) {
    category = 'Normal';
  } else if (bmi < spec.obeseMin) {
    category = 'Overweight';
  } else {
    category = 'Obese';
  }

  const heightM = heightCm / 100;
  const h2 = heightM * heightM;
  const idealMinKg = round1(spec.normalMin * h2);
  const idealMaxKg = round1(spec.normalMax * h2);

  let deltaKg = 0;
  let deltaDirection: 'lose' | 'gain' | 'in-range' = 'in-range';
  if (weightKg < idealMinKg) {
    deltaKg = round1(idealMinKg - weightKg);
    deltaDirection = 'gain';
  } else if (weightKg > idealMaxKg) {
    deltaKg = -round1(weightKg - idealMaxKg);
    deltaDirection = 'lose';
  }

  return {
    bmi,
    isAdult: true,
    category,
    idealMinKg,
    idealMaxKg,
    deltaKg,
    deltaDirection,
    spec,
  };
}

export function formatWeightDelta(deltaKg: number, unit: WeightUnit): string {
  const converted = unit === 'LBS' ? kgToLbs(deltaKg) : round1(deltaKg);
  if (Math.abs(converted) < 0.05) {
    return `0.0 ${unit.toLowerCase()}`;
  }
  const sign = converted > 0 ? '+' : '';
  return `${sign}${converted.toFixed(1)} ${unit.toLowerCase()}`;
}

export function getFastingMethod(methodId: FastingMethodId): FastingMethodInfo {
  return FASTING_METHODS.find((m) => m.id === methodId) || FASTING_METHODS[2]; // default 16:8
}

export function formatTime12h(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export interface FastingScheduleSummary {
  fastStartLabel: string;
  fastEndLabel: string;
  eatingStartLabel: string;
  eatingEndLabel: string;
  fastEndsNextDay: boolean;
  eatingEndsNextDay: boolean;
}

export function computeFastingSchedule(
  fastStartTime: string,
  fastingHours: number
): FastingScheduleSummary {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(fastStartTime);
  const startH = match ? Number(match[1]) : 20;
  const startM = match ? Number(match[2]) : 0;
  const fastStartMins = startH * 60 + startM;
  const fastEndRaw = fastStartMins + fastingHours * 60;
  const eatingHours = 24 - fastingHours;
  const eatStartMins = fastEndRaw % 1440;
  const eatEndRaw = eatStartMins + eatingHours * 60;

  return {
    fastStartLabel: formatTime12h(fastStartMins),
    fastEndLabel: formatTime12h(fastEndRaw),
    eatingStartLabel: formatTime12h(eatStartMins),
    eatingEndLabel: formatTime12h(eatEndRaw),
    fastEndsNextDay: fastEndRaw >= 1440,
    eatingEndsNextDay: eatEndRaw >= 1440,
  };
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationShort(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatDateTimeShort(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function playCompletionChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.1, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.48);
    });
  } catch {
    // Ignore audio context restrictions
  }
}
