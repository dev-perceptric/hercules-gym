import { mealItemSchema, type MealItem } from '@/lib/schemas/meal';

// A packaged food, with its numbers per 100 g (per 100 ml when `liquid`).
export interface FoodProduct {
  barcode: string;
  name: string;
  brand: string | null;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  servingG: number | null;
  liquid: boolean;
}

// What was eaten of a product, as one food of a meal. Null when the amount is
// not a positive number or gives more than a meal can hold.
export function productPortion(product: FoodProduct, amount: number): MealItem | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const share = (per100: number) => (per100 * amount) / 100;
  const parsed = mealItemSchema.safeParse({
    name: product.name,
    portion: `${Math.round(amount * 10) / 10} ${product.liquid ? 'ml' : 'g'}`,
    calories: share(product.calories),
    proteinG: share(product.proteinG),
    carbsG: share(product.carbsG),
    fatG: share(product.fatG),
  });
  return parsed.success ? parsed.data : null;
}
