import Link from 'next/link';
import { ChevronRight, ClipboardList, Plus, Sparkles } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { Page, PageTitle } from '@/components/shared/headings';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getTrainingDisplayName } from '@/i18n/training-names';
import { programDisplayName } from '@/lib/generated-sessions';

export default async function ProgramsPage() {
  const t = await getTranslations('programs');
  const common = await getTranslations('common');
  const headings = await getTranslations('headings');
  const locale = await getLocale();
  const session = await requireSession();
  const programs = await db.program.findMany({
    where: { userId: session.userId },
    orderBy: [{ isActive: 'desc' }, { startDate: 'desc' }],
    include: {
      _count: { select: { workouts: true } },
    },
  });

  return (
    <Page>
      <PageTitle
        title={headings('plans')}
        back={{ href: '/session/new', label: common('actions.back') }}
      />

      {programs.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {programs.map((p) => (
            <li key={p.id}>
              <Link href={`/programs/${p.id}`} className="flex min-h-20 items-center gap-4 py-4">
                <ClipboardList className="size-5 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold">
                    {programDisplayName(p, common('generatedSessionsProgram'), (name) =>
                      getTrainingDisplayName(name, locale),
                    )}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {common('counts.workouts', { count: p._count.workouts })}
                  </span>
                </span>
                {p.isActive && <Badge>{t('active')}</Badge>}
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Button asChild className="min-h-tap text-base">
          <Link href="/programs/generate">
            <Sparkles aria-hidden />
            {headings('aiPlan')}
          </Link>
        </Button>
        <Button asChild variant="secondary" className="min-h-tap text-base">
          <Link href="/programs/new">
            <Plus aria-hidden />
            {headings('plan')}
          </Link>
        </Button>
      </div>
    </Page>
  );
}
