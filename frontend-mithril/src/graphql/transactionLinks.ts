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
        greeting {
          motif
          line
          recipientName
          hasPicture
        }
      }
    }
  }
`

export const deleteTransactionLink = gql`
  mutation ($id: Int!) {
    deleteTransactionLink(id: $id)
  }
`

/** A link, a thank-you greeting where `greeting` is given: with its small photo, if any. */
export const createTransactionLink = gql`
  mutation ($amount: GradidoUnit!, $memo: String!, $greeting: ThankYouGreetingInput) {
    createTransactionLink(amount: $amount, memo: $memo, greeting: $greeting) {
      id
      amount
      memo
      link
      validUntil
      greeting {
        motif
        line
        recipientName
        hasPicture
      }
    }
  }
`

// the large photo, once the link is there: the two do not fit into one request
export const addThankYouGreetingPicture = gql`
  mutation ($linkId: Int!, $picture: ChatImageInput!) {
    addThankYouGreetingPicture(linkId: $linkId, picture: $picture)
  }
`
