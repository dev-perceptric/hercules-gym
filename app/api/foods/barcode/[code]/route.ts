import { NextResponse } from 'next/server';
import { ApiError, handleApiError, requireApiUserId } from '@/lib/api';
import { normalizeBarcode } from '@/lib/barcode';
import { db } from '@/lib/db';
import type { FoodProduct } from '@/lib/food-product';
import { fetchProduct, FoodLookupError } from '@/lib/open-food-facts';
import { rateLimit } from '@/lib/rate-limit';

const PER_USER_PER_MINUTE = 30;
// Open Food Facts allows 100 product reads a minute from one address, which
// every user of this server shares.
const OUTGOING_PER_MINUTE = 90;
// Recipes and labels change: a kept product is read again after this long.
const FRESH_MS = 90 * 24 * 60 * 60 * 1000;

// GET /api/foods/barcode/:code: the packaged food behind a barcode, from this
// server's own copy when it has been scanned before.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const userId = await requireApiUserId();
    const barcode = normalizeBarcode((await params).code);
    if (!barcode) throw new ApiError(400, 'Invalid barcode.');

    const kept = await db.foodProduct.findUnique({
      where: { barcode },
    });
    if (kept && Date.now() - kept.fetchedAt.getTime() < FRESH_MS) return answer(kept);

    for (const [key, limit] of [
      [`food-barcode:${userId}`, PER_USER_PER_MINUTE],
      ['food-barcode-outgoing', OUTGOING_PER_MINUTE],
    ] as const) {
      const rl = rateLimit(key, limit, 60_000);
      if (rl.ok) continue;
      if (kept) return answer(kept);
      return NextResponse.json(
        { error: 'Too many barcodes for now.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
      );
    }

    let product: FoodProduct | null;
    try {
      product = await fetchProduct(barcode);
    } catch (err) {
      if (!(err instanceof FoodLookupError)) throw err;
      // An old copy beats no answer.
      if (kept) return answer(kept);
      throw new ApiError(502, 'The food database did not answer.');
    }
    if (!product) {
      if (kept) return answer(kept);
      throw new ApiError(404, 'Product not found.');
    }
    const row = { ...product, fetchedAt: new Date() };
    await db.foodProduct.upsert({ where: { barcode }, create: row, update: row });
    return answer(product);
  } catch (err) {
    return handleApiError(err);
  }
}

function answer(p: FoodProduct) {
  const { barcode, name, brand, calories, proteinG, carbsG, fatG, servingG, liquid } = p;
  return NextResponse.json({
    product: { barcode, name, brand, calories, proteinG, carbsG, fatG, servingG, liquid },
  });
}
