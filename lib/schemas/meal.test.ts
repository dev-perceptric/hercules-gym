import { describe, expect, it } from 'vitest';
import { mealColumns, mealInputSchema, parseMealEstimate } from './meal';

const item = { name: 'Rice', portion: '1 cup', calories: 205.4, proteinG: 4, carbsG: 45, fatG: 0 };

describe('parseMealEstimate', () => {
  it('reads fenced JSON and rounds the numbers', () => {
    const text = '```json\n' + JSON.stringify({ name: 'Lunch', items: [item] }) + '\n```';
    expect(parseMealEstimate(text)).toEqual({
      name: 'Lunch',
      items: [{ ...item, calories: 205 }],
    });
  });
  it.each([
    ['a refusal', '{"error":"no_food"}'],
    ['prose', 'That looks tasty!'],
    ['broken JSON', '{"name":"x","items":['],
    ['no items', '{"name":"x","items":[]}'],
    ['a negative number', JSON.stringify({ name: 'x', items: [{ ...item, fatG: -1 }] })],
    ['an absurd number', JSON.stringify({ name: 'x', items: [{ ...item, calories: 90000 }] })],
    ['numbers as text', JSON.stringify({ name: 'x', items: [{ ...item, calories: '205' }] })],
  ])('refuses %s', (_label, text) => {
    expect(parseMealEstimate(text)).toBeNull();
  });
});

describe('mealColumns', () => {
  it('sums the items itself and drops totals sent by the client', () => {
    const input = mealInputSchema.parse({
      day: '2027-01-01',
      name: 'Lunch',
      calories: 1,
      items: [item, { ...item, calories: 100, proteinG: 20 }],
    });
    expect(mealColumns(input)).toMatchObject({ calories: 305, proteinG: 24, carbsG: 90, fatG: 0 });
  });
});
