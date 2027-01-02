import { Trophy } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { WeightUnit } from '@/lib/prisma-client';
import { formatWeight } from '@/lib/units';
import { Fold } from '@/components/shared/headings';
import { getExerciseDisplayName } from '@/i18n/exercise-names';

// One exercise's all-time bests, serialized at the Server Component boundary.
// Weights are stored in kg (bodyweight-effective load already applied upstream)
// and formatted into the user's unit here. Dates are ISO day strings.
export interface ExerciseRecordView {
  exerciseName: string;
  maxWeight: number;
  maxWeightReps: number;
  maxWeightDate: string;
  bestE1RM: number;
  bestE1RMDate: string;
}

interface Props {
  records: ExerciseRecordView[];
  unit: WeightUnit;
}

// Records board (issue #190, display-only): per strength exercise, the heaviest
// working set ever and the best estimated 1RM ever, each with the date it was
// reached. Pure derivation from existing set history (lib/records
// exerciseRecords) - no schema, API, or prompt change. Cardio and warm-ups are
// excluded upstream. Hidden by the parent until there is at least one record.
export function RecordsCard({ records, unit }: Props) {
  const headings = useTranslations('headings');
  const locale = useLocale();
  const format = useFormatter();
  const formatDay = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00.000Z`), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });

  return (
    <Fold icon={Trophy} title={headings('records')} value={records.length}>
      <ul className="panel flex flex-col divide-y divide-border" role="list">
        {records.map((r) => (
          <li key={r.exerciseName} className="flex items-baseline justify-between gap-4 py-4">
            <span className="min-w-0">
              <span className="block font-medium">
                {getExerciseDisplayName(r.exerciseName, locale)}
              </span>
              <span className="text-sm text-muted-foreground">{formatDay(r.maxWeightDate)}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {formatWeight(r.maxWeight, unit, { locale })} × {r.maxWeightReps}
            </span>
          </li>
        ))}
      </ul>
    </Fold>
  );
}
