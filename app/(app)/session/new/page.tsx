import { BookOpen, CalendarDays, ClipboardList } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { Page, PageTitle, RowLink, Rows } from '@/components/shared/headings';
import { WorkoutStartList } from '@/components/session/workout-start-list';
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
  const [activeProgram, user, gyms] = await Promise.all([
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
  ]);

  return (
    <Page>
      <PageTitle title={headings('train')} />
      {/* Always rendered: with no plan it still offers the free workout (issue
          #388) and the gym choice that goes with it. */}
      <WorkoutStartList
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
      <Rows>
        <RowLink href="/programs" icon={ClipboardList}>
          {headings('plans')}
        </RowLink>
        <RowLink href="/exercises" icon={BookOpen}>
          {headings('exercises')}
        </RowLink>
        <RowLink href="/history" icon={CalendarDays}>
          {headings('history')}
        </RowLink>
      </Rows>
    </Page>
  );
}
