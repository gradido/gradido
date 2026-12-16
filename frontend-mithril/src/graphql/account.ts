// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// What somebody not signed in asks of the server: an account, a password, a confirmation.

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

export const queryOptIn = gql`
  query ($optIn: String!) {
    queryOptIn(optIn: $optIn)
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
  mutation ($hideAmountGDD: Boolean, $hideAmountGDT: Boolean, $locale: String) {
    updateUserInfos(hideAmountGDD: $hideAmountGDD, hideAmountGDT: $hideAmountGDT, language: $locale)
  }
`

export const resendConfirmationEmail = gql`
  mutation {
    resendConfirmationEmail
  }
`
