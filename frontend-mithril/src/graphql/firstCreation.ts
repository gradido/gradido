// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

const STATUS = `
  state
  eligible
  message
  entries {
    memo
  }
  skippedBefore
  referrerAlias
  functionTestsEnabled
  testRunsLeft
  isFirstCreationSigner
`

/** Where the member stands with the first creation: its window and the settings menu read it. */
export const firstCreationStatus = gql`
  query {
    firstCreationStatus {
      ${STATUS}
    }
  }
`

// The keys and the member's own words: the server puts the beginning of each sentence in front.
export const submitFirstCreation = gql`
  mutation ($entries: [FirstCreationEntryInput!]!) {
    submitFirstCreation(entries: $entries) {
      ${STATUS}
    }
  }
`

export const skipFirstCreation = gql`
  mutation {
    skipFirstCreation
  }
`

// creation is off for the account from now on; only the support switches it on again
export const declareProjectAccount = gql`
  mutation {
    declareProjectAccount
  }
`

// and this asks the support to switch it on
export const requestCreationRight = gql`
  mutation {
    requestCreationRight
  }
`

/** Lets an admin meet the window of the first creation again, with or without its booking. */
export const startFirstCreationTest = gql`
  mutation ($withBooking: Boolean!) {
    startFirstCreationTest(withBooking: $withBooking)
  }
`
