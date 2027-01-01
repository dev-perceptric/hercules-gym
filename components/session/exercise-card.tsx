'use client';

import { useAdvanced } from '@/components/shared/advanced-provider';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import {
  History as HistoryIcon,
  Info,
  Layers,
  MoreHorizontal,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { Exercise, ProgramExercise, WeightUnit } from '@/lib/prisma-client';
import { Fold } from '@/components/shared/headings';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { muscleGroupMessageKeys } from '@/i18n/enum-keys';
import {
  suggestNextWeight,
  SORENESS_HOLD_AT_OR_ABOVE,
  type ReadinessSignal,
} from '@/lib/progression';
import { formatWeight } from '@/lib/units';
import { formatCardioSet, type DistanceUnit } from '@/lib/cardio';
import { useDistanceUnit } from '@/components/shared/distance-unit-provider';
import { formatEffort } from '@/lib/effort';
import { useEffortScale } from '@/components/shared/effort-scale-provider';
import type { SerializedLastPerformance } from './session-runner';
import { useExerciseName } from '@/components/shared/use-exercise-name';
import type { GymLoadConstraints } from '@/lib/gym-loads';
import { ExerciseMediaDialog } from '@/components/exercises/exercise-media-dialog';
import { formatCardioTarget } from '@/lib/cardio-target';
import { useMachineSettingsFormat } from '@/components/shared/use-machine-settings-format';

// Last-session reference line for a cardio exercise (issue #176): duration and
// distance via the shared cardio formatter, with average heart rate appended
// when the previous session recorded one. Distance and bpm are simply omitted
// when absent, so a duration-only cardio set shows just the duration.
function cardioLastLine(
  cardio: NonNullable<SerializedLastPerformance['cardio']>,
  distanceUnit: DistanceUnit,
): string {
  const base = formatCardioSet(cardio.durationSec, cardio.distanceM, distanceUnit);
  return cardio.avgHr != null ? `${base} · ${cardio.avgHr} bpm` : base;
}

interface Props {
  programExercise: ProgramExercise & { exercise: Exercise };
  lastPerformance: SerializedLastPerformance | undefined;
  // The zone the "Last session" date is shown in: the browser's, once the
  // runner has mounted. Until then the request zone, so the first client
  // render matches the server's (issue #480).
  timeZone?: string | null;
  readiness: ReadinessSignal | null;
  // True while a planned deload week is active (issue #112).
  deloadActive: boolean;
  unit: WeightUnit;
  loadConstraints?: GymLoadConstraints | null;
  onOpenMenu?: () => void;
  // The button stays rendered while disabled (during a rest) so the header
  // keeps its height across the set/rest transition.
  menuDisabled?: boolean;
}

export function ExerciseCard({
  programExercise,
  lastPerformance,
  timeZone = null,
  readiness,
  deloadActive,
  unit,
  loadConstraints = null,
  onOpenMenu,
  menuDisabled = false,
}: Props) {
  const t = useTranslations('session.exerciseCard');
  const headings = useTranslations('headings');
  const advanced = useAdvanced();
  const locale = useLocale();
  const exerciseName = useExerciseName();
  const format = useFormatter();
  const exo = programExercise.exercise;
  // Cardio exercises (issue #133) are duration/distance based: the weight x
  // reps targets, load suggestion and last-performance load make no sense for
  // them, so those blocks are hidden.
  const isCardio = exo.category === 'CARDIO';
  // Cardio target of the workout row (issue #558): shown instead of the set
  // count when the program prescribes a duration (and distance). The RPE and
  // heart rate of the target (slice 2) are left to the set logger rendered
  // under this card, which shows them next to its inputs: one place, not two.
  // The machine settings (slice 3) stay in the line: they are the plan, and
  // the logger's fields only start from them.
  const distanceUnit = useDistanceUnit();
  const machineFormat = useMachineSettingsFormat();
  const cardioTarget = isCardio
    ? formatCardioTarget(programExercise, {
        ...machineFormat,
        locale,
        distanceUnit,
        intensity: false,
      })
    : null;

  const repsLabel =
    programExercise.targetRepsMin === programExercise.targetRepsMax
      ? `${programExercise.targetRepsMin}`
      : `${programExercise.targetRepsMin}-${programExercise.targetRepsMax}`;

  const suggestion = suggestNextWeight(
    programExercise,
    lastPerformance?.sets ?? [],
    readiness,
    deloadActive,
    loadConstraints,
  );
  const groupSoreness = readiness?.soreness?.[exo.muscleGroup];
  const sorenessHigh =
    typeof groupSoreness === 'number' && groupSoreness >= SORENESS_HOLD_AT_OR_ABOVE;
  const readinessNote =
    suggestion.reason === 'planned-deload'
      ? t('readiness.planned')
      : suggestion.reason === 'readiness-deload'
        ? t(sorenessHigh ? 'readiness.sorenessLighter' : 'readiness.readinessLighter')
        : suggestion.reason === 'readiness-hold'
          ? t(sorenessHigh ? 'readiness.sorenessHeld' : 'readiness.readinessHeld')
          : null;
  const weightLabel = (kg: number) => formatWeight(kg, unit, { decimals: 2, group: false, locale });
  const lastDate = lastPerformance
    ? format.dateTime(new Date(lastPerformance.sessionStartedAt), {
        day: '2-digit',
        month: '2-digit',
        ...(timeZone ? { timeZone } : {}),
      })
    : null;

  const last =
    lastPerformance && (!isCardio || lastPerformance.cardio)
      ? isCardio && lastPerformance.cardio
        ? cardioLastLine(lastPerformance.cardio, distanceUnit)
        : lastPerformance.maxWeight === 0
          ? t('bodyweightReps', { reps: lastPerformance.repsAtMaxWeight })
          : `${weightLabel(lastPerformance.maxWeight)} × ${lastPerformance.repsAtMaxWeight}`
      : null;

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <div className={cn('flex min-w-0 gap-2', advanced ? 'items-start' : 'items-center gap-4')}>
        {!advanced && (
          <ExerciseMediaDialog
            compact
            exerciseName={exo.name}
            displayName={exerciseName(exo.name)}
            equipmentType={exo.equipmentType}
          />
        )}
        <h2
          className={cn(
            'min-w-0 flex-1 break-words font-bold tracking-tight',
            advanced ? 'text-3xl' : 'text-2xl',
          )}
        >
          {exerciseName(exo.name)}
        </h2>
        {onOpenMenu && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onOpenMenu}
            disabled={menuDisabled}
            aria-label={t('actions')}
            className="-mr-3 shrink-0 rounded-full"
          >
            <MoreHorizontal aria-hidden />
          </Button>
        )}
      </div>

      {(loadConstraints?.isAvailable === false || readinessNote) && (
        <div className="flex flex-wrap gap-2">
          {loadConstraints?.isAvailable === false && (
            <Badge variant="destructive">{t('notAvailable')}</Badge>
          )}
          {readinessNote && <Badge variant="secondary">{readinessNote}</Badge>}
        </div>
      )}

      {(advanced || isCardio) && (
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {isCardio ? (
            cardioTarget && <Fact icon={Target} label={headings('target')} value={cardioTarget} />
          ) : (
            <Fact
              icon={Layers}
              label={headings('sets')}
              value={`${programExercise.targetSets} × ${repsLabel}`}
            />
          )}
          {!isCardio && suggestion.weight != null && (
            <Fact
              icon={suggestion.reason === 'progression' ? TrendingUp : Target}
              label={headings('target')}
              value={suggestion.weight === 0 ? t('bodyweight') : weightLabel(suggestion.weight)}
            />
          )}
          {last && (
            <Fact icon={HistoryIcon} label={headings('last')} value={last} title={lastDate ?? ''} />
          )}
        </dl>
      )}
    </section>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  title,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  title?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1" title={title || undefined}>
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
      </dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

// What a lifter looks up now and then rather than on every set: effort, rest,
// technique and notes. Shown under the logger, closed.
export function ExerciseDetails({
  programExercise,
  lastDoneDaysAgo,
  gymName,
}: {
  programExercise: Props['programExercise'];
  // Calendar days since this exercise's last working set (issue #459): null
  // when it was never done, undefined while they are not known.
  lastDoneDaysAgo?: number | null;
  gymName?: string | null;
}) {
  const t = useTranslations('session.exerciseCard');
  const headings = useTranslations('headings');
  const exerciseT = useTranslations('exercises');
  const exerciseName = useExerciseName();
  const effortScale = useEffortScale();
  const exo = programExercise.exercise;
  const isCardio = exo.category === 'CARDIO';
  const { targetRepsMin: min, targetRepsMax: max } = programExercise;
  return (
    <Fold icon={Info} title={headings('details')}>
      <p>
        {isCardio
          ? t('cardioPrescription', {
              sets: programExercise.targetSets,
              seconds: programExercise.restSec,
            })
          : t('strengthPrescription', {
              sets: programExercise.targetSets,
              reps: min === max ? `${min}` : `${min}-${max}`,
              effort: formatEffort(effortScale, programExercise.targetRIR),
              seconds: programExercise.restSec,
              tempo: programExercise.tempo ?? 'none',
            })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">
          {exerciseT(`muscleGroups.${muscleGroupMessageKeys[exo.muscleGroup]}`)}
        </Badge>
        {gymName && <Badge variant="outline">{gymName}</Badge>}
      </div>
      {lastDoneDaysAgo !== undefined && (
        <p data-testid="exercise-last-done">
          {lastDoneDaysAgo === null ? t('lastDoneNever') : t('lastDone', { days: lastDoneDaysAgo })}
        </p>
      )}
      {exo.notes && <p className="whitespace-pre-line">{exo.notes}</p>}
      {programExercise.notes && <p className="whitespace-pre-line">{programExercise.notes}</p>}
      <ExerciseMediaDialog
        exerciseName={exo.name}
        displayName={exerciseName(exo.name)}
        equipmentType={exo.equipmentType}
      />
    </Fold>
  );
}
