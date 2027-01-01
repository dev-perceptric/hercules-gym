'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ClipboardList, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Fold, Rows } from '@/components/shared/headings';
import { Button } from '@/components/ui/button';
import type { ProgramTemplate } from '@/lib/programs/templates';

interface Props {
  templates: ProgramTemplate[];
}

// "Start from a template" picker. Materializes the selected template into a
// real Program through the same /api/programs/from-template route the AI generator
// uses, so the structure is persisted exactly as written and the coach treats
// it like any user-authored program.
export function TemplatePicker({ templates }: Props) {
  const t = useTranslations('programs');
  const common = useTranslations('common');
  const router = useRouter();
  const [creatingSlug, setCreatingSlug] = useState<string | null>(null);

  async function instantiate(template: ProgramTemplate) {
    setCreatingSlug(template.slug);
    try {
      const res = await fetch('/api/programs/from-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template.program),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? `Error ${res.status}`);
      }
      const j = (await res.json()) as { id: string };
      toast.success(t('templateCreated'));
      router.push(`/programs/${j.id}`);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('createError'));
      setCreatingSlug(null);
    }
  }

  return (
    <Rows>
      {templates.map((template) => (
        <Fold
          key={template.slug}
          icon={ClipboardList}
          title={template.name}
          value={t('dayCount', { count: template.program.workouts.length })}
        >
          <ul className="flex flex-col gap-2">
            {template.program.workouts.map((workout, index) => (
              <li key={index}>{workout.name}</li>
            ))}
          </ul>
          {/* The credit owed to whoever wrote the program. */}
          <p className="text-sm text-muted-foreground">{template.attribution}</p>
          <Button
            type="button"
            className="h-14 text-base"
            disabled={creatingSlug !== null}
            onClick={() => instantiate(template)}
          >
            <Plus aria-hidden />
            {common('actions.add')}
          </Button>
        </Fold>
      ))}
    </Rows>
  );
}
