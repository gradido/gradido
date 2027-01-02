// AI-GENERATED — not an architecture reference
import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { ApolloServerTestClient, cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import {
  AppDatabase,
  contributionImagesTable,
  contributionMessagesTable,
  DbUser,
  dbInsertCreationGroup,
  dbUserUpdateField,
  drizzleDb,
  supportTicketImagesTable,
  supportTicketMessagesTable,
  supportTicketsTable,
  userContactsTable,
} from 'database'
import { eq } from 'drizzle-orm'
import { gql } from 'graphql-tag'
import { OptInType, Uuid } from 'shared'
import { encode } from '@/auth/JWT'
import { CONFIG } from '@/config'
import { writeHomeCommunityEntry } from '@/seeds/community'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import {
  cancelEmailChange,
  createContribution,
  login,
  requestEmailChange,
} from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'

// The wallet's read-only routes against the GraphQL queries the old wallet asks for the same: one
// member, one database, the two answers side by side. What each answer is made of is decided once,
// in the functions both call; this holds that the route hands it on whole and in the same words.

CONFIG.DLT_ACTIVE = false

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let server: Server
let origin: string
let bibi: DbUser
let peter: DbUser
let ticketId: number
let gardenId: number

const group = 'id tag name'
const message = `id message createdAt type userAlias userAvatarColorIndex userGradidoID userCommunityUuid userAvatarUpdatedAt`
const image = 'image { imageUuid width height }'
const FILE_LINK_SENT = 'https://www.swisstransfer.com/d/0c7b6c1e-5b0a-4d53-9d0e-2f1f5e4b3a21'
const contribution = `id amount memo creationGroups { tag name } contributionDate contributionStatus updatedBy`

const rest = async (path: string, member = bibi) => {
  const answer = await fetch(`${origin}/api${path}`, {
    headers: { authorization: `Bearer ${encode(member.gradidoId)}` },
  })
  expect(answer.status).toBe(200)
  expect(answer.headers.get('token')).toBeNull()
  return answer.json()
}

const graphql = async (document: string) => {
  const answer = await query({ query: gql(document) })
  expect(answer.errors).toBeUndefined()
  return answer.data
}

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  ;({ mutate, query, db } = testEnv)
  server = await listenOnFreePort(testEnv.app)
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  await cleanDB()
  peter = await userFactoryDrizzle(peterLustig)
  bibi = await userFactoryDrizzle(bibiBloxberg)
  const garden = await dbInsertCreationGroup({ tag: 'garden', name: 'Garten' })
  if (!garden.success) {
    throw garden.error
  }
  gardenId = garden.value
  await mutate({ mutation: login, variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' } })
  const filed = await mutate({
    mutation: createContribution,
    variables: {
      amount: '40',
      memo: 'Beete im Gemeinschaftsgarten gejätet',
      contributionDate: new Date().toString(),
      creationGroupIds: [gardenId],
      fileLink: FILE_LINK_SENT,
    },
  })
  expect(filed.errors).toBeUndefined()
  const contributionId = filed.data.createContribution.id
  const [{ insertId: contributionMessageId }] = await drizzleDb()
    .insert(contributionMessagesTable)
    .values({
      contributionId,
      userId: peter.id,
      message: 'Welche Beete?',
      type: 'DIALOG',
      isModerator: true,
    })
  await drizzleDb()
    .insert(contributionImagesTable)
    .values(
      [
        { contributionMessageId, width: 800, height: 600 },
        { width: 320, height: 240 },
      ].map((of) => ({
        ...of,
        contributionId,
        imageUuid: Uuid.v4(),
        image: Buffer.from('a picture'),
        mimeType: 'image/jpeg',
      })),
    )
  const [ticket] = await drizzleDb()
    .insert(supportTicketsTable)
    .values({ userId: bibi.id, text: 'Wie lege ich eine Gruppe an?' })
    .$returningId()
  ticketId = ticket.id
  const [answer] = await drizzleDb()
    .insert(supportTicketMessagesTable)
    .values({
      supportTicketId: ticketId,
      userId: peter.id,
      message: 'So.',
      type: 'DIALOG',
      isModerator: true,
    })
    .$returningId()
  await drizzleDb()
    .insert(supportTicketImagesTable)
    .values({
      imageUuid: Uuid.v4(),
      supportTicketId: ticketId,
      supportTicketMessageId: answer.id,
      width: 640,
      height: 480,
      image: Buffer.from('a picture'),
      mimeType: 'image/jpeg',
    })
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe('the routes the wallet only reads answer as the GraphQL queries', () => {
  it('the own contributions, with the groups of their filter', async () => {
    const { listContributions, myContributionCreationGroups } = await graphql(`{
      myContributionCreationGroups { ${group} }
      listContributions(pagination: { currentPage: 1, pageSize: 25, order: DESC }) {
        contributionCount
        contributionList {
          ${contribution} messagesCount messages { ${message} ${image} } moderatorId
          createdAt ${image} fileLink
        }
      }
    }`)
    expect(listContributions.contributionCount).toBe(1)
    expect(listContributions.contributionList[0].messages).toEqual([
      expect.objectContaining({ image: expect.objectContaining({ width: 800, height: 600 }) }),
    ])
    expect(listContributions.contributionList[0]).toMatchObject({
      image: { width: 320, height: 240 },
      fileLink: FILE_LINK_SENT,
    })
    expect(await rest('/contributions/own?currentPage=1&pageSize=25&withGroups=true')).toEqual({
      count: listContributions.contributionCount,
      contributions: listContributions.contributionList,
      groups: myContributionCreationGroups,
    })
  })

  it("the community's contributions, filtered by group, with the groups of their filter", async () => {
    const { listAllContributions, communityCreationGroups } = await graphql(`{
      communityCreationGroups { ${group} }
      listAllContributions(
        pagination: { currentPage: 1, pageSize: 25, order: DESC }
        filter: { creationGroupId: ${gardenId} }
      ) { contributionCount windowMonths contributionList { ${contribution} } }
    }`)
    expect(listAllContributions.contributionCount).toBe(1)
    expect(
      await rest(
        `/contributions/community?currentPage=1&pageSize=25&creationGroupId=${gardenId}&withGroups=true`,
      ),
    ).toEqual({
      count: listAllContributions.contributionCount,
      windowMonths: listAllContributions.windowMonths,
      contributions: listAllContributions.contributionList,
      groups: communityCreationGroups,
    })
  })

  it('the count of what waits for the answer', async () => {
    const { countContributionsInProgress } = await graphql('{ countContributionsInProgress }')
    expect(await rest('/contributions/in-progress-count')).toEqual({
      count: countContributionsInProgress,
    })
  })

  it('the form of a new contribution', async () => {
    const answer = await graphql(`{
      openCreations { year month amount }
      creationGroups { ${group} }
      suggestedCreationGroup { ${group} }
    }`)
    expect(answer.suggestedCreationGroup).toMatchObject({ tag: 'garden' })
    expect(await rest('/contribution-form?timezoneOffset=0')).toEqual(answer)
    expect(await rest('/open-creations?timezoneOffset=0')).toEqual(answer.openCreations)
    expect(await rest('/creation-group-choice')).toEqual({
      creationGroups: answer.creationGroups,
      suggestedCreationGroup: answer.suggestedCreationGroup,
    })
  })

  it("the community's facts", async () => {
    const { creationGroups, searchAdminUsers } = await graphql(`{
      creationGroups { ${group} }
      searchAdminUsers(pageSize: 100, currentPage: 1, order: ASC) {
        userList { alias role visibleCreationGroups seesAllCreationGroups seesUntagged }
      }
    }`)
    expect(searchAdminUsers.userList).toHaveLength(1)
    expect(await rest('/community-facts')).toEqual({
      creationGroups,
      staff: searchAdminUsers.userList,
    })
  })

  it('the communities Gradido can be sent to, to a guest as well', async () => {
    await writeHomeCommunityEntry()
    const { reachableCommunities } = await graphql(
      '{ reachableCommunities { foreign uuid name description url } }',
    )
    expect(reachableCommunities).toHaveLength(1)
    const answer = await fetch(`${origin}/api/reachable-communities`)
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual(reachableCommunities)
  })

  it("the community's accounts: its own, not deleted", async () => {
    const { communityStatistics } = await graphql('{ communityStatistics { totalUsers } }')
    expect(communityStatistics.totalUsers).toBe(2)
    expect(await rest('/community-statistics')).toEqual(communityStatistics)
  })

  it('the account: its address, the change of it under way, the changes of the user name', async () => {
    const accountSettings = async () => {
      const { verifyLogin, pendingEmailChange, aliasStatus } = await graphql(`{
        verifyLogin { emailContact { email } }
        pendingEmailChange { email resendAllowedAt }
        aliasStatus { changesLeft nextChangeAt ownAliases }
      }`)
      return { email: verifyLogin.emailContact.email, pendingEmailChange, aliasStatus }
    }
    const before = await accountSettings()
    expect(before).toMatchObject({ email: 'bibi@bloxberg.de', pendingEmailChange: null })
    expect(await rest('/account-settings')).toEqual(before)
    const asked = await mutate({
      mutation: requestEmailChange,
      variables: { email: 'bibi@garten.de', password: 'Aa12345_' },
    })
    expect(asked.errors).toBeUndefined()
    const underWay = await accountSettings()
    expect(underWay.pendingEmailChange).toMatchObject({ email: 'bibi@garten.de' })
    expect(await rest('/account-settings')).toEqual(underWay)
    await mutate({ mutation: cancelEmailChange })
  })

  it('the own requests and the thread of one', async () => {
    const { listSupportTickets, listSupportTicketMessages } = await graphql(`{
      listSupportTickets(currentPage: 1, pageSize: 25) {
        count
        tickets { id text status creationGroupTag creationGroupName createdAt matchingVisible ${image} }
      }
      listSupportTicketMessages(supportTicketId: ${ticketId}) { ${message} ${image} }
    }`)
    expect(listSupportTicketMessages).toEqual([
      expect.objectContaining({ image: expect.objectContaining({ width: 640, height: 480 }) }),
    ])
    expect(listSupportTickets.tickets[0].image).toBeNull()
    expect(await rest('/support-tickets?currentPage=1&pageSize=25')).toEqual(listSupportTickets)
    expect(await rest(`/support-tickets/${ticketId}/messages`)).toEqual(listSupportTicketMessages)
    // another member's request answers no message
    expect(await rest(`/support-tickets/${ticketId}/messages`, peter)).toEqual([])
  })

  it('refuses a project account what is open to create, as Forbidden', async () => {
    await dbUserUpdateField(bibi.id, 'creationAllowed', false)
    try {
      const answer = await fetch(`${origin}/api/open-creations?timezoneOffset=0`, {
        headers: { authorization: `Bearer ${encode(bibi.gradidoId)}` },
      })
      expect(answer.status).toBe(403)
    } finally {
      await dbUserUpdateField(bibi.id, 'creationAllowed', true)
    }
  })
})

describe('the link of a mail to set a password answers as the GraphQL query, signed in or not', () => {
  const optIn = async (code: string) => {
    const [graphQL, answer] = await Promise.all([
      query({
        query: gql`query ($optIn: String!) { queryOptIn(optIn: $optIn) }`,
        variables: { optIn: code },
      }),
      fetch(`${origin}/api/opt-in/${code}`),
    ])
    return { graphQL, status: answer.status, body: await answer.text() }
  }

  it('takes a code that still sets a password', async () => {
    // a mail to set a new password just sent
    await drizzleDb()
      .update(userContactsTable)
      .set({
        emailVerificationCode: 4711n,
        emailOptInTypeId: OptInType.EMAIL_OPT_IN_RESET_PASSWORD,
        updatedAt: new Date(),
      })
      .where(eq(userContactsTable.userId, bibi.id))
    const { graphQL, status, body } = await optIn('4711')
    expect(graphQL.data).toEqual({ queryOptIn: true })
    expect(status).toBe(200)
    expect(JSON.parse(body)).toEqual({ valid: true })
  })

  it('refuses a code nobody has, with the text of the GraphQL error', async () => {
    const { graphQL, status, body } = await optIn('123')
    expect(graphQL.errors?.[0].message).toBeDefined()
    expect(status).toBe(404)
    expect(body).toBe(graphQL.errors?.[0].message)
  })
})
