// AI-GENERATED — not an architecture reference
/** What a code of Gradido leads to, by the first part of its path. */
const KINDS = { dk: 'thankYouCard', redeem: 'cheque', u: 'gradidoCard' } as const

export type ScanTarget = {
  kind: (typeof KINDS)[keyof typeof KINDS]
  /** of the page: made of what was recognised, without the query and hash of the code */
  path: string
  /** the whole address, where the page is of another community */
  foreign?: URL
}

/**
 * The page of Gradido that `text` names, read off a code or typed by hand; undefined for all else,
 * which is never opened: anybody can print a code. Without a host (`dk/abc`) it is a page of this
 * community, as with one of `ownHosts`.
 */
export function scanTarget(text: string, ownHosts: string[]): ScanTarget | undefined {
  const typed = text.trim()
  const own = targetOfPath(typed.split(/[?#]/)[0].replace(/^(?!\/)/, '/'))
  if (own) {
    return own
  }
  let url: URL
  try {
    // typed by hand, an address comes without `https://`. Before a digit the colon is that of a
    // port: `URL` would take the host of `localhost:3000` for a protocol
    url = new URL(/^[a-z][a-z\d+.-]*:(?!\d)/i.test(typed) ? typed : `https://${typed}`)
  } catch {
    return undefined
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    return undefined
  }
  const target = targetOfPath(url.pathname)
  return target && !ownHosts.includes(url.host) ? { ...target, foreign: url } : target
}

function targetOfPath(path: string): ScanTarget | undefined {
  // the code keeps its case: `AbC` is not `abc`
  const [, page, code] = /^\/(dk|redeem|u)\/([^/]+)\/?$/i.exec(path) ?? []
  const prefix = page?.toLowerCase() as keyof typeof KINDS
  return code ? { kind: KINDS[prefix], path: `/${prefix}/${code}` } : undefined
}
