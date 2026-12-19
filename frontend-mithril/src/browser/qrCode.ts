// AI-GENERATED — not an architecture reference
import { qrcanvas } from 'qrcanvas'
import { BASE_PATH } from './basePath'

/** The QR code of `link` as the address of a picture, the Gradido coin in its middle. */
export async function qrCodePicture(link: string) {
  const coin = new Image()
  coin.src = `${BASE_PATH}/img/gdd-coin.png`
  await coin.decode()
  return qrcanvas({
    cellSize: 8,
    // read although the coin covers a part of it
    correctLevel: 'H',
    data: link,
    logo: { image: coin },
  }).toDataURL()
}
