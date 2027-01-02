import { expect, test } from '@playwright/test';

// A meal that is not loaded yet must never read as "0 kcal eaten". The service
// worker is off, or it would answer from its own copy of the last answer.
test.use({
  viewport: { width: 390, height: 844 },
  serviceWorkers: 'block',
  extraHTTPHeaders: { 'x-forwarded-for': '10.111.58.78' },
});

test('a slow or failed load shows no number, and retry brings the meals back', async ({ page }) => {
  const register = await page.request.post('/api/auth/register', {
    data: { email: `e2e-food-load-${Date.now()}@test.dev`, password: 'supersecret' },
  });
  expect(register.ok()).toBeTruthy();

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/meals?**', async (route) => {
    await held;
    await route.continue();
  });
  const calories = page.getByTestId('food-calories');
  const retry = page.getByRole('button', { name: 'Retry' });
  await page.goto('/food');
  await expect(page.getByTestId('food-day')).toHaveText('Today');
  await expect(calories).toHaveText('-');
  await expect(retry).toHaveCount(0);
  // A day known to be empty does show its zero.
  release();
  await expect(calories).toHaveText('0');

  await page.unroute('**/api/meals?**');
  await page.route('**/api/meals?**', (route) => route.fulfill({ status: 500, json: {} }));
  const refused = page.waitForResponse('**/api/meals?**');
  await page.goto('/');
  await refused;
  await expect(calories).toHaveText('-');

  await page.goto('/food');
  await expect(page.getByText('Could not load your meals.')).toBeVisible();
  await expect(calories).toHaveText('-');

  await page.unroute('**/api/meals?**');
  await retry.click();
  await expect(calories).toHaveText('0');
  await expect(retry).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Manual' })).toBeEnabled();
});
