import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ApiError, handleApiError, parseJsonBody, requireApiUserId } from '@/lib/api';
import { getDayPlan } from '@/lib/food-plan';
import { resolveCalendarTimeZone } from '@/lib/history-calendar';
import { isDayKey } from '@/lib/nutrition';
import { usualMeals } from '@/lib/usual-meals';
import { mealColumns, mealInputSchema } from '@/lib/schemas/meal';

// Far above a real day of eating; stops one day from growing without bound.
const MAX_MEALS_PER_DAY = 40;
// How far back the usual meals look: about two months of four meals a day.
const USUAL_FROM_LAST = 250;

// GET /api/meals?day=YYYY-MM-DD&tz=<IANA zone>: that day's meals and
// plan, and the usual meals to log again.
export async function GET(req: Request) {
  try {
    const userId = await requireApiUserId();
    const params = new URL(req.url).searchParams;
    const day = params.get('day') ?? '';
    if (!isDayKey(day)) throw new ApiError(400, 'Invalid day.');
    const timeZone = resolveCalendarTimeZone(params.get('tz') ?? undefined, 'UTC');
    const [meals, plan, recent] = await Promise.all([
      db.meal.findMany({ where: { userId, day }, orderBy: { createdAt: 'asc' } }),
      getDayPlan(userId, day, timeZone),
      db.meal.findMany({
        where: { userId, day: { lte: day } },
        orderBy: [{ day: 'desc' }, { createdAt: 'desc' }],
        take: USUAL_FROM_LAST,
      }),
    ]);
    return NextResponse.json({ meals, plan, usual: usualMeals(recent, day) });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/meals: save a meal the user has checked.
export async function POST(req: Request) {
  try {
    const userId = await requireApiUserId();
    const input = await parseJsonBody(req, mealInputSchema);
    if ((await db.meal.count({ where: { userId, day: input.day } })) >= MAX_MEALS_PER_DAY) {
      throw new ApiError(409, 'Too many meals on this day.');
    }
    const meal = await db.meal.create({ data: { userId, ...mealColumns(input) } });
    return NextResponse.json(meal, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
