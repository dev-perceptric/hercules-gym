'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal } from 'lucide-react';
import { useAdvanced } from '@/components/shared/advanced-provider';
import { Switch } from '@/components/ui/switch';
import { saveAdvanced } from '@/lib/advanced';

export function AdvancedSwitch() {
  const t = useTranslations('headings');
  const advanced = useAdvanced();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex min-h-16 items-center gap-4 py-3 font-medium">
      <SlidersHorizontal className="size-5 shrink-0 text-brand" aria-hidden />
      <span className="flex-1">{t('advanced')}</span>
      <Switch
        checked={advanced}
        disabled={pending}
        onCheckedChange={(on) => {
          saveAdvanced(on);
          startTransition(() => router.refresh());
        }}
      />
    </label>
  );
}
