// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

export const searchUsersCounts = gql`
  query ($query: String!) {
    searchUsersCounts(query: $query) {
      all
      activated
      unconfirmed
      deleted
      foreign
    }
  }
`
