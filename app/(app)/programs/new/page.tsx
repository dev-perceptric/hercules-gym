import { LayoutTemplate } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Page, PageTitle, RowLink, Rows } from '@/components/shared/headings';
import { ProgramCreateForm } from '@/components/programs/program-create-form';

export default async function NewProgramPage() {
  const headings = await getTranslations('headings');
  const common = await getTranslations('common');

  return (
    <Page>
      <PageTitle
        title={headings('plan')}
        back={{ href: '/programs', label: common('actions.back') }}
      />
      <ProgramCreateForm />
      <Rows>
        <RowLink href="/programs/new/template" icon={LayoutTemplate}>
          {headings('templates')}
        </RowLink>
      </Rows>
    </Page>
  );
}
