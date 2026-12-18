// AI-GENERATED — not an architecture reference
import gql from 'graphql-tag'

export const creationGroup = gql`
  fragment creationGroup on CreationGroup {
    id
    tag
    name
  }
`

/**
 * What the group field of a support request offers: every group, and the one it starts with,
 * the member's last choice (null for none).
 */
export const creationGroupChoice = gql`
  query {
    creationGroups {
      ...creationGroup
    }
    suggestedCreationGroup {
      ...creationGroup
    }
  }
  ${creationGroup}
`
