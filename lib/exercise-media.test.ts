import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import catalog from '@/data/exercise-media.json';
import { exerciseMediaCoverage, getExerciseMedia, normalizeExerciseName } from './exercise-media';
import { EXERCISE_CATALOG } from './exercise-catalog';
import { exerciseNameDictionaries } from '@/i18n/exercise-names';
import { programTemplates } from './programs/templates';

describe('exercise media catalog', () => {
  it('covers the default catalog and imported Alpha Progression names', () => {
    const imported = Object.keys(exerciseNameDictionaries.ru ?? {}).filter((name) =>
      name.includes('·'),
    );
    const names = [
      ...EXERCISE_CATALOG.map((exercise) => exercise.name),
      ...imported,
      'Шея зад · Misc',
    ];
    const { missing } = exerciseMediaCoverage(names);
    expect(missing).toEqual([]);
  });

  it('covers every exercise of the ready-made plans and every translated name', () => {
    const planned = programTemplates.flatMap((template) =>
      template.program.workouts.flatMap((workout) => workout.exercises.map((e) => e.name)),
    );
    const translated = Object.values(exerciseNameDictionaries).flatMap((names) =>
      Object.keys(names ?? {}),
    );
    expect(planned.length).toBeGreaterThan(0);
    expect(exerciseMediaCoverage([...planned, ...translated]).missing).toEqual([]);
  });

  it('finds a movement however it is written, without mixing two up', () => {
    const id = (name: string) => getExerciseMedia(name)?.datasetId;
    expect(id('pull ups')).toBe(id('Pull-up'));
    expect(id('  PUSH-UPS ')).toBe(id('Push-up'));
    expect(id('Crunches')).toBe(id('Crunch'));
    expect(id('Overhead  press')).toBe('Standing_Military_Press');
    expect(id('Front Squat')).not.toBe(id('Back Squat'));
    expect(id('Box squat')).toBeUndefined();
  });

  it('maps each name to one picture', () => {
    const owners = new Map<string, string>();
    for (const group of catalog.groups) {
      for (const name of group.names) {
        const key = normalizeExerciseName(name);
        expect(owners.get(key) ?? group.datasetId, name).toBe(group.datasetId);
        owners.set(key, group.datasetId);
      }
    }
  });

  it('keeps both local frames for every mapped dataset exercise', () => {
    for (const group of catalog.groups) {
      for (const frame of ['0.jpg', '1.jpg']) {
        expect(
          fs.existsSync(
            path.join(
              process.cwd(),
              'public',
              'exercise-media',
              'free-exercise-db',
              group.datasetId,
              frame,
            ),
          ),
        ).toBe(true);
      }
    }
  });

  it('returns null for an unknown custom exercise', () => {
    expect(getExerciseMedia('A future custom movement')).toBeNull();
  });
});
