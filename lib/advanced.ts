// Simple by default: the app shows what a person training needs and fills in
// the rest. Advanced shows every field and number. The choice lives in a
// cookie, so the server draws the right version at once.
export const ADVANCED_COOKIE = 'advanced';

const ONE_YEAR_SEC = 60 * 60 * 24 * 365;

export function parseAdvanced(value: string | undefined): boolean {
  return value === '1';
}

export function saveAdvanced(on: boolean): void {
  document.cookie = `${ADVANCED_COOKIE}=${on ? '1' : '0'}; path=/; max-age=${ONE_YEAR_SEC}; samesite=lax`;
}
