// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

/**
 * The member's limits and cards. No settings are the card function switched off: they come with
 * the PIN and go with it.
 */
export const thankYouCard = gql`
  query {
    thankYouCardSettings {
      maxPerPayment
      maxPerDay
    }
    thankYouCards {
      id
      code
      label
      blockedAt
    }
  }
`

export const setThankYouCardSettings = gql`
  mutation ($pin: String!, $maxPerPayment: GradidoUnit!, $maxPerDay: GradidoUnit!) {
    setThankYouCardSettings(pin: $pin, maxPerPayment: $maxPerPayment, maxPerDay: $maxPerDay) {
      updatedAt
    }
  }
`

export const setThankYouCardLimits = gql`
  mutation ($maxPerPayment: GradidoUnit!, $maxPerDay: GradidoUnit!) {
    setThankYouCardLimits(maxPerPayment: $maxPerPayment, maxPerDay: $maxPerDay) {
      updatedAt
    }
  }
`

export const deleteThankYouCardSettings = gql`
  mutation {
    deleteThankYouCardSettings
  }
`

export const createThankYouCard = gql`
  mutation ($label: String!) {
    createThankYouCard(label: $label) {
      id
    }
  }
`

export const blockThankYouCard = gql`
  mutation ($cardId: Int!) {
    blockThankYouCard(cardId: $cardId) {
      id
    }
  }
`

export const unblockThankYouCard = gql`
  mutation ($cardId: Int!) {
    unblockThankYouCard(cardId: $cardId) {
      id
    }
  }
`
