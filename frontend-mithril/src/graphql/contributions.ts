// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// what a thread draws of a message (`components/thread/ThreadMessage.ts`), as a support request's
const contributionMessage = gql`
  fragment contributionMessage on ContributionMessage {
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

export const createContribution = gql`
  mutation (
    $amount: GradidoUnit!
    $memo: String!
    $contributionDate: String!
    $creationGroups: [String!]
  ) {
    createContribution(
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
      creationGroups: $creationGroups
    ) {
      id
    }
  }
`

export const updateContribution = gql`
  mutation ($contributionId: Int!, $amount: GradidoUnit!, $memo: String!, $contributionDate: String!) {
    updateContribution(
      contributionId: $contributionId
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
    ) {
      id
    }
  }
`

export const deleteContribution = gql`
  mutation ($id: Int!) {
    deleteContribution(id: $id)
  }
`

export const createContributionMessage = gql`
  mutation ($contributionId: Int!, $message: String!) {
    createContributionMessage(contributionId: $contributionId, message: $message) {
      ...contributionMessage
    }
  }
  ${contributionMessage}
`
