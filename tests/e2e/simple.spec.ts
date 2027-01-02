import { test, expect } from '@playwright/test';
import { openFold } from './helpers';

// What a new user gets: no Advanced cookie, on a phone.
test.use({
  viewport: { width: 390, height: 844 },
  storageState: { cookies: [], origins: [] },
  extraHTTPHeaders: { 'x-forwarded-for': '10.77.0.1' },
});

test('logs a set with one tap and keeps the rest under Advanced', async ({ page }) => {
  const res = await page.request.post('/api/auth/register', {
    data: { email: `simple-${Date.now()}@example.com`, password: 'e2e-password-123' },
  });
  expect(res.ok()).toBeTruthy();

  const exercise = await (
    await page.request.post('/api/exercises', {
      data: {
        name: `Simple Press ${Date.now()}`,
        muscleGroup: 'CHEST',
        category: 'COMPOUND',
        defaultRestSec: 90,
      },
    })
  ).json();
  const program = await (
    await page.request.post('/api/programs', { data: { name: 'Simple', phase: 'HYPERTROPHY' } })
  ).json();
  const workout = await (
    await page.request.post(`/api/programs/${program.id}/workouts`, { data: { name: 'Push' } })
  ).json();
  const added = await page.request.post(`/api/workouts/${workout.id}/program-exercises`, {
    data: {
      exerciseId: exercise.id,
      targetSets: 3,
      targetRepsMin: 8,
      targetRepsMax: 8,
      targetRIR: 2,
      restSec: 90,
    },
  });
  expect(added.ok()).toBeTruthy();
  const session = await (
    await page.request.post('/api/sessions', { data: { workoutId: workout.id } })
  ).json();

  await page.goto(`/session/${session.id}`);
  // Nobody has lifted this yet, so the first load is asked for, once.
  await page.getByLabel(/^Load/).fill('50');
  await expect(page.getByText('More', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/RIR/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: /skip/i }).click();

  // From then on it is filled in: one tap.
  await expect(page.getByLabel(/^Load/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /50 kg/ })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await expect
    .poll(async () => {
      const saved = await (await page.request.get(`/api/sessions/${session.id}`)).json();
      return saved.sets?.map((set: { weight: number; reps: number }) => [set.weight, set.reps]);
    })
    .toEqual([
      [50, 8],
      [50, 8],
    ]);

  // A wrong number is fixed by tapping it.
  await page.getByRole('button', { name: /skip/i }).click();
  await page.getByRole('button', { name: /50 kg/ }).click();
  await expect(page.getByLabel(/^Load/)).toHaveValue('50');

  await page.goto('/settings');
  await expect(page.getByText('Gyms', { exact: true })).toHaveCount(0);
  await openFold(page, 'Account');
  await page.getByRole('switch', { name: 'Advanced' }).click();
  await expect(page.getByText('Gyms', { exact: true })).toBeVisible();
  await openFold(page, 'Profile');
  await page.goto(`/session/${session.id}`);
  await expect(page.getByRole('button', { name: 'Log the set' })).toBeVisible();
});
