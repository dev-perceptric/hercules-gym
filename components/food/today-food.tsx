'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Camera } from 'lucide-react';
import { MacroSummary } from '@/components/food/macro-summary';
import { Button } from '@/components/ui/button';
import { dateKeyInTimeZone } from '@/lib/history-calendar';
import { browserTimeZone } from '@/lib/last-done';
import { sumMacros, type Macros } from '@/lib/nutrition';

// Today's food on the Today page. Loaded after mount: only the browser knows
// the eater's day. Offline or on an error it stays at zero; Food reports it.
export function TodayFood() {
  const t = useTranslations('food');
  const [data, setData] = useState<{ eaten: Macros; targets: Macros | null } | null>(null);

  useEffect(() => {
    let current = true;
    const query = new URLSearchParams({
      day: dateKeyInTimeZone(new Date()),
      tz: browserTimeZone(),
    });
    fetch(`/api/meals?${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { meals: Macros[]; plan: { targets: Macros | null } } | null) => {
        if (current && body) setData({ eaten: sumMacros(body.meals), targets: body.plan.targets });
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  return (
    <>
      <MacroSummary
        caloriesOnly
        eaten={data?.eaten ?? sumMacros([])}
        targets={data?.targets ?? null}
      />
      <Button asChild variant="secondary" className="h-14 text-base">
        <Link href="/food">
          <Camera aria-hidden />
          {t('takePhoto')}
        </Link>
      </Button>
    </>
  );
}
