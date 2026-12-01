import { redeemCodeSchema, uuidv4Schema } from 'shared/browser'
import * as v from 'valibot'

/** What a way into the wallet carries from page to page: the code of a link, and why one came. */
export interface AuthWayAttrs {
  code?: string
  /** the community of a code that is another community's link */
  codeCommunityUuid?: string
  project?: string
  guarantor?: string
  /** who showed Gradido: their user name */
  referrer?: string
}

const linkCodeSchema = v.object({
  code: v.fallback(v.optional(redeemCodeSchema), undefined),
  codeCommunityUuid: v.fallback(v.optional(uuidv4Schema), undefined),
})

/**
 * The link to `page` with the way's context, for `m.route.Link` or `m.route.set`: Mithril puts
 * `code` into the path and the rest into the query. The community goes only with its code.
 * Nothing else of the address goes along: it came from outside (a mail, a QR code, `?token=`).
 */
export function authWay(page: '/login' | '/register' | '/redeem', attrs: AuthWayAttrs) {
  // what the address bar carries: a code no link has is no part of the way, nor its community
  const { code, codeCommunityUuid } = v.parse(linkCodeSchema, attrs)
  const { project, guarantor, referrer } = attrs
  const params = {
    code,
    codeCommunityUuid: code && codeCommunityUuid,
    project,
    guarantor,
    referrer,
  }
  return {
    href: code ? `${page}/:code` : page,
    // Mithril writes an empty value as a bare `?name`; route parameters are not typed
    params: Object.fromEntries(
      Object.entries(params).filter(([, value]) => typeof value === 'string' && value !== ''),
    ),
  }
}
