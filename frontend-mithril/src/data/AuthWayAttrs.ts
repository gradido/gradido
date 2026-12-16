import * as v from 'valibot'
import { authWayAttrsSchema } from '../schema/AuthWayAttrs'

/**
 * The link to `page` with the way's context, for `m.route.Link` or `m.route.set`: Mithril puts
 * `code` into the path and the rest into the query. Only what `authWayAttrsSchema` takes goes
 * along: the address came from outside (a mail, a QR code, `?token=`).
 */
export function authWay(page: '/login' | '/register' | '/redeem', attrs: object) {
  const parsed = v.safeParse(authWayAttrsSchema, attrs)
  // a way the schema refuses goes nowhere further: the page alone (the registration refuses
  // such an address itself, routes.ts)
  if (!parsed.success) {
    return { href: page, params: {} as Partial<v.InferOutput<typeof authWayAttrsSchema>> }
  }
  const way = parsed.output
  return {
    href: way.code ? `${page}/:code` : page,
    // Mithril writes an empty value as a bare `?name`
    params: Object.fromEntries(Object.entries(way).filter(([, value]) => value)) as Partial<
      typeof way
    >,
  }
}
