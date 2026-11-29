export class CodeRedeemAttrs {
  code?: string
  codeCommunityUuid?: string

  get linkParams() {
    if (this.code && this.codeCommunityUuid) {
      return { code: this.code, codeCommunityUuid: this.codeCommunityUuid }
    } else if (this.code) {
      return { code: this.code }
    }
    return {}
  }
}
