// Product barcodes: EAN-8, EAN-13 and UPC-A, the last one written as an
// EAN-13 with a leading zero. Returns the digits, or null when the length or
// the check digit is wrong (a misread, a typo or another kind of code).
export function normalizeBarcode(input: string): string | null {
  let digits = input.replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12,13})$/.test(digits)) return null;
  if (digits.length === 12) digits = `0${digits}`;
  // Weights 1 and 3 alternate, the last digit before the check digit being 3.
  const sum = [...digits].reverse().reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0 && Number(digits) > 0 ? digits : null;
}
