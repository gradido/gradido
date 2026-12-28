// AI-GENERATED — not an architecture reference
import { QrReader } from 'zxing-qr-wasm'
// its address only: the file (87 KB compressed) is fetched where it is needed, from this server
import wasmUrl from 'zxing-qr-wasm/zxing_qr.wasm?url'

/**
 * Reads QR codes: the browser's own detector, and where it has none (Firefox, Safari) or
 * `ponyfill` is asked for, one that is fetched.
 */
export async function qrDetector(ponyfill: boolean) {
  const Native = ponyfill ? undefined : window.BarcodeDetector
  // some browsers have one that reads no format
  if (Native && (await Native.getSupportedFormats()).includes('qr_code')) {
    return new Native({ formats: ['qr_code'] })
  }
  return QrReader.fetch(wasmUrl)
}
