// AI-GENERATED — not an architecture reference
import { qrcanvas } from 'qrcanvas'

/**
 * The QR code of `link` as the address of a picture, with room for a coin over its middle: it is
 * read although a part is covered. A few milliseconds, so a `view` may ask.
 */
export function qrCodePicture(link: string) {
  return qrcanvas({ cellSize: 8, correctLevel: 'H', data: link }).toDataURL()
}
