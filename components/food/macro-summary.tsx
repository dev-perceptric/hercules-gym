'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Beef, Droplet, Flame, Wheat } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import type { Macros } from '@/lib/nutrition';

const MACROS = [
  { key: 'proteinG', label: 'protein', icon: Beef },
  { key: 'carbsG', label: 'carbs', icon: Wheat },
  { key: 'fatG', label: 'fat', icon: Droplet },
] as const;

function percent(value: number, target: number): number {
  return Math.min(100, Math.round((value / target) * 100));
}

// Stands in for a number that is not known yet. A zero would read as "nothing
// logged" while the meals are still loading, or could not be loaded.
const UNKNOWN = '-';

// The day in numbers: calories, then the three macros. Today shows the first.
// `eaten` is null until the meals are known.
export function MacroSummary({
  eaten,
  targets,
  caloriesOnly = false,
}: {
  eaten: Macros | null;
  targets: Macros | null;
  caloriesOnly?: boolean;
}) {
  const t = useTranslations('food');
  const format = useFormatter();
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <p className="flex items-baseline gap-2">
          <Flame className="size-7 shrink-0 self-center text-brand" aria-hidden />
          <span
            className="text-5xl font-bold tabular-nums tracking-tight"
            data-testid="food-calories"
          >
            {eaten ? format.number(eaten.calories) : UNKNOWN}
          </span>
          <span className="text-lg text-muted-foreground" data-testid="food-target">
            {targets ? `/ ${format.number(targets.calories)} ` : ''}
            {t('kcal')}
          </span>
        </p>
        {eaten && targets && (
          <Progress
            className="h-3"
            aria-label={t('calories')}
            value={percent(eaten.calories, targets.calories)}
          />
        )}
      </div>
      {!caloriesOnly && (
        <dl className="grid grid-cols-3 gap-6">
          {MACROS.map(({ key, label, icon: Icon }) => (
            <div key={key} className="flex min-w-0 flex-col gap-2">
              <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Icon className="size-4 shrink-0" aria-hidden />
                {t(label)}
              </dt>
              <dd className="font-semibold tabular-nums">
                {!eaten
                  ? UNKNOWN
                  : targets
                    ? t('gramsOf', { value: eaten[key], target: targets[key] })
                    : t('grams', { value: eaten[key] })}
              </dd>
              {eaten && targets && (
                <Progress
                  className="h-1.5"
                  aria-label={t(label)}
                  value={percent(eaten[key], targets[key])}
                />
              )}
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
