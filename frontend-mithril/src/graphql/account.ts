// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// What is asked of an account: to be made, its password, its address, and what its member sets.

export const createUser = gql`
  mutation (
    $firstName: String!
    $lastName: String!
    $email: String!
    $language: String!
    $redeemCode: String
    $redeemCodeCommunityUuid: String
    $project: String
    $referrerAlias: String
    $guarantorCode: String
    $password: String
  ) {
    createUser(
      email: $email
      firstName: $firstName
      lastName: $lastName
      language: $language
      redeemCode: $redeemCode
      redeemCodeCommunityUuid: $redeemCodeCommunityUuid
      project: $project
      referrerAlias: $referrerAlias
      guarantorCode: $guarantorCode
      password: $password
    )
  }
`

export const forgotPassword = gql`
  mutation ($email: String!) {
    forgotPassword(email: $email)
  }
`

export const setPassword = gql`
  mutation ($code: String!, $password: String!) {
    setPassword(code: $code, password: $password)
  }
`

export const confirmEmail = gql`
  mutation ($code: String!) {
    confirmEmail(code: $code)
  }
`

export const confirmEmailChange = gql`
  mutation ($code: String!) {
    confirmEmailChange(code: $code)
  }
`

export const revokeEmailChange = gql`
  mutation ($vetoCode: String!) {
    revokeEmailChange(vetoCode: $vetoCode)
  }
`

export const authenticateHumhubAutoLogin = gql`
  mutation ($project: String!) {
    authenticateHumhubAutoLogin(project: $project)
  }
`

// the mutation updates only the attributes given
export const updateUserInfos = gql`
  mutation (
    $firstName: String
    $lastName: String
    $locale: String
    $password: String
    $passwordNew: String
    $hideAmountGDD: Boolean
    $hideAmountGDT: Boolean
    $humhubAllowed: Boolean
    $avatarVisibleToMembers: Boolean
    $transfersInChat: Boolean
  ) {
    updateUserInfos(
      firstName: $firstName
      lastName: $lastName
      language: $locale
      password: $password
      passwordNew: $passwordNew
      hideAmountGDD: $hideAmountGDD
      hideAmountGDT: $hideAmountGDT
      humhubAllowed: $humhubAllowed
      avatarVisibleToMembers: $avatarVisibleToMembers
      transfersInChat: $transfersInChat
    )
  }
`

// A new address takes effect once the link mailed to it is followed; until then it can be mailed
// again or taken back.
export const requestEmailChange = gql`
  mutation ($email: String!, $password: String!) {
    requestEmailChange(email: $email, password: $password) {
      email
    }
  }
`

export const resendEmailChange = gql`
  mutation {
    resendEmailChange {
      email
    }
  }
`

export const cancelEmailChange = gql`
  mutation {
    cancelEmailChange
  }
`

export const subscribeNewsletter = gql`
  mutation {
    subscribeNewsletter
  }
`

export const unsubscribeNewsletter = gql`
  mutation {
    unsubscribeNewsletter
  }
`

export const resendConfirmationEmail = gql`
  mutation {
    resendConfirmationEmail
  }
`
