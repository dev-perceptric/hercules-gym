import { NextResponse } from 'next/server';
import { ApiError, handleApiError, readBodyBytesWithCap, requireApiUserId } from '@/lib/api';
import { aiErrorResponse } from '@/lib/ai-error-response';
import { LlmError } from '@/lib/llm';
import { readMealPhoto } from '@/lib/meal-photo';
import { sniffImageType } from '@/lib/progress-photo';
import { rateLimit } from '@/lib/rate-limit';

// The page sends a photo scaled down to about 1280 px, well under this.
const MAX_MEAL_PHOTO_BYTES = 5 * 1024 * 1024;
// Every scan is a paid AI call, so it has a daily budget as well.
const PER_MINUTE = 6;
const PER_DAY = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// POST /api/meals/scan: raw image bytes in, { estimate } out. Saves nothing:
// a null estimate means no food could be read from the picture.
export async function POST(req: Request) {
  try {
    const userId = await requireApiUserId();
    const bytes = await readBodyBytesWithCap(req, MAX_MEAL_PHOTO_BYTES);
    const mimeType = sniffImageType(bytes);
    if (!mimeType) throw new ApiError(415, 'Unsupported image type. Use JPEG, PNG or WebP.');

    // Only a readable picture counts against the budget.
    for (const [limit, windowMs] of [
      [PER_MINUTE, 60_000],
      [PER_DAY, DAY_MS],
    ] as const) {
      const rl = rateLimit(`meal-scan:${userId}`, limit, windowMs);
      if (!rl.ok) {
        return NextResponse.json(
          { error: 'Too many photos for now.' },
          { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
        );
      }
    }

    try {
      return NextResponse.json({ estimate: await readMealPhoto(bytes, mimeType) });
    } catch (err) {
      if (err instanceof LlmError) return aiErrorResponse('meal photo', err);
      throw err;
    }
  } catch (err) {
    return handleApiError(err);
  }
}
