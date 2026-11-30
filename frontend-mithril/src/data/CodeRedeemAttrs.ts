export class CodeRedeemAttrs {
  code?: string
  codeCommunityUuid?: string
}

export function redeemLinkParams(attrs: CodeRedeemAttrs) {
  if (attrs.code && attrs.codeCommunityUuid) {
    return { codeCommunityUuid: attrs.codeCommunityUuid }
  }
  return {}
}

export function redeemPath(path: string, attrs: CodeRedeemAttrs) {
  if (attrs.code) {
    return `${path}/${attrs.code}`
  }
  return path
}
