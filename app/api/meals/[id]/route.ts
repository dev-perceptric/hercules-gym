import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ApiError, handleApiError, parseJsonBody, requireApiUserId } from '@/lib/api';
import { mealColumns, mealInputSchema } from '@/lib/schemas/meal';

interface Ctx {
  params: Promise<{ id: string }>;
}

// Both writes carry the owner in the query, so another user's meal is a 404.
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const userId = await requireApiUserId();
    const { id } = await params;
    const input = await parseJsonBody(req, mealInputSchema);
    const meal = await db.meal.update({ where: { id, userId }, data: mealColumns(input) });
    return NextResponse.json(meal);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const userId = await requireApiUserId();
    const { id } = await params;
    const { count } = await db.meal.deleteMany({ where: { id, userId } });
    if (count === 0) throw new ApiError(404, 'Not found.');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
