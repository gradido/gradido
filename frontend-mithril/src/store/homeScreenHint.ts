// AI-GENERATED — not an architecture reference
import { HOME_SCREEN_HINT_CLOSED_KEY } from '@frontend/utils/homeScreenHint'
import * as v from 'valibot'
import { DeviceStore, DeviceStoreBasicType } from './DeviceStore'

/**
 * Whether the hint on the way onto the home screen was closed on this device: the device's own
 * entry, shared with the old wallet (utils/homeScreenHint.js there), never removed at a sign-out.
 */
export const homeScreenHintClosed = new DeviceStore(
  HOME_SCREEN_HINT_CLOSED_KEY,
  v.fallback(v.picklist(['closed', 'open']), 'open'),
  DeviceStoreBasicType.String,
)
