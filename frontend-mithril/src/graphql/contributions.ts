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
    userAvatarUpdatedAt
    image {
      imageUuid
      width
      height
    }
  }
`

export const createContribution = gql`
  mutation (
    $amount: GradidoUnit!
    $memo: String!
    $contributionDate: String!
    $creationGroupIds: [Int!]
    $fileLink: String
    $image: ChatImageInput
  ) {
    createContribution(
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
      creationGroupIds: $creationGroupIds
      fileLink: $fileLink
      image: $image
    ) {
      id
    }
  }
`

export const updateContribution = gql`
  mutation (
    $contributionId: Int!
    $amount: GradidoUnit!
    $memo: String!
    $contributionDate: String!
    $creationGroupIds: [Int!]
    $fileLink: String
    $image: ChatImageInput
  ) {
    updateContribution(
      contributionId: $contributionId
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
      creationGroupIds: $creationGroupIds
      fileLink: $fileLink
      image: $image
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
  mutation ($contributionId: Int!, $message: String!, $image: ChatImageInput) {
    createContributionMessage(contributionId: $contributionId, message: $message, image: $image) {
      ...contributionMessage
    }
  }
  ${contributionMessage}
`

// a contribution's own picture as well as those of its thread
export const contributionImage = gql`
  query ($imageUuid: String!) {
    contributionImage(imageUuid: $imageUuid)
  }
`
