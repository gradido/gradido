// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'
import { creationGroup } from './creationGroups'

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

const contribution = gql`
  fragment contribution on Contribution {
    id
    amount
    memo
    creationGroups {
      tag
      name
    }
    contributionDate
    contributionStatus
    updatedBy
  }
`

/**
 * The member's own contributions, with their threads; with `withGroups` the groups its filter
 * offers, asked once with the first page.
 */
export const listContributions = gql`
  query ($pagination: Paginated!, $filter: ContributionFilterArgs, $withGroups: Boolean = false) {
    myContributionCreationGroups @include(if: $withGroups) {
      ...creationGroup
    }
    listContributions(pagination: $pagination, filter: $filter) {
      contributionCount
      contributionList {
        ...contribution
        messagesCount
        messages {
          ...contributionMessage
        }
        moderatorId
      }
    }
  }
  ${contribution}
  ${contributionMessage}
  ${creationGroup}
`

/**
 * The community's contributions of the months it shows (`windowMonths`), never with a name;
 * with `withGroups` the groups its filter offers, asked once with the first page.
 */
export const listAllContributions = gql`
  query ($pagination: Paginated!, $filter: ContributionFilterArgs, $withGroups: Boolean = false) {
    communityCreationGroups @include(if: $withGroups) {
      ...creationGroup
    }
    listAllContributions(pagination: $pagination, filter: $filter) {
      contributionCount
      windowMonths
      contributionList {
        ...contribution
      }
    }
  }
  ${contribution}
  ${creationGroup}
`

/**
 * What the form of a new contribution needs: what may still be created in each month, every
 * group, and the one the group field starts with, the member's last choice (null for none).
 */
export const newContribution = gql`
  query {
    openCreations {
      year
      month
      amount
    }
    creationGroups {
      ...creationGroup
    }
    suggestedCreationGroup {
      ...creationGroup
    }
  }
  ${creationGroup}
`

export const countContributionsInProgress = gql`
  query {
    countContributionsInProgress
  }
`

export const createContribution = gql`
  mutation (
    $amount: GradidoUnit!
    $memo: String!
    $contributionDate: String!
    $creationGroupIds: [Int!]
  ) {
    createContribution(
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
      creationGroupIds: $creationGroupIds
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
