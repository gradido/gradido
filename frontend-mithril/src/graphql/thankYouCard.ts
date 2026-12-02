// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// shortcut: only what the settings menu reads of the two; the card's page (step 9) asks more of
// these same documents
export const thankYouCardSettings = gql`
  query {
    thankYouCardSettings {
      updatedAt
    }
  }
`

export const thankYouCards = gql`
  query {
    thankYouCards {
      id
      blockedAt
    }
  }
`
