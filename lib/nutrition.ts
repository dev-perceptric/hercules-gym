// ============================================================
// Daily food targets
// ============================================================
// Fixed arithmetic, never an AI guess: the same person on the same kind of
// day always gets the same numbers. Grams per kg of bodyweight, carbs moving
// with the training day, calories derived from the three macros. Pure and
// dependency-free so the client can import it.

export const DAY_KINDS = ['REST', 'STRENGTH', 'ENDURANCE'] as const;
export type DayKind = (typeof DAY_KINDS)[number];

// A day with at least this much planned or logged cardio is fuelled as an
// endurance day.
export const ENDURANCE_MIN_SEC = 45 * 60;

export interface Macros {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface NutritionProfile {
  bodyweightKg: number | null;
  heightCm: number | null;
  goal: 'HYPERTROPHY' | 'STRENGTH' | 'FAT_LOSS' | 'RECOMP' | 'GENERAL_FITNESS' | null;
}

const CARBS_PER_KG: Record<DayKind, number> = { REST: 3.5, STRENGTH: 4.25, ENDURANCE: 5 };
const PROTEIN_PER_KG = 1.8;
const PROTEIN_PER_KG_FAT_LOSS = 2;
const FAT_PER_KG = 1;
const CARBS_SHIFT_PER_KG = { FAT_LOSS: -0.75, HYPERTROPHY: 0.5 } as const;
// Never suggest eating less than this, whatever the bodyweight and the goal.
export const MIN_CALORIES = 1600;
// Per-kg rules overshoot at a high bodyweight, so the weight they use stops
// at this BMI when the height is known.
const MAX_REFERENCE_BMI = 27;

function round5(n: number): number {
  return Math.round(n / 5) * 5;
}

export function macroCalories(m: Omit<Macros, 'calories'>): number {
  return m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
}

export function dayKindOf(day: { hasTraining: boolean; cardioSec: number }): DayKind {
  if (day.cardioSec >= ENDURANCE_MIN_SEC) return 'ENDURANCE';
  return day.hasTraining ? 'STRENGTH' : 'REST';
}

// The more demanding of two reads of the same day (the plan, and what was
// actually logged).
export function hardestKind(a: DayKind, b: DayKind): DayKind {
  return DAY_KINDS.indexOf(a) >= DAY_KINDS.indexOf(b) ? a : b;
}

// Null without a bodyweight: there is nothing to scale from.
export function dailyTargets(
  profile: NutritionProfile,
  today: DayKind,
  tomorrow: DayKind,
): Macros | null {
  const { bodyweightKg, heightCm, goal } = profile;
  if (!bodyweightKg || bodyweightKg <= 0) return null;
  const cap = heightCm ? MAX_REFERENCE_BMI * (heightCm / 100) ** 2 : Infinity;
  const kg = Math.min(bodyweightKg, cap);

  // Carbs go up the day before a long effort too.
  const fuelDay = tomorrow === 'ENDURANCE' ? 'ENDURANCE' : today;
  const shift = goal === 'FAT_LOSS' || goal === 'HYPERTROPHY' ? CARBS_SHIFT_PER_KG[goal] : 0;
  const proteinG = round5(
    kg * (goal === 'FAT_LOSS' ? PROTEIN_PER_KG_FAT_LOSS : PROTEIN_PER_KG),
  );
  const fatG = round5(kg * FAT_PER_KG);
  let carbsG = round5(kg * (CARBS_PER_KG[fuelDay] + shift));
  const missing = MIN_CALORIES - macroCalories({ proteinG, carbsG, fatG });
  if (missing > 0) carbsG += Math.ceil(missing / 20) * 5;
  return { calories: macroCalories({ proteinG, carbsG, fatG }), proteinG, carbsG, fatG };
}

export function sumMacros(rows: readonly Macros[]): Macros {
  const total = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  for (const r of rows) {
    total.calories += r.calories;
    total.proteinG += r.proteinG;
    total.carbsG += r.carbsG;
    total.fatG += r.fatG;
  }
  return {
    calories: Math.round(total.calories),
    proteinG: Math.round(total.proteinG),
    carbsG: Math.round(total.carbsG),
    fatG: Math.round(total.fatG),
  };
}

export type FoodTip =
  | { code: 'needWeight' }
  | { code: 'start' | 'onTrack' | 'above' }
  | { code: 'carbsTomorrow' | 'carbsToday' | 'proteinTraining' | 'protein'; grams: number };

// Small gaps are noise next to the error of a photo estimate.
const CARB_GAP_G = 40;
const PROTEIN_GAP_G = 25;
const ABOVE_RATIO = 1.15;

// One plain suggestion for the day. It only ever says what to add: going over
// gets a calm line, never a request to skip food or train it off.
export function foodTip(args: {
  targets: Macros | null;
  eaten: Macros;
  mealCount: number;
  today: DayKind;
  tomorrow: DayKind;
}): FoodTip {
  const { targets, eaten, mealCount, today, tomorrow } = args;
  if (!targets) return { code: 'needWeight' };
  if (mealCount === 0) return { code: 'start' };
  if (eaten.calories > targets.calories * ABOVE_RATIO) return { code: 'above' };
  const carbs = targets.carbsG - eaten.carbsG;
  const protein = targets.proteinG - eaten.proteinG;
  if (tomorrow === 'ENDURANCE' && carbs >= CARB_GAP_G) {
    return { code: 'carbsTomorrow', grams: round5(carbs) };
  }
  if (today === 'ENDURANCE' && carbs >= CARB_GAP_G) {
    return { code: 'carbsToday', grams: round5(carbs) };
  }
  if (protein >= PROTEIN_GAP_G) {
    return {
      code: today === 'STRENGTH' ? 'proteinTraining' : 'protein',
      grams: round5(protein),
    };
  }
  return { code: 'onTrack' };
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// A real calendar day, so 2027-02-31 is refused.
export function isDayKey(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
}

export function shiftDay(day: string, by: number): string {
  const at = new Date(`${day}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + by);
  return at.toISOString().slice(0, 10);
}

// 1 = Monday ... 7 = Sunday, the convention of Workout.dayOfWeek.
export function isoWeekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
}
