import { describe, expect, it } from 'vitest';
import { usualMeals } from './usual-meals';

const TODAY = '2027-01-02';
const meal = (name: string, calories = 100, day = '2027-01-01') => ({
  day,
  name,
  calories,
  proteinG: 1,
  carbsG: 1,
  fatG: 1,
  items: [],
});
const names = (list: { name: string }[]) => list.map((m) => m.name);

describe('usualMeals', () => {
  it('puts the most common first, then the newest', () => {
    const list = [meal('Soup'), meal('Oats'), meal('Pizza'), meal('Oats')];
    expect(names(usualMeals(list, TODAY))).toEqual(['Oats', 'Soup', 'Pizza']);
  });
  it('reads one name as one meal and keeps its latest version', () => {
    expect(usualMeals([meal('oats ', 300), meal('Oats', 200)], TODAY)).toMatchObject([
      { calories: 300 },
    ]);
  });
  it('leaves out what was already eaten that day, and stops at four', () => {
    const list = [meal('Oats', 1, TODAY), ...['Oats', 'A', 'B', 'C', 'D', 'E'].map((n) => meal(n))];
    expect(names(usualMeals(list, TODAY))).toEqual(['A', 'B', 'C', 'D']);
  });
  it('is empty without a log', () => {
    expect(usualMeals([], TODAY)).toEqual([]);
  });
});
