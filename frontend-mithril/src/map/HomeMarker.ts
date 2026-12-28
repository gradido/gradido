// AI-GENERATED — not an architecture reference
import { Marker } from 'maplibre-gl'
import houseHeartFill from '~icons/bi/house-heart-fill'
import type { Position } from './Address.schema'

/** The house that stands where the member's home is, and can be dragged. */
export class HomeMarker extends Marker {
  constructor(position: Position) {
    const element = document.createElement('div')
    element.className = 'own-home'
    element.innerHTML = houseHeartFill
    // its foot stands 2 px above the edge of the icon
    super({ element, anchor: 'bottom', offset: [0, 2], draggable: true })
    this.setLngLat(position)
  }
}
