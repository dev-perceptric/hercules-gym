import Link from 'next/link';
import {
  ClipboardList,
  Dumbbell,
  HeartPulse,
  Play,
  TrendingUp,
  Trophy,
  Utensils,
} from 'lucide-react';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { TodayFood } from '@/components/food/today-food';
import { StartWorkoutButton } from '@/components/session/start-workout-button';
import { Page, PageTitle, RowLink, Rows, SectionTitle } from '@/components/shared/headings';
import { Button } from '@/components/ui/button';
import { dateKeyInTimeZone } from '@/lib/history-calendar';
import { getHomeInsight } from '@/lib/home-insight';
import { pickNextWorkout } from '@/lib/next-workout';
import { isoWeekday } from '@/lib/nutrition';
import { getTrainingDisplayName } from '@/i18n/training-names';

const INSIGHTS = {
  deload: { icon: HeartPulse, title: 'recoveryWeek' },
  stall: { icon: TrendingUp, title: 'plateaus' },
  pr: { icon: Trophy, title: 'records' },
} as const;

export default async function TodayPage() {
  const t = await getTranslations('headings');
  const common = await getTranslations('common');
  const locale = await getLocale();
  const timeZone = await getTimeZone();
  const session = await requireSession();
  const now = new Date();

  const [inProgress, program, lastSession, user, insight] = await Promise.all([
    // An unfinished session is resumed rather than left behind.
    db.session.findFirst({
      where: { userId: session.userId, finishedAt: null },
      orderBy: { startedAt: 'desc' },
      select: { id: true, workout: { select: { name: true } } },
    }),
    db.program.findFirst({
      where: { userId: session.userId, isActive: true },
      select: {
        id: true,
        workouts: {
          orderBy: { order: 'asc' },
          select: {
            id: true,
            name: true,
            dayOfWeek: true,
            _count: { select: { exercises: true } },
          },
        },
      },
    }),
    db.session.findFirst({
      where: { userId: session.userId, finishedAt: { not: null }, workoutId: { not: null } },
      orderBy: { startedAt: 'desc' },
      select: { workoutId: true, startedAt: true },
    }),
    db.user.findUnique({ where: { id: session.userId }, select: { activeGymId: true } }),
    // The one thing worth knowing today (issue #237), from the existing
    // derivations. "On track" is not news, so it is not shown.
    getHomeInsight(session.userId, now, locale),
  ]);

  const today = dateKeyInTimeZone(now, timeZone);
  const next = pickNextWorkout(
    (program?.workouts ?? []).map((w) => ({ ...w, exerciseCount: w._count.exercises })),
    isoWeekday(today),
    lastSession && {
      workoutId: lastSession.workoutId,
      today: dateKeyInTimeZone(lastSession.startedAt, timeZone) === today,
    },
  );
  const big = 'min-h-tap w-full text-lg font-semibold';

  return (
    <Page>
      <PageTitle title={t('today')} />

      <section className="flex flex-col gap-6">
        <SectionTitle icon={Dumbbell}>{t('workout')}</SectionTitle>
        {inProgress ? (
          <>
            <p className="text-2xl font-semibold tracking-tight">
              {inProgress.workout
                ? getTrainingDisplayName(inProgress.workout.name, locale)
                : t('freeWorkout')}
            </p>
            <Button asChild className={big}>
              <Link href={`/session/${inProgress.id}`}>
                <Play className="fill-current" aria-hidden />
                {common('actions.resume')}
              </Link>
            </Button>
          </>
        ) : next ? (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-2xl font-semibold tracking-tight">
                {getTrainingDisplayName(next.name, locale)}
              </p>
              <p className="text-muted-foreground">
                {common('counts.exercises', { count: next.exerciseCount })}
              </p>
            </div>
            <StartWorkoutButton workoutId={next.id} gymId={user?.activeGymId ?? null} />
          </>
        ) : (
          <Button asChild className={big}>
            <Link href={program ? `/programs/${program.id}` : '/programs'}>
              <ClipboardList aria-hidden />
              {t(program ? 'plan' : 'plans')}
            </Link>
          </Button>
        )}
      </section>

      <section className="flex flex-col gap-6">
        <SectionTitle icon={Utensils}>{t('food')}</SectionTitle>
        <TodayFood />
      </section>

      {insight && insight.kind !== 'on-track' && (
        <Rows>
          <RowLink href={insight.href} icon={INSIGHTS[insight.kind].icon}>
            {t(INSIGHTS[insight.kind].title)}
          </RowLink>
        </Rows>
      )}
    </Page>
  );
}
