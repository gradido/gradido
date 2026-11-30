export class CodeRedeemAttrs {
  code?: string
  codeCommunityUuid?: string
}

export function redeemLinkParams(attrs: CodeRedeemAttrs) {
  if (attrs.code && attrs.codeCommunityUuid) {
    return { code: attrs.code, codeCommunityUuid: attrs.codeCommunityUuid }
  } else if (attrs.code) {
    return { code: attrs.code }
  }
  return {}
}

export function redeemPath(path: string, attrs: CodeRedeemAttrs) {
  if (attrs.code) {
    return `${path}/${attrs.code}`
  }
  return path
}
