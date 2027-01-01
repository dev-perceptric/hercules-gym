import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentUserId } from '@/lib/auth';
import { db } from '@/lib/db';
import { resetRateLimits } from '@/lib/rate-limit';
import { GET } from '@/app/api/foods/barcode/[code]/route';

vi.mock('@/lib/auth', () => ({ getCurrentUserId: vi.fn() }));
const mockUserId = vi.mocked(getCurrentUserId);

const CODE = '3017620422003';
const DAY_MS = 24 * 60 * 60 * 1000;
const found = () =>
  Response.json({
    product: {
      product_name: 'Nutella',
      brands: 'Ferrero',
      nutriments: {
        'energy-kcal_100g': 539,
        proteins_100g: 6.3,
        carbohydrates_100g: 57.5,
        fat_100g: 30.9,
      },
    },
  });
const upstream = vi.fn(async (): Promise<Response> => found());

const lookup = (code = CODE) =>
  GET(new Request(`http://test.local/api/foods/barcode/${code}`), {
    params: Promise.resolve({ code }),
  });
const age = (days: number) =>
  db.foodProduct.update({
    where: { barcode: CODE },
    data: { name: 'Old name', fetchedAt: new Date(Date.now() - days * DAY_MS) },
  });

beforeEach(async () => {
  await db.foodProduct.deleteMany();
  resetRateLimits();
  mockUserId.mockResolvedValue('someone');
  upstream.mockReset().mockImplementation(async () => found());
  vi.stubGlobal('fetch', upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe('GET /api/foods/barcode/:code', () => {
  it('looks a product up once, then answers from its own copy', async () => {
    const first = await lookup();
    expect(first.status).toBe(200);
    const body = await first.json();
    expect(body.product).toMatchObject({ barcode: CODE, name: 'Nutella', calories: 539 });
    expect(await (await lookup()).json()).toEqual(body);
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('shares a product between users without a trace of who scanned it', async () => {
    await lookup();
    mockUserId.mockResolvedValue('someone-else');
    const body = await (await lookup()).json();
    expect(Object.keys(body.product).sort()).toEqual([
      'barcode',
      'brand',
      'calories',
      'carbsG',
      'fatG',
      'liquid',
      'name',
      'proteinG',
      'servingG',
    ]);
    expect(JSON.stringify(await db.foodProduct.findMany())).not.toContain('someone');
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('needs a signed-in user and a real barcode', async () => {
    expect((await lookup('3017620422004')).status).toBe(400);
    mockUserId.mockResolvedValue(null);
    expect((await lookup()).status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown product and keeps nothing', async () => {
    upstream.mockImplementation(async () => new Response('{}', { status: 404 }));
    expect((await lookup()).status).toBe(404);
    expect(await db.foodProduct.count()).toBe(0);
  });

  it('reads an old copy again, and keeps it when the service is down', async () => {
    await lookup();
    await age(91);
    upstream.mockImplementation(async () => new Response('', { status: 503 }));
    expect((await (await lookup()).json()).product.name).toBe('Old name');
    upstream.mockImplementation(async () => found());
    expect((await (await lookup()).json()).product.name).toBe('Nutella');
  });

  it('answers 502 when the service is down and there is no copy', async () => {
    upstream.mockImplementation(async () => new Response('', { status: 503 }));
    expect((await lookup()).status).toBe(502);
  });

  it('limits new lookups per user, not products it already has', async () => {
    await lookup();
    upstream.mockImplementation(async () => new Response('{}', { status: 404 }));
    for (let i = 0; i < 29; i++) expect((await lookup('96385074')).status).toBe(404);
    expect((await lookup('96385074')).status).toBe(429);
    expect((await lookup()).status).toBe(200);
  });
});
