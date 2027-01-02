// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

export const recipient = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      alias
      gradidoID
    }
  }
`

export const sendCoins = gql`
  mutation (
    $recipientCommunityIdentifier: String!
    $recipientIdentifier: String!
    $amount: GradidoUnit!
    $memo: String!
    $motif: String
    $picture: ChatImageInput
  ) {
    sendCoins(
      recipientCommunityIdentifier: $recipientCommunityIdentifier
      recipientIdentifier: $recipientIdentifier
      amount: $amount
      memo: $memo
      motif: $motif
      picture: $picture
    )
  }
`

export const sendEmail = gql`
  mutation (
    $recipientCommunityIdentifier: String!
    $recipientIdentifier: String!
    $subject: String!
    $memo: String!
  ) {
    sendEmail(
      recipientCommunityIdentifier: $recipientCommunityIdentifier
      recipientIdentifier: $recipientIdentifier
      subject: $subject
      memo: $memo
    )
  }
`
