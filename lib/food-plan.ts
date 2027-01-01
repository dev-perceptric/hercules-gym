import { db } from '@/lib/db';
import { dateKeyInTimeZone } from '@/lib/history-calendar';
import {
  dailyTargets,
  dayKindOf,
  hardestKind,
  isoWeekday,
  shiftDay,
  type DayKind,
  type Macros,
  type NutritionProfile,
} from '@/lib/nutrition';

// Joins the food log to the training plan: what kind of day it is, and the
// targets that follow.

interface PlannedWorkout {
  name: string;
  dayOfWeek: number | null;
  exercises: Array<{ targetDurationSec: number | null; exercise: { category: string } }>;
}

export interface DayPlan {
  today: DayKind;
  tomorrow: DayKind;
  workoutName: string | null;
  targets: Macros | null;
}

const profileSelect = { bodyweight: true, heightCm: true, goal: true } as const;

async function loadPlan(userId: string) {
  const [user, program] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: profileSelect }),
    db.program.findFirst({
      where: { userId, isActive: true },
      select: {
        workouts: {
          orderBy: { order: 'asc' },
          select: {
            name: true,
            dayOfWeek: true,
            exercises: {
              select: { targetDurationSec: true, exercise: { select: { category: true } } },
            },
          },
        },
      },
    }),
  ]);
  const profile: NutritionProfile = {
    bodyweightKg: user?.bodyweight ?? null,
    heightCm: user?.heightCm ?? null,
    goal: user?.goal ?? null,
  };
  return { profile, workouts: program?.workouts ?? [] };
}

function plannedOn(workouts: readonly PlannedWorkout[], day: string) {
  const weekday = isoWeekday(day);
  const planned = workouts.filter((w) => w.dayOfWeek === weekday && w.exercises.length > 0);
  const cardioSec = planned
    .flatMap((w) => w.exercises)
    .filter((e) => e.exercise.category === 'CARDIO')
    .reduce((sum, e) => sum + (e.targetDurationSec ?? 0), 0);
  return {
    kind: dayKindOf({ hasTraining: planned.length > 0, cardioSec }),
    name: planned[0]?.name ?? null,
  };
}

// What was really trained on that day in the eater's time zone, so a run done
// on a planned rest day still counts.
async function loggedKind(userId: string, day: string, timeZone: string): Promise<DayKind> {
  // No zone is more than 14 hours from UTC; the exact day is checked below.
  const sessions = await db.session.findMany({
    where: {
      userId,
      startedAt: {
        gte: new Date(`${shiftDay(day, -1)}T00:00:00Z`),
        lt: new Date(`${shiftDay(day, 2)}T00:00:00Z`),
      },
    },
    select: {
      startedAt: true,
      sets: { where: { isWarmup: false }, select: { durationSec: true } },
    },
  });
  const sets = sessions
    .filter((s) => dateKeyInTimeZone(s.startedAt, timeZone) === day)
    .flatMap((s) => s.sets);
  return dayKindOf({
    hasTraining: sets.length > 0,
    cardioSec: sets.reduce((sum, s) => sum + (s.durationSec ?? 0), 0),
  });
}

export async function getDayPlan(
  userId: string,
  day: string,
  timeZone: string,
): Promise<DayPlan> {
  const [{ profile, workouts }, logged] = await Promise.all([
    loadPlan(userId),
    loggedKind(userId, day, timeZone),
  ]);
  const planned = plannedOn(workouts, day);
  const today = hardestKind(planned.kind, logged);
  const tomorrow = plannedOn(workouts, shiftDay(day, 1)).kind;
  return {
    today,
    tomorrow,
    workoutName: planned.name,
    targets: dailyTargets(profile, today, tomorrow),
  };
}

export interface NutritionSummary {
  days: Array<{ day: string; mealsLogged: number; eaten: Macros; target: Macros | null }>;
}

const COACH_DAYS = 7;

// The last logged days for the AI coach, newest first. Null when nothing was
// logged lately, so the coach of a user without a food log sees no section.
export async function nutritionSummary(
  userId: string,
  now: Date,
): Promise<NutritionSummary | null> {
  const since = shiftDay(now.toISOString().slice(0, 10), -COACH_DAYS);
  const rows = await db.meal.groupBy({
    by: ['day'],
    where: { userId, day: { gte: since } },
    _count: true,
    _sum: { calories: true, proteinG: true, carbsG: true, fatG: true },
    orderBy: { day: 'desc' },
    take: COACH_DAYS,
  });
  if (rows.length === 0) return null;
  const { profile, workouts } = await loadPlan(userId);
  return {
    days: rows.map((r) => ({
      day: r.day,
      mealsLogged: r._count,
      eaten: {
        calories: r._sum.calories ?? 0,
        proteinG: r._sum.proteinG ?? 0,
        carbsG: r._sum.carbsG ?? 0,
        fatG: r._sum.fatG ?? 0,
      },
      target: dailyTargets(
        profile,
        plannedOn(workouts, r.day).kind,
        plannedOn(workouts, shiftDay(r.day, 1)).kind,
      ),
    })),
  };
}
