// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

const MEMBER_LINK_FIELDS = `
  amount
  memo
  createdAt
  validUntil
  redeemedAt
  deletedAt
  senderUser {
    gradidoID
    alias
  }
  greeting {
    motif
    line
    recipientName
    hasPicture
  }
  senderAvatar
`

export const queryTransactionLink = gql`
  query ($code: String!, $codeCommunityUuid: String) {
    queryTransactionLink(code: $code, codeCommunityUuid: $codeCommunityUuid) {
      __typename
      ... on TransactionLink {
        ${MEMBER_LINK_FIELDS}
      }
      ... on ForeignTransactionLink {
        ${MEMBER_LINK_FIELDS}
        senderCommunity {
          uuid
        }
        picture
      }
      ... on ContributionLink {
        amount
        memo
      }
    }
  }
`

export const redeemTransactionLink = gql`
  mutation ($code: String!) {
    redeemTransactionLink(code: $code)
  }
`

export const disburseTransactionLink = gql`
  mutation ($senderCommunityUuid: String!, $code: String!) {
    disburseTransactionLink(senderCommunityUuid: $senderCommunityUuid, code: $code)
  }
`
