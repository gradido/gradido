// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

/** The small pictures of the members named, where they show one. */
export const memberAvatars = gql`
  query ($refs: [MemberAvatarRefInput!]!) {
    memberAvatars(refs: $refs) {
      gradidoID
      communityUuid
      avatar
      avatarUpdatedAt
    }
  }
`

/** One member's picture at full size, for a click on their face. */
export const memberAvatarFull = gql`
  query ($ref: MemberAvatarRefInput!) {
    memberAvatarFull(ref: $ref)
  }
`

/** The pictures the member keeps of other people, small. */
export const keptPictures = gql`
  query {
    keptPictures {
      gradidoID
      communityUuid
      picture
    }
  }
`

/** The member's own picture of somebody at full size. */
export const keptPictureFull = gql`
  query ($ref: MemberAvatarRefInput!) {
    keptPictureFull(ref: $ref)
  }
`

export const setUserAvatar = gql`
  mutation ($avatarSmall: String!, $avatarFull: String!) {
    setUserAvatar(avatarSmall: $avatarSmall, avatarFull: $avatarFull)
  }
`

export const removeUserAvatar = gql`
  mutation {
    removeUserAvatar
  }
`

/** The small photo of a greeting of the member's own, by the id of its link. */
export const thankYouGreetingPicture = gql`
  query ($linkId: Int!) {
    thankYouGreetingPicture(linkId: $linkId)
  }
`

/**
 * Both renditions of that photo, for a duplicate of the greeting: the large one is the member's,
 * the small one where no large one is filed.
 */
export const thankYouGreetingPictureRenditions = gql`
  query ($linkId: Int!) {
    small: thankYouGreetingPicture(linkId: $linkId)
    large: thankYouGreetingPicture(linkId: $linkId, large: true)
  }
`

/** The photo sent with a transfer, by the id of the member's own row of it. */
export const transactionPicture = gql`
  query ($transactionId: Int!) {
    transactionPicture(transactionId: $transactionId)
  }
`
