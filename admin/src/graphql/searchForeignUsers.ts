// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

export const searchForeignUsers = gql`
  query ($query: String!, $currentPage: Int!, $pageSize: Int!, $order: Order!) {
    searchForeignUsers(
      query: $query
      currentPage: $currentPage
      pageSize: $pageSize
      order: $order
    ) {
      userCount
      userList {
        userId
        gradidoID
        communityUuid
        communityName
        alias
        firstName
        lastName
        createdAt
        deletedAt
      }
    }
  }
`
