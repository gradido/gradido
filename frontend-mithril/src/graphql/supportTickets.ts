// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// what a thread draws of a message (`components/thread/ThreadMessage.ts`), as a contribution's
const supportTicketMessage = gql`
  fragment supportTicketMessage on SupportTicketMessage {
    id
    message
    createdAt
    type
    userAlias
    userAvatarColorIndex
    userGradidoID
    userCommunityUuid
    userAvatarUpdatedAt
    image {
      imageUuid
      width
      height
    }
  }
`

export const createSupportTicket = gql`
  mutation (
    $text: String!
    $creationGroupId: Int
    $matchingVisible: Boolean!
    $image: ChatImageInput
  ) {
    createSupportTicket(
      text: $text
      creationGroupId: $creationGroupId
      matchingVisible: $matchingVisible
      image: $image
    ) {
      id
    }
  }
`

export const createSupportTicketMessage = gql`
  mutation ($supportTicketId: Int!, $message: String!, $image: ChatImageInput) {
    createSupportTicketMessage(
      supportTicketId: $supportTicketId
      message: $message
      image: $image
    ) {
      ...supportTicketMessage
    }
  }
  ${supportTicketMessage}
`

export const supportTicketImage = gql`
  query ($imageUuid: String!) {
    supportTicketImage(imageUuid: $imageUuid)
  }
`

export const setSupportTicketMatchingVisible = gql`
  mutation ($supportTicketId: Int!, $matchingVisible: Boolean!) {
    setSupportTicketMatchingVisible(
      supportTicketId: $supportTicketId
      matchingVisible: $matchingVisible
    )
  }
`

export const closeSupportTicket = gql`
  mutation ($supportTicketId: Int!) {
    closeSupportTicket(supportTicketId: $supportTicketId)
  }
`
