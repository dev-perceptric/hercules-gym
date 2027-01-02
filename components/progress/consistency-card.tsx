import { Flame } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SectionTitle } from '@/components/shared/headings';
import type { ConsistencyWeek } from '@/lib/stats';

interface Props {
  weeks: ConsistencyWeek[];
  currentStreak: number;
}

function shortLabelFromWeekKey(weekKey: string) {
  // "2026-W18" -> "W18"
  const parts = weekKey.split('-W');
  return parts[1] ? `W${parts[1]}` : weekKey;
}

// Read-only consistency card: current streak plus a compact per-week bar of
// trained days over the window. On-streak weeks are filled, off weeks muted.
export function ConsistencyCard({ weeks, currentStreak }: Props) {
  const t = useTranslations('progress.consistency');
  const headings = useTranslations('headings');
  const maxTrained = Math.max(1, ...weeks.map((w) => w.trainedDays));

  return (
    <section className="panel flex flex-col gap-4 p-5">
      <SectionTitle icon={Flame}>{headings('streak')}</SectionTitle>
      <p className="flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums">{currentStreak}</span>
        <span className="text-muted-foreground">{t('streak', { weeks: currentStreak })}</span>
      </p>

      <div className="flex items-end gap-1" role="list" aria-label={t('aria')}>
        {weeks.map((w) => {
          const heightPct = Math.round((w.trainedDays / maxTrained) * 100);
          return (
            <div
              key={w.weekKey}
              role="listitem"
              className="flex flex-1 flex-col items-center gap-1"
              title={t('weekTitle', {
                week: shortLabelFromWeekKey(w.weekKey),
                days: w.trainedDays,
              })}
            >
              <div className="flex h-16 w-full items-end">
                <div
                  className={`w-full rounded-sm ${
                    w.onStreak ? 'bg-primary' : 'bg-muted'
                  } ${w.isCurrent ? 'ring-2 ring-brand/40' : ''}`}
                  style={{ height: `${Math.max(heightPct, w.trainedDays > 0 ? 8 : 4)}%` }}
                />
              </div>
              <span className="text-xs tabular-nums text-muted-foreground">{w.trainedDays}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
