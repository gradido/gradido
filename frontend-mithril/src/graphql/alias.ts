// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

// the name the system built becomes the member's own
export const adoptAlias = gql`
  mutation {
    adoptAlias
  }
`

export const checkUsername = gql`
  query ($username: String!) {
    checkUsername(username: $username)
  }
`

export const updateAlias = gql`
  mutation ($alias: String!) {
    updateUserInfos(alias: $alias)
  }
`
