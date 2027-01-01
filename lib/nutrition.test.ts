import { describe, expect, it } from 'vitest';
import {
  dailyTargets,
  dayKindOf,
  foodTip,
  hardestKind,
  isDayKey,
  isoWeekday,
  macroCalories,
  MIN_CALORIES,
  shiftDay,
  type Macros,
  type NutritionProfile,
} from './nutrition';

const profile = (over: Partial<NutritionProfile> = {}): NutritionProfile => ({
  bodyweightKg: 80,
  heightCm: 180,
  goal: null,
  ...over,
});
const targets: Macros = { calories: 2500, proteinG: 145, carbsG: 300, fatG: 80 };
const eaten = (over: Partial<Macros> = {}): Macros => ({
  calories: 1500,
  proteinG: 140,
  carbsG: 295,
  fatG: 50,
  ...over,
});

describe('dayKindOf', () => {
  it('reads rest, lifting and long cardio days', () => {
    expect(dayKindOf({ hasTraining: false, cardioSec: 0 })).toBe('REST');
    expect(dayKindOf({ hasTraining: true, cardioSec: 20 * 60 })).toBe('STRENGTH');
    expect(dayKindOf({ hasTraining: true, cardioSec: 45 * 60 })).toBe('ENDURANCE');
  });
  it('keeps the harder of the plan and the log', () => {
    expect(hardestKind('REST', 'ENDURANCE')).toBe('ENDURANCE');
    expect(hardestKind('STRENGTH', 'REST')).toBe('STRENGTH');
  });
});

describe('dailyTargets', () => {
  it('has no target without a bodyweight', () => {
    expect(dailyTargets(profile({ bodyweightKg: null }), 'REST', 'REST')).toBeNull();
  });
  it('gives an 80 kg person these numbers on a rest day', () => {
    expect(dailyTargets(profile(), 'REST', 'REST')).toEqual({
      calories: 2420,
      proteinG: 145,
      carbsG: 280,
      fatG: 80,
    });
  });
  it('moves only carbs with the day, up to an endurance day', () => {
    const [rest, lift, run] = (['REST', 'STRENGTH', 'ENDURANCE'] as const).map(
      (kind) => dailyTargets(profile(), kind, 'REST')!,
    );
    expect(rest!.carbsG).toBeLessThan(lift!.carbsG);
    expect(lift!.carbsG).toBeLessThan(run!.carbsG);
    expect(new Set([rest!.proteinG, lift!.proteinG, run!.proteinG]).size).toBe(1);
  });
  it('fuels the day before a long effort like the effort itself', () => {
    expect(dailyTargets(profile(), 'REST', 'ENDURANCE')).toEqual(
      dailyTargets(profile(), 'ENDURANCE', 'REST'),
    );
  });
  it('never goes under the calorie floor, even light and losing fat', () => {
    const t = dailyTargets(
      profile({ bodyweightKg: 42, heightCm: 150, goal: 'FAT_LOSS' }),
      'REST',
      'REST',
    )!;
    expect(t.calories).toBeGreaterThanOrEqual(MIN_CALORIES);
    expect(t.calories).toBe(macroCalories(t));
  });
  it('stops scaling at a high bodyweight when the height is known', () => {
    expect(dailyTargets(profile({ bodyweightKg: 150 }), 'REST', 'REST')).toEqual(
      dailyTargets(profile({ bodyweightKg: 87.48 }), 'REST', 'REST'),
    );
  });
});

describe('foodTip', () => {
  const tip = (over: Partial<Parameters<typeof foodTip>[0]>) =>
    foodTip({
      targets,
      eaten: eaten(),
      mealCount: 1,
      today: 'REST',
      tomorrow: 'REST',
      ...over,
    });
  it('asks for a bodyweight first, then a meal', () => {
    expect(tip({ targets: null })).toEqual({ code: 'needWeight' });
    expect(tip({ mealCount: 0 })).toEqual({ code: 'start' });
  });
  it('puts carbs for tomorrow ahead of a protein gap', () => {
    expect(
      tip({ tomorrow: 'ENDURANCE', today: 'STRENGTH', eaten: eaten({ carbsG: 200, proteinG: 60 }) }),
    ).toEqual({ code: 'carbsTomorrow', grams: 100 });
  });
  it('points at protein on a lifting day', () => {
    expect(tip({ today: 'STRENGTH', eaten: eaten({ proteinG: 103 }) })).toEqual({
      code: 'proteinTraining',
      grams: 40,
    });
  });
  it('ignores a low-carb rest day and small gaps', () => {
    expect(tip({ eaten: eaten({ carbsG: 100 }) })).toEqual({ code: 'onTrack' });
    expect(tip({ eaten: eaten({ proteinG: 125 }) })).toEqual({ code: 'onTrack' });
  });
  it('stays calm over the target and asks for nothing more', () => {
    expect(
      tip({ tomorrow: 'ENDURANCE', eaten: eaten({ calories: 3200, carbsG: 100 }) }),
    ).toEqual({ code: 'above' });
  });
});

describe('day keys', () => {
  it('accepts real days only', () => {
    expect(isDayKey('2028-02-29')).toBe(true);
    for (const bad of ['2027-02-29', '2027-13-01', '2027-1-1', 'today', '']) {
      expect(isDayKey(bad)).toBe(false);
    }
  });
  it('shifts over months and years and numbers Sunday 7', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2027-03-01', -1)).toBe('2027-02-28');
    expect(isoWeekday('2027-01-03')).toBe(7);
    expect(isoWeekday('2027-01-04')).toBe(1);
  });
});
