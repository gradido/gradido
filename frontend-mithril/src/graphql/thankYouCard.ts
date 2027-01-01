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

/** The card a till scanned: whether it pays, and the label printed on it (on SUCCESS only). */
export const thankYouCardPaymentTarget = gql`
  query ($code: String!) {
    thankYouCardPaymentTarget(code: $code) {
      status
      cardLabel
    }
  }
`

export const createThankYouCardPayment = gql`
  mutation ($code: String!, $amount: GradidoUnit!, $memo: String!) {
    createThankYouCardPayment(code: $code, amount: $amount, memo: $memo) {
      id
    }
  }
`

export const confirmThankYouCardPayment = gql`
  mutation ($paymentId: Int!, $pin: String!) {
    confirmThankYouCardPayment(paymentId: $paymentId, pin: $pin) {
      status
      attemptsLeft
      payerName
    }
  }
`
