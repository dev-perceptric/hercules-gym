import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { cardioDistanceUnit } from '@/lib/cardio';
import { DistanceUnitProvider } from '@/components/shared/distance-unit-provider';
import { EffortScaleProvider } from '@/components/shared/effort-scale-provider';
import { Page, PageTitle } from '@/components/shared/headings';
import { ProgramGenerator } from '@/components/programs/program-generator';

export default async function GenerateProgramPage() {
  const headings = await getTranslations('headings');
  const common = await getTranslations('common');
  const session = await requireSession();
  // The draft's effort targets follow the user's scale (issue #390), and the
  // distance and speed of a cardio exercise their distance unit (issue #558).
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { effortScale: true, unit: true, distanceUnit: true },
  });

  return (
    <Page>
      <PageTitle
        title={headings('aiPlan')}
        back={{ href: '/programs', label: common('actions.back') }}
      />
      <EffortScaleProvider scale={user?.effortScale ?? 'RIR'}>
        <DistanceUnitProvider unit={cardioDistanceUnit(user)}>
          <ProgramGenerator />
        </DistanceUnitProvider>
      </EffortScaleProvider>
    </Page>
  );
}
