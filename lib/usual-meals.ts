import type { Macros } from '@/lib/nutrition';

const MAX_USUAL = 4;

export interface LoggedMeal extends Macros {
  day: string;
  name: string;
  items: unknown;
}

const nameKey = (name: string) => name.trim().toLowerCase();

// The meals eaten most often, for logging one again with a tap. `meals` comes
// newest first; the same name is the same meal, in its latest version. What is
// already on `day` is left out.
export function usualMeals<T extends LoggedMeal>(meals: readonly T[], day: string): T[] {
  const byName = new Map<string, { meal: T; count: number; onDay: boolean }>();
  for (const meal of meals) {
    const key = nameKey(meal.name);
    const seen = byName.get(key) ?? { meal, count: 0, onDay: false };
    seen.count += 1;
    seen.onDay ||= meal.day === day;
    byName.set(key, seen);
  }
  // The sort is stable, so equally common meals stay newest first.
  return [...byName.values()]
    .filter((m) => !m.onDay)
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_USUAL)
    .map((m) => m.meal);
}
