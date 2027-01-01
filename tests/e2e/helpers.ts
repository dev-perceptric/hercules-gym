import type { Locator, Page } from '@playwright/test';

// A section that is closed until its title is tapped. Returns the section, so
// the caller can look inside it. `index` picks one of several
// with the same title. An open one stays as it is.
export async function openFold(page: Page, title: string, index = -1): Promise<Locator> {
  const fold = page
    .locator('details')
    .filter({ has: page.locator('summary').getByText(title, { exact: true }) })
    .nth(index);
  await fold.waitFor();
  if (!(await fold.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await fold.locator('summary').first().click();
  }
  return fold;
}

// The full sets table of a live session sits behind the pencil.
export async function openSetsTable(page: Page) {
  await page.getByRole('button', { name: 'Edit sets' }).click();
}

// The exercise list of a live session is closed until its counter is tapped.
export async function openExerciseList(page: Page) {
  const toggle = page.getByRole('button', { name: 'Workout exercises' });
  await toggle.waitFor();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}
