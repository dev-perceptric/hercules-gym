import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchProduct, FoodLookupError, parseProduct } from './open-food-facts';

const CODE = '3017620422003';
const nutriments = {
  'energy-kcal_100g': 539,
  energy_100g: 2252,
  proteins_100g: 6.3,
  carbohydrates_100g: 57.5,
  fat_100g: 30.9,
};
const body = (product: object = {}, numbers: object = {}) => ({
  status: 1,
  product: {
    product_name: 'Nutella',
    brands: 'Ferrero, Nutella',
    nutrition_data_per: '100g',
    serving_quantity_unit: 'g',
    nutriments: { ...nutriments, ...numbers },
    ...product,
  },
});

describe('parseProduct', () => {
  it('reads a product', () => {
    expect(parseProduct(CODE, body({ serving_quantity: '15' }))).toEqual({
      barcode: CODE,
      name: 'Nutella',
      brand: 'Ferrero',
      calories: 539,
      proteinG: 6.3,
      carbsG: 57.5,
      fatG: 30.9,
      servingG: 15,
      liquid: false,
    });
  });
  it('turns kilojoules into calories when that is all there is', () => {
    const product = parseProduct(CODE, body({}, { 'energy-kcal_100g': undefined }));
    expect(product?.calories).toBeCloseTo(538.2, 1);
  });
  it('knows a drink by either unit', () => {
    expect(parseProduct(CODE, body({ serving_quantity_unit: 'ml' }))?.liquid).toBe(true);
    expect(parseProduct(CODE, body({ nutrition_data_per: '100ml' }))?.liquid).toBe(true);
  });
  it('falls back to the brand for a name and drops a silly serving', () => {
    const product = parseProduct(CODE, body({ product_name: ' ', serving_quantity: 99999 }));
    expect(product).toMatchObject({ name: 'Ferrero', servingG: null });
  });
  it('accepts a food with no calories', () => {
    const zero = {
      'energy-kcal_100g': 0,
      proteins_100g: 0,
      carbohydrates_100g: 0,
      fat_100g: 0,
    };
    expect(parseProduct(CODE, body({}, zero))?.calories).toBe(0);
  });
  it.each([
    ['no protein', body({}, { proteins_100g: undefined })],
    ['an empty number', body({}, { fat_100g: '' })],
    ['no energy', body({}, { 'energy-kcal_100g': undefined, energy_100g: undefined })],
    ['a negative number', body({}, { fat_100g: -1 })],
    ['impossible calories', body({}, { 'energy-kcal_100g': 2252 })],
    ['more than 100 g in 100 g', body({}, { proteins_100g: 63 })],
    ['no name at all', body({ product_name: '', brands: '' })],
    ['no numbers', { product: { product_name: 'Salt' } }],
    ['another shape', 'oops'],
  ])('refuses %s', (_label, input) => {
    expect(parseProduct(CODE, input)).toBeNull();
  });
});

describe('fetchProduct', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (res: () => Response) => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => res());
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('asks for one barcode and sends nothing else about the user', async () => {
    const fetchMock = answer(() => Response.json(body()));
    expect((await fetchProduct(CODE))?.name).toBe('Nutella');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(
      /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/3017620422003\.json/,
    );
    expect(Object.keys(init.headers as object)).toEqual(['User-Agent']);
  });
  it('reads an unknown barcode as null', async () => {
    answer(() => Response.json({ status: 0 }, { status: 404 }));
    expect(await fetchProduct(CODE)).toBeNull();
  });
  it.each([
    ['an error', () => new Response('', { status: 503 })],
    ['a page instead of data', () => new Response('<html>')],
    [
      'no connection',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
  ])('throws on %s', async (_label, res) => {
    answer(res);
    await expect(fetchProduct(CODE)).rejects.toBeInstanceOf(FoodLookupError);
  });
});
