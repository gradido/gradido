// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// The member signed in, as `data/Member.schema.ts` reads them: asked the same way by the
// sign-in and by a page loaded anew.
// ⛔ Not the address (`emailContact`): at the sign-in the server knows the member but not yet
// their role, and refuses the field to every role but a signed-in one -- the whole sign-in
// fails. Who needs it asks `verifyLogin` for it apart, as the old wallet does.
const member = gql`
  fragment member on User {
    gradidoID
    communityUuid
    alias
    firstName
    lastName
    language
    role
    createdAt
    emailChecked
    klickTipp {
      newsletterState
    }
    avatar
    avatarVisibleToMembers
    creationAllowed
    firstCreationStatus
    aliasSettled
    eventMatchingArrival
    firstCreationEligible
    transfersInChat
    gmsAllowed
    gmsPublishLocation
    humhubAllowed
    userLocation
    hideAmountGDD
    hideAmountGDT
    liteToken
  }
`

export const verifyLogin = gql`
  query {
    verifyLogin {
      ...member
    }
  }
  ${member}
`

/** The address of the member signed in, which `member` above cannot ask for. */
export const ownEmail = gql`
  query {
    verifyLogin {
      emailContact {
        email
      }
    }
  }
`

/** The member's picture in the size of the print, as JPEG in base64. */
export const avatarFull = gql`
  query {
    avatarFull
  }
`

export const login = gql`
  mutation ($email: String!, $password: String!, $project: String, $keepSignedIn: Boolean) {
    login(email: $email, password: $password, project: $project, keepSignedIn: $keepSignedIn) {
      ...member
    }
  }
  ${member}
`

export const logout = gql`
  mutation ($liteToken: String) {
    logout(liteToken: $liteToken)
  }
`

export const startLiteSession = gql`
  mutation {
    startLiteSession
  }
`
