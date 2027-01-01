export interface WorkoutChoice {
  id: string;
  dayOfWeek: number | null;
  exerciseCount: number;
}

// The workout Today offers: the one planned for this weekday, else the one
// that follows the last one done, else the first. A workout already finished
// today is not offered twice. `workouts` is in program order; an empty
// workout cannot be started, so it is never chosen.
export function pickNextWorkout<T extends WorkoutChoice>(
  workouts: readonly T[],
  weekday: number,
  last: { workoutId: string | null; today: boolean } | null,
): T | null {
  const ready = workouts.filter((w) => w.exerciseCount > 0);
  const planned = ready.find(
    (w) => w.dayOfWeek === weekday && !(last?.today && last.workoutId === w.id),
  );
  if (planned) return planned;
  const lastIndex = ready.findIndex((w) => w.id === last?.workoutId);
  return ready[(lastIndex + 1) % ready.length] ?? null;
}
