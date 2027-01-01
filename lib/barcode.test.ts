import { describe, expect, it } from 'vitest';
import { normalizeBarcode } from './barcode';

describe('normalizeBarcode', () => {
  it.each([
    ['EAN-13', '3017620422003', '3017620422003'],
    ['EAN-8', '96385074', '96385074'],
    ['UPC-A, as an EAN-13', '049000006346', '0049000006346'],
    ['spaces and dashes', '3 017620-422003', '3017620422003'],
  ])('reads %s', (_label, input, expected) => {
    expect(normalizeBarcode(input)).toBe(expected);
  });
  it.each(['', '3017620422004', '301762042200', '12345', 'abc', '00000000', '../../3017620422003'])(
    'refuses %j',
    (input) => {
      expect(normalizeBarcode(input)).toBeNull();
    },
  );
});
