'use client';

import { useAdvanced } from '@/components/shared/advanced-provider';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTransition, useMemo, useState, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpDown,
  ChartColumn,
  Layers,
  Minus,
  Percent,
  PersonStanding,
  TrendingUp,
} from 'lucide-react';
import { Fold, Rows, SectionTitle } from '@/components/shared/headings';
import { Badge } from '@/components/ui/badge';
import { muscleGroupMessageKeys } from '@/i18n/enum-keys';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { MuscleGroup, WeightUnit } from '@/lib/prisma-client';
import {
  STALL_LOOKBACK_SESSIONS,
  type ExerciseChartPoint,
  type VolumeLandmarkZone,
} from '@/lib/stats';
import { cn } from '@/lib/utils';
import { roundWeight, toDisplayWeight, unitLabel } from '@/lib/units';
import { computeLoadingTable } from '@/lib/loading-table';
import { ExerciseGoalCard, type GoalView } from '@/components/progress/exercise-goal-card';
import { MuscleMapCard } from '@/components/progress/muscle-map-card';
import type { MuscleMapRegion } from '@/lib/muscle-map';
import { VolumeTargetEditor } from '@/components/progress/volume-target-editor';
import { useExerciseName } from '@/components/shared/use-exercise-name';

const TABS = [
  { key: 'strength', icon: TrendingUp },
  { key: 'body', icon: PersonStanding },
  { key: 'activity', icon: Activity },
] as const;

interface RecapRow {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  sessions: number;
  firstWeight: number;
  firstDate: string;
  lastWeight: number;
  lastDate: string;
  weightDelta: number;
  firstE1RM: number;
  lastE1RM: number;
  e1rmDelta: number;
  stalled: boolean;
}

interface SerializedWeeklyPoint {
  weekKey: string;
  weekStartIso: string;
  byMuscleGroup: Record<string, number>;
  total: number;
}

// Per-muscle-group classification of the latest completed week against the
// MEV/MRV band. Display-only; computed server-side in lib/stats.
interface VolumeLandmarks {
  weekKey: string;
  mev: number;
  mrv: number;
  byMuscleGroup: Record<
    string,
    {
      sets: number;
      // Issue #225: distinct training days for this muscle in the same week
      // (the weekly training frequency, shown as "Nx/week").
      frequency: number;
      zone: VolumeLandmarkZone;
      // Issue #211: the band actually applied to this group (the user's custom
      // target when set, else the defaults).
      mev: number;
      mrv: number;
      custom: boolean;
    }
  >;
}

interface Props {
  // Server-rendered parts, each on the tab it belongs to.
  body: ReactNode;
  activity: ReactNode;
  activityRows?: ReactNode;
  records?: ReactNode;
  exercises: { id: string; name: string; muscleGroup: string }[];
  selectedExerciseId: string | undefined;
  exercisePoints: ExerciseChartPoint[];
  weeklyPoints: SerializedWeeklyPoint[];
  volumeLandmarks: VolumeLandmarks | null;
  // Issue #299: silhouette regions for the same week as volumeLandmarks.
  muscleMap: MuscleMapRegion[];
  // Issue #211: the user's saved per-muscle targets (muscleGroup -> band) and
  // the global defaults, for the inline editor.
  defaultBand: { mev: number; mrv: number };
  recap: RecapRow[];
  unit: WeightUnit;
  // Target goal for the selected exercise (issue #90), with the
  // bodyweight-adjusted best e1RM it is measured against.
  selectedGoal: GoalView | null;
  selectedBestE1RM: number;
  selectedUsesBodyweight: boolean;
}

// Badge variant + short label per zone. Below MEV and above MRV are both
// "off-target" (secondary/destructive); within the band reads as on-target.
const ZONE_META: Record<
  VolumeLandmarkZone,
  { key: 'belowMev' | 'inRange' | 'aboveMrv'; variant: 'default' | 'secondary' | 'destructive' }
> = {
  BELOW_MEV: { key: 'belowMev', variant: 'secondary' },
  WITHIN: { key: 'inRange', variant: 'default' },
  ABOVE_MRV: { key: 'aboveMrv', variant: 'destructive' },
};

// Stable palette for muscle groups (distinct HSL, accessible LCH).
const MUSCLE_COLORS: Record<string, string> = {
  CHEST: '#ef4444',
  BACK_WIDTH: '#3b82f6',
  BACK_THICKNESS: '#1d4ed8',
  SHOULDERS_FRONT: '#f59e0b',
  SHOULDERS_LATERAL: '#fbbf24',
  SHOULDERS_REAR: '#d97706',
  BICEPS: '#a855f7',
  TRICEPS: '#9333ea',
  FOREARMS: '#7c3aed',
  QUADS: '#10b981',
  HAMSTRINGS: '#059669',
  GLUTES: '#34d399',
  CALVES: '#14b8a6',
  ABS: '#64748b',
  LOWER_BACK: '#475569',
};

export function ProgressDashboard({
  exercises,
  selectedExerciseId,
  exercisePoints,
  weeklyPoints,
  volumeLandmarks,
  muscleMap,
  defaultBand,
  recap,
  unit,
  selectedGoal,
  selectedBestE1RM,
  selectedUsesBodyweight,
  body,
  activity,
  activityRows,
  records,
}: Props) {
  const t = useTranslations('progress.dashboard');
  const headings = useTranslations('headings');
  const advanced = useAdvanced();
  const common = useTranslations('common');
  const exerciseT = useTranslations('exercises');
  const format = useFormatter();
  const exerciseName = useExerciseName();
  const router = useRouter();
  const search = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const shortDate = (iso: string) =>
    format.dateTime(new Date(iso), { day: '2-digit', month: '2-digit' });
  const muscleGroupLabel = (group: string) => {
    const key = muscleGroupMessageKeys[group as MuscleGroup];
    return key ? exerciseT(`muscleGroups.${key}`) : group;
  };
  const weekLabel = (weekKey: string) => {
    const week = weekNumberFromKey(weekKey);
    return week ? t('weekLabel', { week }) : weekKey;
  };

  // Convert a kg value to the display unit. KG returns the raw value unchanged
  // (so kg output stays byte-identical); LB rounds the conversion for clean
  // axes, tooltips, and table cells.
  const unitSuffix = unitLabel(unit);
  const toDisplay = (kg: number) =>
    unit === 'KG' ? kg : roundWeight(toDisplayWeight(kg, unit), 1);

  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('strength');

  function selectExercise(id: string) {
    const params = new URLSearchParams(search.toString());
    params.set('exerciseId', id);
    startTransition(() => {
      router.push(`/progress?${params.toString()}`);
    });
  }

  const selectedExo = exercises.find((e) => e.id === selectedExerciseId);

  // Percentage-of-e1RM loading table (issue #226): rows of default percentages
  // of the selected exercise's best e1RM, rounded to a loadable increment in
  // the display unit. The best e1RM is stored in kg, so convert before deriving
  // so the rounding lands on plate jumps in the user's unit. Empty (table
  // hidden) when the exercise has no e1RM yet.
  const loadingRows = useMemo(
    () => computeLoadingTable(toDisplay(selectedBestE1RM), unit),
    // toDisplay is a pure function of `unit`; depend on its inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedBestE1RM, unit],
  );

  // Read-only summary: exercises whose e1RM has plateaued recently.
  const stalledLifts = recap.filter((r) => r.stalled);

  // For the stacked bar chart: collect the groups present.
  const presentMuscleGroups = useMemo(() => {
    const groups = new Set<string>();
    for (const p of weeklyPoints) {
      for (const k of Object.keys(p.byMuscleGroup)) groups.add(k);
    }
    return [...groups];
  }, [weeklyPoints]);

  // Flatten the weekly points for Recharts (key = weekKey, value per group),
  // converting each group volume to the display unit.
  const weeklyChartData = useMemo(() => {
    return weeklyPoints.map((p) => {
      const converted: Record<string, number> = {};
      for (const [group, value] of Object.entries(p.byMuscleGroup)) {
        converted[group] = toDisplay(value);
      }
      return {
        weekKey: p.weekKey,
        label: weekLabel(p.weekKey),
        ...converted,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeklyPoints, unit, t]);

  // Sort the landmark rows by descending set count for a readable list.
  const landmarkRows = useMemo(() => {
    if (!volumeLandmarks) return [];
    return Object.entries(volumeLandmarks.byMuscleGroup)
      .map(([group, info]) => ({ group, ...info }))
      .sort((a, b) => b.sets - a.sets);
  }, [volumeLandmarks]);

  const exerciseChartData = exercisePoints.map((p) => ({
    ...p,
    label: shortDate(p.sessionStartedAt.toString()),
    maxWeight: toDisplay(p.maxWeight),
    estimated1RM: toDisplay(p.estimated1RM),
  }));

  const strength = (
    <>
      <section className="flex flex-col gap-6">
        <Select
          value={selectedExerciseId ?? ''}
          onValueChange={selectExercise}
          disabled={isPending}
        >
          <SelectTrigger aria-label={t('chooseExercise')}>
            <SelectValue placeholder={t('chooseExercise')} />
          </SelectTrigger>
          <SelectContent>
            {exercises.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {exerciseName(e.name)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {exerciseChartData.length > 0 && (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={exerciseChartData}
                margin={{ top: 5, right: 10, bottom: 0, left: -10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: 'hsl(var(--popover))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="maxWeight"
                  name={t('maxLoadSeries', { unit: unitSuffix })}
                  stroke="hsl(var(--brand))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                {advanced && (
                  <Line
                    type="monotone"
                    dataKey="estimated1RM"
                    name={t('oneRmSeries', { unit: unitSuffix })}
                    stroke="#a855f7"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {advanced && (
          <Rows>
            {selectedExerciseId && selectedExo && (
              <ExerciseGoalCard
                exerciseId={selectedExerciseId}
                exerciseName={exerciseName(selectedExo.name)}
                usesBodyweight={selectedUsesBodyweight}
                goal={selectedGoal}
                bestE1RM={selectedBestE1RM}
                unit={unit}
              />
            )}

            {/* Percentages of the exercise's best estimated 1RM (issue #226). */}
            {selectedExerciseId && loadingRows.length > 0 && (
              <Fold icon={Percent} title={headings('loads')}>
                <table className="w-full">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 font-medium">{t('oneRmPercent')}</th>
                      <th className="py-2 text-right font-medium">{t('load')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingRows.map((row) => (
                      <tr key={row.percent} className="border-b last:border-0">
                        <td className="py-1.5">{row.percent}%</td>
                        <td className="py-1.5 text-right tabular-nums">
                          {row.weight} {unitSuffix}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Fold>
            )}
            {recap.length > 0 && (
              <Fold icon={ArrowUpDown} title={headings('trends')}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 font-medium">{t('exercise')}</th>
                        <th className="hidden py-2 font-medium sm:table-cell">{t('sessions')}</th>
                        <th className="hidden py-2 font-medium sm:table-cell">{t('loadRange')}</th>
                        <th className="py-2 font-medium">{t('deltaLoad')}</th>
                        <th className="py-2 font-medium">Δ 1RM</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recap.map((r) => (
                        <tr key={r.exerciseId} className="border-b border-border/40">
                          <td className="py-2">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{exerciseName(r.exerciseName)}</span>
                              {r.stalled && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400"
                                  title={t('noProgress', { count: STALL_LOOKBACK_SESSIONS })}
                                >
                                  {t('stalledBadge')}
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {muscleGroupLabel(r.muscleGroup)}
                            </div>
                          </td>
                          <td className="hidden py-2 sm:table-cell">{r.sessions}</td>
                          <td className="hidden py-2 sm:table-cell">
                            {toDisplay(r.firstWeight)} → {toDisplay(r.lastWeight)} {unitSuffix}
                          </td>
                          <td className={`py-2 font-medium ${deltaClass(r.weightDelta)}`}>
                            {formatDelta(toDisplay(r.weightDelta))} {unitSuffix}
                          </td>
                          <td className={`py-2 ${deltaClass(r.e1rmDelta)}`}>
                            {formatDelta(toDisplay(r.e1rmDelta))} {unitSuffix}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Fold>
            )}
            {stalledLifts.length > 0 && (
              <Fold icon={Minus} title={headings('plateaus')} value={stalledLifts.length}>
                <ul className="flex flex-wrap gap-2">
                  {stalledLifts.map((r) => (
                    <li key={r.exerciseId}>
                      <Badge variant="secondary" className="text-amber-700 dark:text-amber-400">
                        {exerciseName(r.exerciseName)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </Fold>
            )}
            {records}
          </Rows>
        )}
      </section>
    </>
  );

  const activityPanel = (
    <>
      {activity}

      <Rows>
        {activityRows}
        {weeklyChartData.length > 0 && (
          <Fold icon={ChartColumn} title={headings('volume')}>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={weeklyChartData}
                  margin={{ top: 5, right: 10, bottom: 0, left: -10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {presentMuscleGroups.map((group) => (
                    <Bar
                      key={group}
                      dataKey={group}
                      stackId="vol"
                      fill={MUSCLE_COLORS[group] ?? '#94a3b8'}
                      name={muscleGroupLabel(group)}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Fold>
        )}
        {volumeLandmarks && muscleMap.length > 0 && <MuscleMapCard regions={muscleMap} />}

        {volumeLandmarks && landmarkRows.length > 0 && (
          <Fold icon={Layers} title={headings('sets')}>
            <ul className="panel flex flex-col divide-y divide-border">
              {landmarkRows.map((row) => {
                const meta = ZONE_META[row.zone];
                return (
                  <li
                    key={row.group}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{muscleGroupLabel(row.group)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {row.mev}-{row.mrv}
                      </span>
                    </span>
                    <span className="flex max-w-[11rem] flex-wrap items-center justify-end gap-2 sm:max-w-none">
                      <span className="text-muted-foreground">
                        {common('counts.sets', { count: row.sets })}
                      </span>
                      <Badge variant={meta.variant}>{t(meta.key)}</Badge>
                      <VolumeTargetEditor
                        muscleGroup={row.group}
                        label={muscleGroupLabel(row.group)}
                        mev={row.mev}
                        mrv={row.mrv}
                        custom={row.custom}
                        defaultMev={defaultBand.mev}
                        defaultMrv={defaultBand.mrv}
                      />
                    </span>
                  </li>
                );
              })}
            </ul>
          </Fold>
        )}
      </Rows>
    </>
  );

  // Three charts and nothing to fill in but the weight.
  if (!advanced) {
    return (
      <>
        {activity}
        <div className="panel flex flex-col gap-4 p-5">
          <SectionTitle icon={TrendingUp}>{headings('strength')}</SectionTitle>
          {strength}
        </div>
        {body}
      </>
    );
  }

  return (
    <>
      <div role="tablist" className="-mt-4 grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
        {TABS.map(({ key, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              'flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-medium',
              tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{headings(key)}</span>
          </button>
        ))}
      </div>
      {tab === 'strength' ? strength : tab === 'body' ? body : activityPanel}
    </>
  );
}

function weekNumberFromKey(weekKey: string) {
  // "2026-W18" -> "18"
  const parts = weekKey.split('-W');
  return parts[1] ?? null;
}

function formatDelta(n: number) {
  if (n > 0) return `+${n}`;
  return String(n);
}

function deltaClass(n: number) {
  if (n > 0) return 'text-emerald-600';
  if (n < 0) return 'text-rose-600';
  return 'text-muted-foreground';
}
