// AI-GENERATED — not an architecture reference
import 'maplibre-gl/dist/maplibre-gl.css'
import CONFIG from '@frontend/config'
import {
  AttributionControl,
  addProtocol,
  MapLibreMap,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl'
// MapLibre looks for its worker beside its own file, which a build does not have
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { PMTiles, Protocol } from 'pmtiles'
import { locale } from '@/i18n'
import type { Position } from './Address.schema'
import { mapStyle } from './mapStyle'
import { TileCache } from './TileCache'

// MapLibre, set up, and what is built on its classes: larger than the wallet, so fetched with the
// first map (`import()`). Outside of it only types of maplibre-gl are imported.

export { HomeMarker } from './HomeMarker'

setWorkerUrl(workerUrl)
const protocol = new Protocol()
protocol.add(new PMTiles(CONFIG.MAP_TILES_URL, new TileCache()))
addProtocol('pmtiles', protocol.tile)

/**
 * A map in `container`, north up and seen from above, with its zoom buttons and the credit of the
 * map data. It throws where the device has no WebGL 2. `remove()` it in `onremove`.
 */
export function createMap(container: HTMLElement, center: Position, zoom: number) {
  const map = new MapLibreMap({
    container,
    style: mapStyle(locale),
    center,
    zoom,
    maxZoom: 18,
    // added below: always open, without the round "i" that only folds it away
    attributionControl: false,
    renderWorldCopies: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    maxPitch: 0,
  })
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  return map
    .addControl(new NavigationControl({ showCompass: false }), 'top-left')
    .addControl(new AttributionControl({ compact: false }), 'bottom-left')
}
