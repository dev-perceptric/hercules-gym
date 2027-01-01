'use client';

import { useAdvanced } from '@/components/shared/advanced-provider';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FastForward, Minus, Pause, Play, Plus, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { REST_ADJUST_STEP_MS, restRemainingMs } from '@/lib/rest-timer';
import { playRestEndBeep } from '@/lib/sound';
import { formatWeight } from '@/lib/units';
import type { WeightUnit } from '@/lib/prisma-client';
import type { IntraSetRecommendation } from '@/lib/intra-set-autoregulation';

interface Props {
  endsAt: number;
  // Milliseconds left when the rest was paused; null (or omitted) while it runs.
  pausedRemainingMs?: number | null;
  totalSec: number;
  nextLabel: string | null | undefined;
  recommendation?: IntraSetRecommendation | null;
  unit: WeightUnit;
  onEnd: () => void;
  onSkip: () => void;
  onPause: () => void;
  onResume: () => void;
  // Signed change of the remaining time, in milliseconds (issue #393).
  onAdjust: (deltaMs: number) => void;
}

export function RestTimer({
  endsAt,
  pausedRemainingMs = null,
  totalSec,
  nextLabel,
  recommendation = null,
  unit,
  onEnd,
  onSkip,
  onPause,
  onResume,
  onAdjust,
}: Props) {
  const t = useTranslations('session.rest');
  const headings = useTranslations('headings');
  const advanced = useAdvanced();
  const locale = useLocale();
  const [now, setNow] = useState(() => Date.now());
  const endedRef = useRef(false);

  useEffect(() => {
    endedRef.current = false;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [endsAt]);

  const paused = pausedRemainingMs != null;

  // Detect reaching 0: trigger onEnd ONCE and play the beep if the preference
  // allows it. A paused rest never ends on its own, even at zero.
  useEffect(() => {
    if (!paused && !endedRef.current && now >= endsAt) {
      endedRef.current = true;
      playRestEndBeep();
      onEnd();
    }
  }, [now, endsAt, paused, onEnd]);

  const remainingMs = restRemainingMs({ endsAt, pausedRemainingMs }, now);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progress = Math.min(100, (remainingMs / (totalSec * 1000)) * 100);

  return (
    <section data-testid="rest-timer" className="flex flex-col items-center gap-8 py-4">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <Timer className="size-5 text-brand" aria-hidden />
        {paused ? t('pausedTitle') : t('title')}
      </h2>

      <div className="relative">
        <p className="text-8xl font-bold tabular-nums tracking-tight">
          <span data-testid="rest-remaining">{remainingSec}</span>
          <span className="ml-2 text-2xl text-muted-foreground">{t('seconds')}</span>
        </p>
      </div>

      <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full bg-primary transition-[width] duration-100 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>

      {(nextLabel || recommendation) && (
        <div className="flex flex-col gap-1 text-center">
          <p className="text-sm text-muted-foreground">{headings('next')}</p>
          {nextLabel && <p className="font-medium">{nextLabel}</p>}
          {recommendation && (
            <p className="text-2xl font-semibold tabular-nums">
              {formatWeight(recommendation.weight, unit, {
                decimals: 2,
                group: false,
                locale,
              })}{' '}
              × {recommendation.reps}
            </p>
          )}
        </div>
      )}

      {advanced && (
        <div className="grid w-full grid-cols-3 gap-3">
          <Button
            variant="secondary"
            onClick={() => onAdjust(-REST_ADJUST_STEP_MS)}
            disabled={remainingMs <= 0}
            aria-label={t('removeFifteenLabel')}
            className="h-14"
          >
            <Minus className="size-4" />
            <span className="ml-1">{t('fifteen')}</span>
          </Button>
          <Button variant="secondary" onClick={paused ? onResume : onPause} className="h-14">
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
            <span className="ml-1">{paused ? t('resume') : t('pause')}</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => onAdjust(REST_ADJUST_STEP_MS)}
            aria-label={t('addFifteenLabel')}
            className="h-14"
          >
            <Plus className="size-4" />
            <span className="ml-1">{t('fifteen')}</span>
          </Button>
        </div>
      )}
      <Button variant="default" onClick={onSkip} className="min-h-tap w-full text-lg font-semibold">
        <FastForward className="size-4" />
        <span className="ml-1">{t('skip')}</span>
      </Button>
    </section>
  );
}
