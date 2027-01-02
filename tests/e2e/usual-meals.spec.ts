import { expect, test } from '@playwright/test';

// Yesterday's breakfast, logged again with one tap and taken back with another.

test.use({ viewport: { width: 390, height: 844 } });

test('a usual meal is added with one tap and can be undone', async ({ page }) => {
  const register = await page.request.post('/api/auth/register', {
    headers: { 'x-forwarded-for': '10.111.58.80' },
    data: {
      displayName: 'Usual E2E',
      email: `e2e-usual-${Date.now()}@test.dev`,
      password: 'supersecret',
    },
  });
  expect(register.ok()).toBeTruthy();
  const meal = await page.request.post('/api/meals', {
    data: {
      day: new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10),
      name: 'Oats',
      items: [{ name: 'Oats', calories: 320, proteinG: 12, carbsG: 54, fatG: 6 }],
    },
  });
  expect(meal.ok()).toBeTruthy();

  await page.goto('/food');
  const open = page.getByRole('button', { name: 'Add', exact: true });
  const add = page.getByRole('button', { name: 'Add Oats' });
  await open.click();
  await add.click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByTestId('food-calories')).toHaveText('320');
  await expect(page.getByRole('button', { name: 'Edit Oats' })).toBeVisible();
  // Already eaten today, so it is not offered again.
  await open.click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Photo' })).toBeVisible();
  await expect(add).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('food-calories')).toHaveText('0');
  await open.click();
  await expect(add).toBeVisible();
});
