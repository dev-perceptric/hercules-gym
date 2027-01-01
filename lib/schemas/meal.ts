import { z } from 'zod';
import { isDayKey, sumMacros } from '@/lib/nutrition';
import { extractJsonObject } from '@/lib/schemas/set-parse';

export const MAX_MEAL_ITEMS = 20;

const wholeNumber = (max: number) =>
  z.number().finite().min(0).max(max).transform((n) => Math.round(n));

export const mealItemSchema = z.object({
  name: z.string().trim().min(1, 'Every food needs a name.').max(80),
  portion: z.string().trim().max(60).optional(),
  calories: wholeNumber(5000),
  proteinG: wholeNumber(500),
  carbsG: wholeNumber(1000),
  fatG: wholeNumber(500),
});
export type MealItem = z.infer<typeof mealItemSchema>;

export const dayKeySchema = z.string().refine(isDayKey, 'Invalid day.');

export const mealInputSchema = z.object({
  day: dayKeySchema,
  name: z.string().trim().min(1, 'The meal needs a name.').max(80),
  items: z.array(mealItemSchema).min(1, 'Add at least one food.').max(MAX_MEAL_ITEMS),
});
export type MealInput = z.infer<typeof mealInputSchema>;

// The columns of a meal row; the totals are always the server's own sums.
export function mealColumns(input: MealInput) {
  return { ...input, ...sumMacros(input.items) };
}

const estimateSchema = mealInputSchema.omit({ day: true });
export type MealEstimate = z.infer<typeof estimateSchema>;

// Model output is untrusted: anything but a complete, in-range estimate
// (no food in the picture, prose, absurd numbers) reads as null.
export function parseMealEstimate(text: string): MealEstimate | null {
  const json = extractJsonObject(text);
  if (!json) return null;
  try {
    const parsed = estimateSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
