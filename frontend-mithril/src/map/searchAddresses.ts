// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import * as v from 'valibot'
import { locale } from '@/i18n'
import { type Address, addressesSchema, type Position } from './Address.schema'

/**
 * Up to six addresses with words that begin as those of `query`, the ones near `near` first. Asked
 * at the GMS without a token: it learns the words and the region, not who asks. None where the
 * search cannot be reached.
 */
export async function searchAddresses(query: string, near: Position): Promise<Address[]> {
  if (!CONFIG.GMS_ACTIVE) {
    return []
  }
  // the API answers on the host of its dashboard
  const { href } = new URL('/gms/geo/search', CONFIG.GMS_DASHBOARD_URL)
  const params = {
    query,
    limit: 6,
    prefix: true,
    latitude: near.lat,
    longitude: near.lng,
    language: locale,
  }
  try {
    return v.parse(addressesSchema, await m.request(href, { params }))
  } catch {
    return []
  }
}
