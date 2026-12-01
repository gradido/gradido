// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// The member's balance alone, without the bookings it is read off. The transactions page (step
// 11) has it in its list's answer.
export const balance = gql`
  query {
    balance {
      balance
      balanceGDT
    }
  }
`

/** The number of the community's members, for the tile on the overview. */
export const communityStatistics = gql`
  query {
    communityStatistics {
      totalUsers
    }
  }
`
