// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { layers, namedFlavor } from '@protomaps/basemaps'
import type { StyleSpecification } from 'maplibre-gl'

const TILES = 'protomaps'

/**
 * How the map is drawn: Protomaps' light style on Gradido's own tile file, with fonts and
 * sprites from the same server -- nothing of it comes from anywhere else. Places are named in
 * `language`.
 */
export function mapStyle(language: string): StyleSpecification {
  return {
    version: 8,
    glyphs: `${CONFIG.MAP_ASSETS_URL}/fonts/{fontstack}/{range}.pbf`,
    sprite: `${CONFIG.MAP_ASSETS_URL}/sprites/v4/light`,
    sources: {
      [TILES]: {
        type: 'vector',
        url: `pmtiles://${CONFIG.MAP_TILES_URL}`,
        // the credit the licence of OpenStreetMap (ODbL) asks for
        attribution:
          language === 'de' ? '© OpenStreetMap-Mitwirkende' : '© OpenStreetMap contributors',
      },
    },
    layers: layers(TILES, namedFlavor('light'), { lang: language }),
  }
}
