import { z } from 'zod';
import type { FoodProduct } from '@/lib/food-product';

// Open Food Facts (openfoodfacts.org): a free, volunteer-run database of
// packaged food, under the Open Database License. Only the barcode is sent.
const DEFAULT_URL = 'https://world.openfoodfacts.org';
const DEFAULT_USER_AGENT = 'FoodBarcodeLookup/1.0';
const TIMEOUT_MS = 8000;
const FIELDS =
  'product_name,brands,serving_quantity,serving_quantity_unit,nutrition_data_per,nutriments';

// The service failed or was unreachable, which says nothing about the product.
export class FoodLookupError extends Error {}

// Numbers sometimes arrive as text.
const num = z.coerce.number().finite();
const optionalNum = z
  .union([z.number(), z.string().trim().min(1)])
  .pipe(num)
  .optional()
  .catch(undefined);
const optionalText = z.string().trim().optional().catch(undefined);

const responseSchema = z.object({
  product: z.object({
    product_name: optionalText,
    brands: optionalText,
    serving_quantity: optionalNum,
    serving_quantity_unit: optionalText,
    nutrition_data_per: optionalText,
    nutriments: z.object({
      'energy-kcal_100g': optionalNum,
      // Kilojoules.
      energy_100g: optionalNum,
      proteins_100g: optionalNum,
      carbohydrates_100g: optionalNum,
      fat_100g: optionalNum,
    }),
  }),
});

const KJ_PER_KCAL = 4.184;
// Pure fat has 900 kcal per 100 g; the rest is room for rounding.
const MAX_KCAL = 950;
const MAX_MACROS_G = 105;
const MAX_SERVING_G = 2000;

// Volunteers type these numbers in. An entry with a gap or with impossible
// numbers reads as null, so it is never shown as if it were a label.
export function parseProduct(barcode: string, body: unknown): FoodProduct | null {
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) return null;
  const p = parsed.data.product;
  const n = p.nutriments;
  const calories =
    n['energy-kcal_100g'] ??
    (n.energy_100g === undefined ? undefined : n.energy_100g / KJ_PER_KCAL);
  const { proteins_100g: proteinG, carbohydrates_100g: carbsG, fat_100g: fatG } = n;
  if (
    calories === undefined ||
    proteinG === undefined ||
    carbsG === undefined ||
    fatG === undefined
  ) {
    return null;
  }
  if (Math.min(calories, proteinG, carbsG, fatG) < 0) return null;
  if (calories > MAX_KCAL || proteinG + carbsG + fatG > MAX_MACROS_G) return null;

  const brand = p.brands?.split(',')[0]?.trim().slice(0, 80) || null;
  const name = p.product_name?.slice(0, 80).trim() || brand;
  if (!name) return null;
  const serving = p.serving_quantity;
  return {
    barcode,
    name,
    brand,
    calories,
    proteinG,
    carbsG,
    fatG,
    servingG: serving && serving > 0 && serving <= MAX_SERVING_G ? serving : null,
    liquid: p.nutrition_data_per === '100ml' || p.serving_quantity_unit === 'ml',
  };
}

// Null when the product is unknown or its entry is not usable. Throws
// FoodLookupError when the service did not answer.
export async function fetchProduct(barcode: string): Promise<FoodProduct | null> {
  const base = process.env.OPEN_FOOD_FACTS_URL || DEFAULT_URL;
  let res: Response;
  let body: unknown;
  try {
    res = await fetch(`${base}/api/v2/product/${barcode}.json?fields=${FIELDS}`, {
      headers: { 'User-Agent': process.env.OPEN_FOOD_FACTS_USER_AGENT || DEFAULT_USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`status ${res.status}`);
    body = await res.json();
  } catch (err) {
    throw new FoodLookupError('Open Food Facts did not answer.', { cause: err });
  }
  return parseProduct(barcode, body);
}
