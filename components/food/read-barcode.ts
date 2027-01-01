import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { normalizeBarcode } from '@/lib/barcode';

// Loaded only when the scanner opens. Safari has no barcode reader of its own,
// so every phone uses this one. The library would fetch its WebAssembly file
// from a public CDN by default; the copy bundled with the app is used instead.
const wasmUrl = new URL('zxing-wasm/reader/zxing_reader.wasm', import.meta.url).href;
prepareZXingModule({ overrides: { locateFile: () => wasmUrl } });

// The product barcode in a camera frame, or null.
export async function readBarcode(frame: ImageData): Promise<string | null> {
  const [found] = await readBarcodes(frame, {
    formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
    maxNumberOfSymbols: 1,
  });
  return found?.isValid ? normalizeBarcode(found.text) : null;
}
