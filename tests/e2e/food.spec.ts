import { expect, test } from '@playwright/test';

// The food camera on a phone, with the canned demo provider: snap, fix a
// number, save, see it count, edit it and delete it.

test.use({ viewport: { width: 390, height: 844 } });

test('a phone user snaps a meal, corrects it and sees it in the day', async ({ page }) => {
  const register = await page.request.post('/api/auth/register', {
    headers: { 'x-forwarded-for': '10.111.58.77' },
    data: {
      displayName: 'Food E2E',
      email: `e2e-food-${Date.now()}@test.dev`,
      password: 'supersecret',
    },
  });
  expect(register.ok()).toBeTruthy();

  await page.goto('/');
  const bar = page.getByRole('navigation');
  await bar.getByRole('link', { name: 'Food' }).click();
  await expect(page.getByTestId('food-weight')).toBeVisible();

  const weight = await page.request.post('/api/bodyweight', { data: { weightKg: 80 } });
  expect(weight.ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByTestId('food-target')).toContainText('2,420');

  // Protein always shows; the total opens the rest.
  await expect(page.getByText('Protein', { exact: true })).toBeVisible();
  await expect(page.getByText('Carbs', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: /2,420/ }).click();
  await expect(page.getByText('Carbs', { exact: true })).toBeVisible();
  await expect(page.getByText('Fat', { exact: true })).toBeVisible();

  const camera = page.locator('input[capture="environment"]');
  await camera.setInputFiles({
    name: 'note.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not a photo'),
  });
  await expect(page.getByText('Could not open that photo.')).toBeVisible();

  const photo = await page.screenshot();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Photo' }).click();
  await (await chooser).setFiles({ name: 'lunch.png', mimeType: 'image/png', buffer: photo });
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Total: 615 kcal')).toBeVisible();
  await dialog.getByLabel('kcal').first().fill('300');
  await dialog.getByRole('button', { name: 'Remove Avocado' }).click();
  await expect(dialog.getByText('Total: 505 kcal')).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('food-calories')).toHaveText('505');
  await expect(page.getByTestId('food-gap')).toContainText('95 g');

  await page.getByRole('button', { name: /^Edit Chicken/ }).click();
  await dialog.getByLabel('Name', { exact: true }).fill('Post-gym bowl');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Edit Post-gym bowl' })).toBeVisible();

  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page.getByTestId('food-calories')).toHaveText('0');
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(page.getByTestId('food-calories')).toHaveText('505');

  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Delete Post-gym bowl' }).click();
  await expect(page.getByTestId('food-calories')).toHaveText('0');

  // Nothing wider than the phone, and settings one tap away.
  for (const path of ['/food', '/programs', '/']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  }
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings/);
});
