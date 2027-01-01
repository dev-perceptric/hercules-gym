import { BookOpen, CalendarDays, ClipboardList } from 'lucide-react';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { Page, PageTitle, TileLink } from '@/components/shared/headings';
import { WorkoutStartList } from '@/components/session/workout-start-list';
import { dateKeyInTimeZone } from '@/lib/history-calendar';
import { pickNextWorkout } from '@/lib/next-workout';
import { isoWeekday } from '@/lib/nutrition';
import { getTrainingDisplayName } from '@/i18n/training-names';

const DAY_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export default async function NewSessionPage() {
  const headings = await getTranslations('headings');
  const common = await getTranslations('common');
  const locale = await getLocale();
  const session = await requireSession();
  const [activeProgram, user, gyms, lastSession, timeZone] = await Promise.all([
    db.program.findFirst({
      where: { userId: session.userId, isActive: true },
      include: {
        workouts: {
          orderBy: { order: 'asc' },
          include: {
            _count: { select: { exercises: true } },
          },
        },
      },
    }),
    db.user.findUnique({ where: { id: session.userId }, select: { activeGymId: true } }),
    db.gym.findMany({
      where: { userId: session.userId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    db.session.findFirst({
      where: { userId: session.userId, finishedAt: { not: null }, workoutId: { not: null } },
      orderBy: { startedAt: 'desc' },
      select: { workoutId: true, startedAt: true },
    }),
    getTimeZone(),
  ]);

  // The same pick as on Today, so both pages point at one workout.
  const today = dateKeyInTimeZone(new Date(), timeZone);
  const next = pickNextWorkout(
    (activeProgram?.workouts ?? []).map((w) => ({ ...w, exerciseCount: w._count.exercises })),
    isoWeekday(today),
    lastSession && {
      workoutId: lastSession.workoutId,
      today: dateKeyInTimeZone(lastSession.startedAt, timeZone) === today,
    },
  );

  return (
    <Page>
      <PageTitle title={headings('train')} />
      <nav className="grid grid-cols-3 gap-2">
        <TileLink href="/programs" icon={ClipboardList}>
          {headings('plans')}
        </TileLink>
        <TileLink href="/exercises" icon={BookOpen}>
          {headings('exercises')}
        </TileLink>
        <TileLink href="/history" icon={CalendarDays}>
          {headings('history')}
        </TileLink>
      </nav>
      {/* Always rendered: with no plan it still offers the free workout (issue
          #388) and the gym choice that goes with it. */}
      <WorkoutStartList
        nextWorkoutId={next?.id ?? null}
        activeGymId={user?.activeGymId ?? null}
        gyms={gyms}
        workouts={(activeProgram?.workouts ?? []).map((w) => {
          const dayKey = w.dayOfWeek != null ? DAY_KEYS[w.dayOfWeek - 1] : null;
          return {
            id: w.id,
            name: getTrainingDisplayName(w.name, locale),
            day: dayKey ? common(`days.${dayKey}`) : null,
            exerciseCount: w._count.exercises,
          };
        })}
      />
    </Page>
  );
}
