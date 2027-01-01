import { getTranslations } from 'next-intl/server';
import { requireSession } from '@/lib/auth';
import { TemplatePicker } from '@/components/programs/template-picker';
import { Page, PageTitle } from '@/components/shared/headings';
import { programTemplates } from '@/lib/programs/templates';

export default async function TemplateProgramPage() {
  const headings = await getTranslations('headings');
  const common = await getTranslations('common');
  await requireSession();

  return (
    <Page>
      <PageTitle
        title={headings('templates')}
        back={{ href: '/programs/new', label: common('actions.back') }}
      />
      <TemplatePicker templates={programTemplates} />
    </Page>
  );
}
