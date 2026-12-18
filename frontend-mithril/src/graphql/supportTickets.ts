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
  }
`

export const createSupportTicket = gql`
  mutation ($text: String!, $creationGroupTag: String) {
    createSupportTicket(text: $text, creationGroupTag: $creationGroupTag) {
      id
    }
  }
`

export const createSupportTicketMessage = gql`
  mutation ($supportTicketId: Int!, $message: String!) {
    createSupportTicketMessage(supportTicketId: $supportTicketId, message: $message) {
      ...supportTicketMessage
    }
  }
  ${supportTicketMessage}
`

export const closeSupportTicket = gql`
  mutation ($supportTicketId: Int!) {
    closeSupportTicket(supportTicketId: $supportTicketId)
  }
`
