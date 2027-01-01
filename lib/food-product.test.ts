import { describe, expect, it } from 'vitest';
import { productPortion, type FoodProduct } from './food-product';

const spread: FoodProduct = {
  barcode: '3017620422003',
  name: 'Nutella',
  brand: 'Ferrero',
  calories: 539,
  proteinG: 6.3,
  carbsG: 57.5,
  fatG: 30.9,
  servingG: 15,
  liquid: false,
};

describe('productPortion', () => {
  it('scales the numbers to the amount eaten', () => {
    expect(productPortion(spread, 50)).toEqual({
      name: 'Nutella',
      portion: '50 g',
      calories: 270,
      proteinG: 3,
      carbsG: 29,
      fatG: 15,
    });
  });
  it('measures a drink in millilitres', () => {
    expect(productPortion({ ...spread, liquid: true }, 330)?.portion).toBe('330 ml');
  });
  it('keeps the portion text short', () => {
    expect(productPortion(spread, 33.3 * 2)?.portion).toBe('66.6 g');
  });
  it.each([0, -5, Number.NaN, 5000])('refuses an amount of %s', (amount) => {
    expect(productPortion(spread, amount)).toBeNull();
  });
});
