import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s colours', (_mode, selector) => {
  const vars = block(selector);
  it.each([
    ['primary-foreground', 'primary'],
    ...['brand', 'foreground', 'muted-foreground'].flatMap((ink) =>
      ['background', 'card', 'secondary'].map((surface) => [ink, surface]),
    ),
  ])('%s is readable on %s (WCAG AA)', (ink, surface) => {
    expect(contrast(vars[ink!]!, vars[surface!]!)).toBeGreaterThanOrEqual(4.5);
  });
});
