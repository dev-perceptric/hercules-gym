import { expect, test } from '@playwright/test';
import { openFold } from './helpers';

// Colour themes: gold on white first, and a choice that survives a reload.
test('a user picks a colour theme and it sticks, in light and dark', async ({ page }) => {
  const register = await page.request.post('/api/auth/register', {
    headers: { 'x-forwarded-for': '10.111.59.78' },
    data: {
      displayName: 'Theme E2E',
      email: `e2e-theme-${Date.now()}@test.dev`,
      password: 'supersecret',
    },
  });
  expect(register.ok()).toBeTruthy();

  const html = page.locator('html');
  await page.goto('/settings');
  await expect(html).toHaveAttribute('data-palette', 'gold');
  await expect(html).toHaveClass(/light/);
  await openFold(page, 'Theme');
  await expect(page.getByRole('button', { name: 'Gold' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Blue' }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(html).toHaveAttribute('data-palette', 'blue');

  await page.reload();
  await expect(html).toHaveAttribute('data-palette', 'blue');
  await expect(html).toHaveClass(/dark/);
  await openFold(page, 'Theme');
  await expect(page.getByRole('button', { name: 'Blue' })).toHaveAttribute('aria-pressed', 'true');
  const dark = page.getByRole('button', { name: 'Dark', exact: true });
  await expect(dark).toHaveAttribute('aria-pressed', 'true');
  await expect(dark).toHaveClass(/bg-primary/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#09090b');
});
