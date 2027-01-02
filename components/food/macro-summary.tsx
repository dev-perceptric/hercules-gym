'use client';

import { useId, useState, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import type { Macros } from '@/lib/nutrition';
import { cn } from '@/lib/utils';

function percent(value: number, target: number): number {
  return Math.min(100, Math.round((value / target) * 100));
}

// Stands in for a number that is not known yet. A zero would read as "nothing
// logged" while the meals are still loading, or could not be loaded.
const UNKNOWN = '-';

// The day in numbers: calories and protein. Tapping the total shows the rest.
// `eaten` is null until the meals are known.
export function MacroSummary({
  eaten,
  targets,
  children,
}: {
  eaten: Macros | null;
  targets: Macros | null;
  // Shown with the carbs and the fat.
  children?: ReactNode;
}) {
  const t = useTranslations('food');
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const restId = useId();
  return (
    <div className="panel flex flex-col gap-6 p-5">
      <div className="flex flex-col gap-4">
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-xl text-left"
          aria-expanded={open}
          aria-controls={restId}
          onClick={() => setOpen(!open)}
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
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
          </span>
          <ChevronDown
            className={cn(
              'size-5 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
            aria-hidden
          />
        </button>
        {eaten && targets && (
          <Progress
            className="h-3"
            aria-label={t('calories')}
            value={percent(eaten.calories, targets.calories)}
          />
        )}
      </div>
      <dl>
        <Macro name="proteinG" eaten={eaten} targets={targets} />
      </dl>
      <div id={restId} hidden={!open} className="flex flex-col gap-6 [&[hidden]]:hidden">
        <dl className="flex flex-col gap-6">
          <Macro name="carbsG" eaten={eaten} targets={targets} />
          <Macro name="fatG" eaten={eaten} targets={targets} />
        </dl>
        {children}
      </div>
    </div>
  );
}

const LABELS = { proteinG: 'protein', carbsG: 'carbs', fatG: 'fat' } as const;

function Macro({
  name,
  eaten,
  targets,
}: {
  name: keyof typeof LABELS;
  eaten: Macros | null;
  targets: Macros | null;
}) {
  const t = useTranslations('food');
  const label = t(LABELS[name]);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="font-semibold tabular-nums">
          {!eaten
            ? UNKNOWN
            : targets
              ? t('gramsOf', { value: eaten[name], target: targets[name] })
              : t('grams', { value: eaten[name] })}
        </dd>
      </div>
      {eaten && targets && (
        <Progress
          className="h-1.5"
          aria-label={label}
          value={percent(eaten[name], targets[name])}
        />
      )}
    </div>
  );
}
