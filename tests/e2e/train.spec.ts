import { expect, test } from '@playwright/test';

// Three tabs, and Train first: what to do today, resumed when it was left
// unfinished, with the rest one tap deeper.
test.use({
  viewport: { width: 390, height: 844 },
  storageState: { cookies: [], origins: [] },
  extraHTTPHeaders: { 'x-forwarded-for': '10.77.0.2' },
});

test('Train starts, resumes and leads to everything else', async ({ page }) => {
  const register = await page.request.post('/api/auth/register', {
    data: { email: `train-${Date.now()}@example.com`, password: 'e2e-password-123' },
  });
  expect(register.ok()).toBeTruthy();

  await page.goto('/');
  const bar = page.getByRole('navigation');
  await expect(bar.getByRole('link')).toHaveText(['Train', 'Food', 'Progress']);
  await expect(bar.getByRole('link', { name: 'Train' })).toHaveAttribute('aria-current', 'page');

  for (const name of ['Workouts', 'Exercises', 'History', 'Coach', 'Plans']) {
    await page.getByRole('main').getByRole('link', { name }).last().click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await page.getByRole('link', { name: 'Back' }).click();
    await expect(page).toHaveURL('/');
  }

  await page.getByRole('main').getByRole('link', { name: 'Workouts' }).click();
  await page.getByRole('button', { name: 'Start: Free workout' }).click();
  await expect(page).toHaveURL(/\/session\/(?!new)/);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Free workout' })).toBeVisible();
  await page.getByRole('link', { name: 'Resume' }).click();
  await expect(page).toHaveURL(/\/session\/(?!new)/);

  // Weight: in reach while the food needs it, then tucked away.
  await page.goto('/food');
  await page.getByTestId('food-weight').click();
  await page.getByLabel(/^Bodyweight/).fill('80');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByLabel(/^Bodyweight/)).toBeHidden();
  await page.goto('/food');
  await expect(page.getByTestId('food-target')).toContainText('2,420');
  await expect(page.getByTestId('food-weight')).toHaveCount(0);

  await page.goto('/settings');
  await expect(page.locator('summary')).toHaveText(['Profile', 'Language', 'Backup', 'Account']);
});
