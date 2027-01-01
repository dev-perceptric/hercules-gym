'use client';

import { RotateCcw } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { WeightUnit } from '@/lib/prisma-client';
import type { ReturnRecommendation } from '@/lib/return-to-training';
import { formatWeight } from '@/lib/units';
import { effortValue } from '@/lib/effort';
import { useEffortScale } from '@/components/shared/effort-scale-provider';

interface Props {
  recommendation: ReturnRecommendation | null | undefined;
  unit: WeightUnit;
  usesBodyweight: boolean;
}

export function ReturnToTrainingNotice({ recommendation, unit, usesBodyweight }: Props) {
  const t = useTranslations('session.returnToTraining');
  const locale = useLocale();
  const effortScale = useEffortScale();
  if (!recommendation || recommendation.mode === 'normal') return null;

  return (
    <section data-testid="return-to-training-notice" className="text-amber-800 dark:text-amber-300">
      <div className="flex items-start gap-2.5">
        <RotateCcw className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">{t('title')}</p>
          <p className="font-medium">
            {t('targets', {
              sets: recommendation.targetSets,
              scale: effortScale,
              value: effortValue(effortScale, recommendation.targetRIR),
            })}
          </p>
          {recommendation.suggestedWeight != null ? (
            <p>
              {usesBodyweight && recommendation.suggestedWeight === 0
                ? t('bodyweightStart')
                : t('startWeight', {
                    weight: formatWeight(recommendation.suggestedWeight, unit, {
                      decimals: 2,
                      locale,
                    }),
                  })}
            </p>
          ) : (
            <p>{t('chooseLoad')}</p>
          )}
          {recommendation.weightCeiling != null && recommendation.weightCeiling > 0 && (
            <p>
              {t('ceiling', {
                weight: formatWeight(recommendation.weightCeiling, unit, {
                  decimals: 2,
                  locale,
                }),
              })}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
