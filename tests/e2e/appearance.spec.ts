import { expect, test } from '@playwright/test';

// Light or dark follows the phone. A theme picked in an older version of the
// app must not stick: nothing could change it any more.
test('light and dark follow the phone, whatever was picked before', async ({ page }) => {
  await page
    .context()
    .addCookies([{ name: 'palette', value: 'blue', url: 'http://localhost:3031' }]);
  await page.addInitScript(() => window.localStorage.setItem('theme', 'dark'));
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/login');
  const html = page.locator('html');
  await expect(html).toHaveClass(/light/);
  expect(await background()).toBe('rgb(242, 242, 247)');
  await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCSS(
    'background-color',
    'rgb(251, 195, 24)',
  );

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveClass(/dark/);
  expect(await background()).toBe('rgb(0, 0, 0)');
});
