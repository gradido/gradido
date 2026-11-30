// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// The member's bookings, and with them the balance, which the server reads off the last one.
// shortcut: one row and only the balance; the rows and their pages come with the transactions
// page (step 11), which asks this same document
// TODO: either update transactionList or reuse the result or use other methode which only load the balance,
// because transactionList loads the transactions every time, even when not asked for it
export const transactionList = gql`
  query {
    transactionList(pageSize: 1) {
      balance {
        balance
        balanceGDT
      }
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
