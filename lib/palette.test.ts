import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PALETTE, PALETTES, parsePalette } from './palette';

const css = readFileSync('app/globals.css', 'utf8');

// The variables of the block that starts with this exact selector.
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`\n  ${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
}

function luminance(hsl: string): number {
  const [h, s, l] = hsl.split(' ').map(parseFloat) as [number, number, number];
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('parsePalette', () => {
  it('keeps a known palette and falls back to the default', () => {
    expect(parsePalette('blue')).toBe('blue');
    for (const bad of [undefined, '', 'pink', '"><script>']) {
      expect(parsePalette(bad)).toBe(DEFAULT_PALETTE);
    }
  });
});

describe.each(PALETTES)('the %s palette', (palette) => {
  const own = `[data-palette='${palette}']`;
  it.each([
    ['light', ':root', own],
    ['dark', '.dark', `.dark${own},\n  .dark ${own}`],
  ])('is readable in %s mode (WCAG AA)', (_mode, base, selector) => {
    const vars = block(selector);
    expect(Object.keys(vars).sort()).toEqual(['brand', 'primary', 'primary-foreground', 'ring']);
    const all = { ...block(base), ...vars } as Record<string, string>;
    expect(contrast(all['primary-foreground']!, all.primary!)).toBeGreaterThanOrEqual(4.5);
    for (const surface of ['background', 'card', 'secondary']) {
      expect(contrast(all.brand!, all[surface]!), surface).toBeGreaterThanOrEqual(4.5);
    }
  });
});
