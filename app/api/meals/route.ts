import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ApiError, handleApiError, parseJsonBody, requireApiUserId } from '@/lib/api';
import { getDayPlan } from '@/lib/food-plan';
import { resolveCalendarTimeZone } from '@/lib/history-calendar';
import { isDayKey } from '@/lib/nutrition';
import { mealColumns, mealInputSchema } from '@/lib/schemas/meal';

// Far above a real day of eating; stops one day from growing without bound.
const MAX_MEALS_PER_DAY = 40;

// GET /api/meals?day=YYYY-MM-DD&tz=<IANA zone>: that day's meals and plan.
export async function GET(req: Request) {
  try {
    const userId = await requireApiUserId();
    const params = new URL(req.url).searchParams;
    const day = params.get('day') ?? '';
    if (!isDayKey(day)) throw new ApiError(400, 'Invalid day.');
    const timeZone = resolveCalendarTimeZone(params.get('tz') ?? undefined, 'UTC');
    const [meals, plan] = await Promise.all([
      db.meal.findMany({ where: { userId, day }, orderBy: { createdAt: 'asc' } }),
      getDayPlan(userId, day, timeZone),
    ]);
    return NextResponse.json({ meals, plan });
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
