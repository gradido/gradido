// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'
import { creationGroup } from './creationGroups'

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

const supportTicket = gql`
  fragment supportTicket on SupportTicket {
    id
    text
    status
    creationGroupTag
    creationGroupName
    createdAt
  }
`

/** The member's own requests, without their threads: a thread is asked for when it is opened. */
export const listSupportTickets = gql`
  query ($currentPage: Int!, $pageSize: Int!) {
    listSupportTickets(currentPage: $currentPage, pageSize: $pageSize) {
      count
      tickets {
        ...supportTicket
      }
    }
  }
  ${supportTicket}
`

export const listSupportTicketMessages = gql`
  query ($supportTicketId: Int!) {
    listSupportTicketMessages(supportTicketId: $supportTicketId) {
      ...supportTicketMessage
    }
  }
  ${supportTicketMessage}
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

/** The page of the community's facts: who administers and moderates it, and its groups. */
export const communityFacts = gql`
  query {
    creationGroups {
      ...creationGroup
    }
    searchAdminUsers(pageSize: 100, currentPage: 1, order: ASC) {
      userList {
        alias
        role
        visibleCreationGroups
        seesAllCreationGroups
        seesUntagged
      }
    }
  }
  ${creationGroup}
`
