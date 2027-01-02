'use client';

import { AdvancedOnly } from '@/components/shared/advanced-provider';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Rows } from '@/components/shared/headings';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PlanTodayCard } from '@/components/session/plan-today-card';
import { ReadinessCheckin } from '@/components/session/readiness-checkin';
import { StartWorkoutButton } from '@/components/session/start-workout-button';

interface WorkoutOption {
  id: string;
  name: string;
  day: string | null;
  exerciseCount: number;
}

export function WorkoutStartList({
  workouts,
  gyms,
  activeGymId,
  nextWorkoutId,
}: {
  workouts: WorkoutOption[];
  gyms: Array<{ id: string; name: string }>;
  activeGymId: string | null;
  // The one to do now: its button is the yellow one.
  nextWorkoutId: string | null;
}) {
  const t = useTranslations('headings');
  const session = useTranslations('session');
  const common = useTranslations('common');
  const [gymId, setGymId] = useState(activeGymId ?? gyms[0]?.id ?? 'none');

  const gym = gymId === 'none' ? null : gymId;
  return (
    <section className="flex flex-col gap-6">
      {gyms.length > 1 && (
        <Select value={gymId} onValueChange={setGymId}>
          <SelectTrigger aria-label={session('trainingGym')} className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {gyms.map((g) => (
              <SelectItem key={g.id} value={g.id}>
                {g.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <ul className="panel flex flex-col divide-y divide-border">
        {workouts.map((workout) => (
          <li key={workout.id} className="flex items-center gap-4 py-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold">{workout.name}</h3>
              <p className="text-sm text-muted-foreground">
                {[workout.day, common('counts.exercises', { count: workout.exerciseCount })]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <StartWorkoutButton
              workoutId={workout.id}
              gymId={gym}
              disabled={workout.exerciseCount === 0}
              variant={workout.id === nextWorkoutId ? 'default' : 'secondary'}
              label={workout.name}
            />
          </li>
        ))}
        {/* Freestyle (issue #388): train off-plan without a throwaway program. */}
        <li className="flex items-center gap-4 py-3">
          <h3 className="min-w-0 flex-1 text-base font-semibold">{t('freeWorkout')}</h3>
          <StartWorkoutButton gymId={gym} variant="secondary" label={t('freeWorkout')} />
        </li>
      </ul>

      <AdvancedOnly>
        <Rows>
          {/* A generated session for the gym selected above (issue #539). */}
          <PlanTodayCard gymId={gym} />
          <ReadinessCheckin />
        </Rows>
      </AdvancedOnly>
    </section>
  );
}
