import { expect, test, type Page } from '@playwright/test';

// The barcode scanner on a phone: a drawn barcode stands in for the camera,
// and the food database is answered here, so no test depends on the internet.

test.use({ viewport: { width: 390, height: 844 } });

const CODE = '3017620422003';
const product = {
  barcode: CODE,
  name: 'Nutella',
  brand: 'Ferrero',
  calories: 539,
  proteinG: 6.3,
  carbsG: 57.5,
  fatG: 30.9,
  servingG: 15,
  liquid: false,
};

// The bars of an EAN-13: 1 is a dark module.
function bars(code: string): string {
  const L = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(
    ' ',
  );
  const PARITY = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' ');
  const flip = (s: string) => [...s].map((b) => (b === '1' ? '0' : '1')).join('');
  const digits = [...code].map(Number);
  const left = digits.slice(1, 7).map((d, i) => {
    const l = L[d]!;
    return PARITY[digits[0]!]![i] === 'L' ? l : [...flip(l)].reverse().join('');
  });
  const right = digits.slice(7).map((d) => flip(L[d]!));
  return `101${left.join('')}01010${right.join('')}101`;
}

async function openFood(page: Page, name: string, ip: string) {
  const register = await page.request.post('/api/auth/register', {
    headers: { 'x-forwarded-for': ip },
    data: {
      displayName: 'Barcode E2E',
      email: `e2e-${name}-${Date.now()}@test.dev`,
      password: 'supersecret',
    },
  });
  expect(register.ok()).toBeTruthy();
}

test('a phone user scans a product, picks an amount and sees it in the day', async ({ page }) => {
  await openFood(page, 'barcode', '10.111.58.78');
  await page.addInitScript((pattern) => {
    const camera = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const c = canvas.getContext('2d')!;
      const draw = () => {
        c.fillStyle = '#ddd';
        c.fillRect(0, 0, 1280, 720);
        c.fillStyle = '#111';
        [...pattern].forEach((bit, i) => bit === '1' && c.fillRect(260 + i * 8, 200, 8, 300));
      };
      draw();
      setInterval(draw, 50);
      const stream = canvas.captureStream(20);
      (window as unknown as { cameraTrack: MediaStreamTrack }).cameraTrack =
        stream.getVideoTracks()[0]!;
      return stream;
    };
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: camera } });
  }, bars(CODE));
  const asked: string[] = [];
  await page.context().route('**/api/foods/barcode/*', (route) => {
    asked.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: { product } });
  });

  await page.goto('/food');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Barcode' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Nutella' })).toBeVisible();
  await expect(dialog.getByText('Ferrero')).toBeVisible();
  expect(asked).toEqual([`/api/foods/barcode/${CODE}`]);
  // The camera light goes out as soon as the code is read.
  expect(
    await page.evaluate(
      () => (window as unknown as { cameraTrack: MediaStreamTrack }).cameraTrack.readyState,
    ),
  ).toBe('ended');

  await expect(dialog.getByTestId('barcode-calories')).toContainText('81');
  await dialog.getByRole('button', { name: '100 g' }).click();
  await expect(dialog.getByTestId('barcode-calories')).toContainText('539');
  await dialog.getByLabel('Amount').fill('50');
  await expect(dialog.getByTestId('barcode-calories')).toContainText('270');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('food-calories')).toHaveText('270');
  await expect(page.getByRole('button', { name: 'Edit Nutella' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('with no camera the number is typed, and an unknown product goes to manual', async ({
  page,
}) => {
  await openFood(page, 'no-camera', '10.111.58.79');
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
  });
  await page
    .context()
    .route('**/api/foods/barcode/*', (route) =>
      route.fulfill({ status: 404, json: { error: 'Product not found.' } }),
    );

  await page.goto('/food');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Barcode' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('No camera')).toBeVisible();
  await dialog.getByLabel('Number').fill('3017620422004');
  await expect(dialog.getByRole('button', { name: 'Search' })).toBeDisabled();
  await dialog.getByLabel('Number').fill(CODE);
  await dialog.getByRole('button', { name: 'Search' }).click();
  await expect(dialog.getByText('Not found')).toBeVisible();
  await dialog.getByRole('button', { name: 'Manual' }).click();
  await expect(dialog.getByRole('heading', { name: 'Meal' })).toBeVisible();
});
