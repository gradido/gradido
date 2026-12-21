// AI-GENERATED — not an architecture reference
import './HomeMap.css'
import type { MapLibreMap } from 'maplibre-gl'
import m from 'mithril'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { Resource } from '@/data/Resource'
import { t } from '@/i18n'
import type { Position } from './Address.schema'
import { AddressSearch } from './AddressSearch'
import type { HomeMarker } from './HomeMarker'

// a town with its surroundings
const ZOOM = 12
// the streets around a house
const ZOOM_ADDRESS = 14

const maplibre = new Resource(() =>
  import('./maplibre')
    .then(
      (value) => ({ success: true as const, value }),
      (error) => ({ success: false as const, error: new Error(String(error)) }),
    )
    // as a request does: also the one of "try again"
    .finally(() => m.redraw()),
)

export type HomeMapAttrs = {
  /** where the house stands at first; the map holds where it is put after */
  defaultPosition: Position
  height: string
  onchange: (position: Position) => void
}

/**
 * The map a member sets their home on: by a click, by dragging the house, or by its address. The
 * house stays in the middle.
 */
export class HomeMap implements m.ClassComponent<HomeMapAttrs> {
  #map?: MapLibreMap
  #marker?: HomeMarker
  #onchange?: HomeMapAttrs['onchange']

  oninit() {
    maplibre.ensureLoaded()
  }

  #createMap(container: HTMLElement, position: Position) {
    if (!maplibre.value) {
      return
    }
    const { createMap, HomeMarker } = maplibre.value
    try {
      this.#map = createMap(container, position, ZOOM)
    } catch {
      // no WebGL 2: the search sets the home all the same
      return
    }
    this.#marker = new HomeMarker(position).addTo(this.#map)
    // MapLibre's events, not Mithril's: they redraw themselves
    this.#marker.on('dragend', ({ target }) => {
      this.#moveHome(target.getLngLat())
      m.redraw()
    })
    this.#map.on('click', ({ lngLat }) => {
      this.#moveHome(lngLat)
      m.redraw()
    })
  }

  #moveHome({ lat, lng }: Position, minZoom = 0) {
    const position = { lat, lng }
    this.#marker?.setLngLat(position)
    this.#map?.easeTo({ center: position, zoom: Math.max(this.#map.getZoom(), minZoom) })
    this.#onchange?.(position)
  }

  view({ attrs: { defaultPosition, height, onchange } }: m.Vnode<HomeMapAttrs>) {
    this.#onchange = onchange
    return m(
      Placeholder,
      { type: PlaceholderType.Block, height, resource: maplibre },
      m('.home-map', [
        m('.map-container', {
          style: { height },
          oncreate: ({ dom }) => this.#createMap(dom as HTMLElement, defaultPosition),
          onremove: () => this.#map?.remove(),
        }),
        m(AddressSearch, {
          id: 'home-address',
          label: t('settings.GMS.map.search'),
          near: () => this.#map?.getCenter() ?? defaultPosition,
          onpick: (address) => this.#moveHome(address, ZOOM_ADDRESS),
        }),
      ]),
    )
  }
}
