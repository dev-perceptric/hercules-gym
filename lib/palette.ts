// The colour themes of the app. Each one has a light and a dark version in
// app/globals.css, and the choice lives in a cookie: the server can then paint
// the first page in the right colours, with no flash.
export const PALETTES = ['gold', 'blue', 'green', 'purple', 'mono'] as const;
export type Palette = (typeof PALETTES)[number];

export const DEFAULT_PALETTE: Palette = 'gold';
export const PALETTE_COOKIE = 'palette';

const ONE_YEAR_SEC = 60 * 60 * 24 * 365;

// The cookie comes from the browser, so anything unknown means the default.
export function parsePalette(value: string | undefined): Palette {
  return PALETTES.find((p) => p === value) ?? DEFAULT_PALETTE;
}

export function currentPalette(): Palette {
  return parsePalette(document.documentElement.dataset.palette);
}

export function applyPalette(palette: Palette): void {
  document.documentElement.dataset.palette = palette;
  document.cookie = `${PALETTE_COOKIE}=${palette}; path=/; max-age=${ONE_YEAR_SEC}; samesite=lax`;
}
