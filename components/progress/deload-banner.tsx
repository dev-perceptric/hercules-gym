'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { BatteryCharging, Play, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { DeloadReason } from '@/lib/deload';
import { SectionTitle } from '@/components/shared/headings';

interface Props {
  reasons: DeloadReason[];
  // End of the active planned deload week (ISO string), or null when none is
  // running. The server only passes a future timestamp here.
  deloadUntil: string | null;
}

// Banner shown on the progress page when recommendDeload fires or a planned
// deload week is running (issue #112). One tap starts the deload week (the
// suggestion engine then steps loads down ~10%); while active it shows the end
// date and lets the user end it early.
export function DeloadBanner({ reasons, deloadUntil }: Props) {
  const t = useTranslations('progress.deload');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const format = useFormatter();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const active = deloadUntil != null;

  if (!active && reasons.length === 0) return null;

  async function startDeload() {
    setBusy(true);
    try {
      const res = await fetch('/api/deload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? t('startError'));
        return;
      }
      toast.success(t('started'));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function endDeload() {
    setBusy(true);
    try {
      const res = await fetch('/api/deload', { method: 'DELETE' });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? t('endError'));
        return;
      }
      toast.success(t('ended'));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <SectionTitle icon={BatteryCharging}>{headings('recoveryWeek')}</SectionTitle>
        {active && (
          <p className="ml-8 text-muted-foreground">
            {format.dateTime(new Date(deloadUntil!), { day: '2-digit', month: 'short' })}
          </p>
        )}
      </div>
      <Button
        variant={active ? 'secondary' : 'default'}
        onClick={active ? endDeload : startDeload}
        disabled={busy}
      >
        {active ? <Square aria-hidden /> : <Play aria-hidden />}
        {active ? common('actions.finish') : common('actions.start')}
      </Button>
    </section>
  );
}
