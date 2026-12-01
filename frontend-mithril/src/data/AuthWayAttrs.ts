import * as v from 'valibot'
import { authWayAttrsSchema } from './AuthWayAttrs.schema'

/**
 * The link to `page` with the way's context, for `m.route.Link` or `m.route.set`: Mithril puts
 * `code` into the path and the rest into the query. Only what `authWayAttrsSchema` takes goes
 * along: the address came from outside (a mail, a QR code, `?token=`).
 */
export function authWay(page: '/login' | '/register' | '/redeem', attrs: object) {
  const way = v.parse(authWayAttrsSchema, attrs)
  return {
    href: way.code ? `${page}/:code` : page,
    // Mithril writes an empty value as a bare `?name`
    params: Object.fromEntries(Object.entries(way).filter(([, value]) => value)) as Record<
      string,
      string
    >,
  }
}
