import { describe, expect, it } from 'vitest';
import { pickNextWorkout } from './next-workout';

const a = { id: 'a', dayOfWeek: 1, exerciseCount: 4 };
const b = { id: 'b', dayOfWeek: 3, exerciseCount: 4 };
const c = { id: 'c', dayOfWeek: null, exerciseCount: 4 };
const empty = { id: 'empty', dayOfWeek: 2, exerciseCount: 0 };
const all = [a, empty, b, c];

describe('pickNextWorkout', () => {
  it('offers the workout planned for the day', () => {
    expect(pickNextWorkout(all, 3, { workoutId: 'b', today: false })).toBe(b);
  });

  it('moves on once the planned workout is done that day', () => {
    expect(pickNextWorkout(all, 3, { workoutId: 'b', today: true })).toBe(c);
  });

  it('follows the last one done on an unplanned day, and wraps around', () => {
    expect(pickNextWorkout(all, 5, { workoutId: 'a', today: false })).toBe(b);
    expect(pickNextWorkout(all, 5, { workoutId: 'c', today: false })).toBe(a);
  });

  it('starts from the first when the last one is unknown', () => {
    expect(pickNextWorkout(all, 5, null)).toBe(a);
    expect(pickNextWorkout(all, 5, { workoutId: 'gone', today: false })).toBe(a);
  });

  it('never offers an empty workout', () => {
    expect(pickNextWorkout(all, 2, null)).toBe(a);
    expect(pickNextWorkout([empty], 2, null)).toBeNull();
    expect(pickNextWorkout([], 2, null)).toBeNull();
  });
});
