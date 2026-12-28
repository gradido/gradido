// AI-GENERATED — not an architecture reference
import { ApolloServerTestClient, cleanDB, testEnvironment } from '@test/helpers'
import {
  AppDatabase,
  dbInsertUserRoles,
  dbUpdateHomeCommunity,
  dbUpdateUserRoleSupportDuty,
  dbUserUpdateFields,
  drizzleDb,
  EventType,
  eventsTable,
  User,
} from 'database'
import { eq } from 'drizzle-orm'
import { gql } from 'graphql-tag'
import { verifyAuthToken } from '@/apis/gms/GmsClient'
import { CONFIG } from '@/config'
import { RoleNames } from '@/graphql/enum/RoleNames'
import { writeHomeCommunityEntry } from '@/seeds/community'
import { userFactory } from '@/seeds/factory/user'
import { login } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { peterLustig } from '@/seeds/users/peter-lustig'

/**
 * The whole way through the server and against a database: Peter, an administrator, looks at the
 * matching of Bibi, and Bob, who handles support requests, with her leave. The single rules are in
 * MemberMatchingResolver.test.ts.
 */
jest.mock('@/apis/gms/GmsClient', () => ({
  __esModule: true,
  ...jest.requireActual('@/apis/gms/GmsClient'),
  verifyAuthToken: jest.fn(),
}))
CONFIG.DLT_ACTIVE = false

const adminOpenMemberMatching = gql`
  mutation ($gradidoID: String!) {
    adminOpenMemberMatching(gradidoID: $gradidoID) {
      alias
      access {
        url
        token
      }
      entries {
        uuid
      }
    }
  }
`

let mutate: ApolloServerTestClient['mutate']
let db: AppDatabase
let bibi: User
let bob: User
let peter: User

const openAs = async (email: string, member: User) => {
  await mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })
  return mutate({
    mutation: adminOpenMemberMatching,
    variables: { gradidoID: member.gradidoID.toString() },
  })
}
const supportOpenMemberMatching = gql`
  mutation ($supportTicketId: Int!) {
    supportOpenMemberMatching(supportTicketId: $supportTicketId) {
      gradidoID
      alias
      access {
        token
      }
    }
  }
`
const createSupportTicket = gql`
  mutation ($text: String!, $matchingVisible: Boolean!) {
    createSupportTicket(text: $text, matchingVisible: $matchingVisible) {
      id
      matchingVisible
    }
  }
`
const setMatchingVisible = gql`
  mutation ($supportTicketId: Int!, $matchingVisible: Boolean!) {
    setSupportTicketMatchingVisible(
      supportTicketId: $supportTicketId
      matchingVisible: $matchingVisible
    )
  }
`
const openWithAs = async (email: string, supportTicketId: number) => {
  await mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })
  return mutate({ mutation: supportOpenMemberMatching, variables: { supportTicketId } })
}
const views = () =>
  drizzleDb()
    .select()
    .from(eventsTable)
    .where(eq(eventsTable.type, EventType.ADMIN_USER_MATCHING_VIEW))

beforeAll(async () => {
  const testEnv = await testEnvironment()
  mutate = testEnv.mutate
  db = testEnv.db
  await cleanDB()
  await writeHomeCommunityEntry()
  await dbUpdateHomeCommunity({ gmsApiKey: 'gms-test-key' })
  bibi = await userFactory(testEnv, bibiBloxberg)
  bob = await userFactory(testEnv, bobBaumeister)
  peter = await userFactory(testEnv, peterLustig)
  await dbUserUpdateFields(bibi.id, {
    gmsAllowed: true,
    location: { type: 'Point', coordinates: [9.7, 49.28] },
  })
  CONFIG.GMS_ACTIVE = true
  CONFIG.MATCHING_ACTIVE = true
  CONFIG.GMS_DASHBOARD_URL = 'https://gms.example.org'
})

beforeEach(() => {
  ;(verifyAuthToken as jest.Mock).mockReset().mockResolvedValue('key of bibi')
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('adminOpenMemberMatching', () => {
  it('refuses a moderator, and leaves no event', async () => {
    await dbInsertUserRoles([{ userId: bob.id, role: RoleNames.MODERATOR }])
    await dbUpdateUserRoleSupportDuty(bob.id, true)

    const { errors } = await openAs('bob@baumeister.de', bibi)

    expect(errors?.[0].message).toBe('401 Unauthorized')
    expect(verifyAuthToken).not.toHaveBeenCalled()
    expect(await views()).toEqual([])
  })

  it('opens the matching of a member on the map to an administrator, and leaves an event', async () => {
    const { data, errors } = await openAs('peter@lustig.de', bibi)

    expect(errors).toBeUndefined()
    expect(data.adminOpenMemberMatching).toMatchObject({
      alias: bibi.alias,
      access: { token: 'key of bibi' },
      entries: [],
    })
    expect(await views()).toEqual([
      expect.objectContaining({ affectedUserId: bibi.id, actingUserId: peter.id }),
    ])
  })

  it('refuses a member who is not on the map', async () => {
    const { errors } = await openAs('peter@lustig.de', bob)

    expect(errors?.[0].message).toBe('MEMBER_MATCHING_NOT_AVAILABLE')
  })
})

describe('supportOpenMemberMatching', () => {
  it('opens to a moderator of the support what the member ticked, until they take it back', async () => {
    await mutate({
      mutation: login,
      variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
    })
    const filed = await mutate({
      mutation: createSupportTicket,
      variables: { text: 'Warum findet mich niemand?', matchingVisible: true },
    })
    expect(filed.data.createSupportTicket.matchingVisible).toBe(true)
    const supportTicketId = filed.data.createSupportTicket.id
    const before = (await views()).length

    const { data, errors } = await openWithAs('bob@baumeister.de', supportTicketId)
    expect(errors).toBeUndefined()
    expect(data.supportOpenMemberMatching).toMatchObject({
      gradidoID: bibi.gradidoID.toString(),
      alias: bibi.alias,
      access: { token: 'key of bibi' },
    })
    expect((await views()).slice(before)).toEqual([
      expect.objectContaining({ affectedUserId: bibi.id, actingUserId: bob.id }),
    ])

    await mutate({
      mutation: login,
      variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' },
    })
    await mutate({
      mutation: setMatchingVisible,
      variables: { supportTicketId, matchingVisible: false },
    })
    const refused = await openWithAs('bob@baumeister.de', supportTicketId)
    expect(refused.errors?.[0].message).toBe('MEMBER_MATCHING_NOT_AVAILABLE')
  })

  it('refuses a member without the right of the support', async () => {
    const { errors } = await openWithAs('bibi@bloxberg.de', 1)
    expect(errors?.[0].message).toBe('401 Unauthorized')
  })
})
