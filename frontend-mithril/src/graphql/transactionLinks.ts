// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

export const listTransactionLinks = gql`
  query ($currentPage: Int!, $pageSize: Int!) {
    listTransactionLinks(currentPage: $currentPage, pageSize: $pageSize) {
      links {
        id
        amount
        holdAvailableAmount
        memo
        link
        validUntil
      }
    }
  }
`

export const deleteTransactionLink = gql`
  mutation ($id: Int!) {
    deleteTransactionLink(id: $id)
  }
`
