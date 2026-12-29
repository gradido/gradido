// AI-GENERATED — not an architecture reference
import {
  ApolloServerTestClient,
  cleanDB,
  resetToken,
  TEST_PICTURE_BASE64,
  TEST_PICTURE_SIZE,
  testEnvironment,
} from '@test/helpers'
import { clearLogs, getLogger, printLogs } from 'config-schema/test/testSetup'
import { sendAddedContributionMessageEmail } from 'core'
import {
  AppDatabase,
  contributionImagesTable,
  contributionMessagesTable,
  contributionsTable,
  dbInsertUserRoles,
  drizzleDb,
  RoleNames,
} from 'database'
import { gql } from 'graphql-tag'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { createContribution, login, updateContribution } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '@/seeds/users/raeuber-hotzenplotz'

// The picture and the link to files of a contribution, and a picture in its thread, the whole way
// through the schema: bibi files it,
// peter answers as the moderation, bob is another member, raeuber moderates another group. Who may
// see which picture is held in the query's own test (contributionImages.test.ts), the check
// of a picture in ChatResolver.test.ts.

// No mail leaves; what the one to the member says of a picture is core's.
jest.mock('core', () => ({
  __esModule: true,
  ...jest.requireActual('core'),
  sendAddedContributionMessageEmail: jest.fn(async () => ({ accepted: ['watched'] })),
}))

const logErrorLogger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.server.LogError`)
const PICTURE = { data: TEST_PICTURE_BASE64, width: 640, height: 480 }
const NO_PICTURE = { ...PICTURE, data: Buffer.from('not an image').toString('base64') }
// the size is the one the server's decoder found, not the one that came with it
const NAMED = { imageUuid: expect.any(String), ...TEST_PICTURE_SIZE }

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let contributionId: number

const image = 'image { imageUuid width height }'
const createContributionMessage = gql`
  mutation ($contributionId: Int!, $message: String!, $image: ChatImageInput) {
    createContributionMessage(contributionId: $contributionId, message: $message, image: $image) {
      id message ${image}
    }
  }
`
const adminCreateContributionMessage = gql`
  mutation (
    $contributionId: Int!
    $message: String!
    $messageType: ContributionMessageType
    $image: ChatImageInput
  ) {
    adminCreateContributionMessage(
      contributionId: $contributionId
      message: $message
      messageType: $messageType
      image: $image
    ) {
      id message ${image}
    }
  }
`
const listContributions = gql`
  query {
    listContributions(pagination: { currentPage: 1, pageSize: 25, order: DESC }) {
      contributionList { id memo fileLink ${image} messages { message ${image} } }
    }
  }
`
const listAllContributions = gql`
  query {
    listAllContributions(pagination: { currentPage: 1, pageSize: 25, order: DESC }) {
      contributionList { id fileLink ${image} }
    }
  }
`
const contribution = gql`
  query ($id: Int!) {
    contribution(id: $id) { fileLink ${image} }
  }
`
const adminListContributionMessages = gql`
  query ($contributionId: Int!) {
    adminListContributionMessages(contributionId: $contributionId) {
      messages { message ${image} }
    }
  }
`
const adminListContributions = gql`
  query {
    adminListContributions(paginated: { currentPage: 1, pageSize: 25, order: DESC }) {
      contributionList { id fileLink ${image} messages { message ${image} } }
    }
  }
`
const contributionImage = gql`
  query ($imageUuid: String!) {
    contributionImage(imageUuid: $imageUuid)
  }
`
const adminContributionImage = gql`
  query ($imageUuid: String!) {
    adminContributionImage(imageUuid: $imageUuid)
  }
`

const loginAs = async (email: string): Promise<void> => {
  resetToken()
  const { errors } = await mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })
  expect(errors).toBeUndefined()
}

const sent = async (mutation: any, variables: object): Promise<any> => {
  const { data, errors } = await mutate({ mutation, variables })
  expect(errors).toBeUndefined()
  return Object.values(data)[0]
}
const read = async (document: any, variables: object = {}): Promise<any> => {
  const { data, errors }: any = await query({ query: document, variables })
  expect(errors).toBeUndefined()
  return Object.values(data)[0]
}
const own = async () => (await read(listContributions)).contributionList[0]
const ownThread = async () => (await own()).messages
const filed = {
  amount: '40',
  memo: 'Beete im Gemeinschaftsgarten gejätet',
  contributionDate: new Date().toString(),
}
const FILE_LINK = 'https://www.swisstransfer.com/d/0c7b6c1e-5b0a-4d53-9d0e-2f1f5e4b3a21'

beforeAll(async () => {
  const testEnv = await testEnvironment(logErrorLogger)
  mutate = testEnv.mutate
  query = testEnv.query
  await cleanDB()
  await userFactoryDrizzle(bibiBloxberg)
  await userFactoryDrizzle(bobBaumeister)
  await userFactoryDrizzle(peterLustig) // an administrator
  const raeuber = await userFactoryDrizzle(raeuberHotzenplotz)
  await dbInsertUserRoles([
    {
      userId: raeuber.id,
      role: RoleNames.MODERATOR,
      visibleCreationGroups: JSON.stringify(['firefighter']),
    },
  ])
})

beforeEach(async () => {
  await drizzleDb().delete(contributionImagesTable)
  await drizzleDb().delete(contributionMessagesTable)
  await drizzleDb().delete(contributionsTable)
  await loginAs('bibi@bloxberg.de')
  contributionId = (await sent(createContribution, filed)).id
})

afterAll(async () => {
  await cleanDB()
  await AppDatabase.getInstance().destroy()
})

describe('the picture and the link to files of a contribution', () => {
  const attach = async () => {
    await sent(updateContribution, {
      ...filed,
      contributionId,
      fileLink: FILE_LINK,
      image: PICTURE,
    })
    return own()
  }

  it('is filed with it: for the member and the moderation, and no message of the thread', async () => {
    const { id } = await sent(createContribution, { ...filed, fileLink: FILE_LINK, image: PICTURE })
    const listed = (await read(listContributions)).contributionList.find(
      (one: any) => one.id === id,
    )
    expect(listed).toEqual({
      id,
      memo: filed.memo,
      fileLink: FILE_LINK,
      image: NAMED,
      messages: [],
    })
    expect(await read(contributionImage, listed.image)).toBe(TEST_PICTURE_BASE64)

    await loginAs('peter@lustig.de')
    const attached = { fileLink: FILE_LINK, image: listed.image }
    expect(await read(contribution, { id })).toEqual(attached)
    expect((await read(adminListContributions)).contributionList).toContainEqual({
      id,
      ...attached,
      messages: [],
    })
    expect(await read(adminContributionImage, listed.image)).toBe(TEST_PICTURE_BASE64)
  })

  it('stays out of the list the community reads, and out of reach of another member', async () => {
    const { image: named } = await attach()
    await loginAs('bob@baumeister.de')
    expect((await read(listAllContributions)).contributionList).toEqual([
      { id: contributionId, fileLink: null, image: null },
    ])
    expect(await read(contributionImage, named)).toBeNull()
    await loginAs('raeuber@hotzenplotz.de')
    expect(await read(adminContributionImage, named)).toBeNull()
  })

  it('comes with a change, stays with one that does not name it, and goes with null', async () => {
    const change = (more: object) => sent(updateContribution, { ...filed, contributionId, ...more })
    const attached = await attach()
    expect(attached).toMatchObject({ fileLink: FILE_LINK, image: NAMED })

    await change({ memo: 'Beete gejätet und gegossen' })
    expect(await own()).toMatchObject({
      memo: 'Beete gejätet und gegossen',
      fileLink: FILE_LINK,
      image: attached.image,
    })
    await change({ memo: 'Beete gejätet und gegossen', image: PICTURE })
    const replaced = await own()
    expect(replaced.image).toEqual(NAMED)
    expect(replaced.image).not.toEqual(attached.image)
    expect(await read(contributionImage, attached.image)).toBeNull()

    await change({ memo: 'Beete gejätet und gegossen', image: null, fileLink: null })
    expect(await own()).toMatchObject({ fileLink: null, image: null })
    expect(await drizzleDb().select().from(contributionImagesTable)).toEqual([])
  })

  it('files nothing where the picture is refused or the link is none', async () => {
    const before = await own()
    for (const [refused, message] of [
      [{ image: NO_PICTURE }, 'CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG'],
      [{ fileLink: 'javascript:alert(1)' }, 'Argument Validation Error'],
      [{ fileLink: `https://example.org/${'a'.repeat(500)}` }, 'Argument Validation Error'],
    ] as const) {
      const variables = { ...filed, ...refused }
      const created = await mutate({ mutation: createContribution, variables })
      expect(created.errors?.[0].message).toBe(message)
      const changed = await mutate({
        mutation: updateContribution,
        variables: { ...variables, contributionId },
      })
      expect(changed.errors?.[0].message).toBe(message)
    }
    expect((await read(listContributions)).contributionList).toEqual([before])
  })
})

describe('a picture in the thread of a contribution', () => {
  it("goes both ways: with the member's message, and with an answer without a word", async () => {
    const message = await sent(createContributionMessage, {
      contributionId,
      message: 'So sieht es jetzt aus',
      image: PICTURE,
    })
    expect(message.image).toEqual(NAMED)
    expect(await read(contributionImage, message.image)).toBe(TEST_PICTURE_BASE64)

    await loginAs('peter@lustig.de')
    expect(await read(adminContributionImage, message.image)).toBe(TEST_PICTURE_BASE64)
    const answer = await sent(adminCreateContributionMessage, {
      contributionId,
      message: '',
      image: PICTURE,
    })
    expect(answer).toMatchObject({ message: '', image: NAMED })
    expect(sendAddedContributionMessageEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'bibi@bloxberg.de', message: '', hasImage: true }),
    )

    await loginAs('bibi@bloxberg.de')
    expect((await ownThread()).map((shown: any) => shown.image)).toEqual(
      expect.arrayContaining([message.image, answer.image]),
    )
    expect(await read(contributionImage, answer.image)).toBe(TEST_PICTURE_BASE64)
  })

  it('stays with the moderation in a note, and with the member before another one', async () => {
    const message = await sent(createContributionMessage, {
      contributionId,
      message: 'So sieht es jetzt aus',
      image: PICTURE,
    })
    await loginAs('peter@lustig.de')
    const note = await sent(adminCreateContributionMessage, {
      contributionId,
      message: 'Nur für uns',
      messageType: 'MODERATOR',
      image: PICTURE,
    })
    const { messages } = await read(adminListContributionMessages, { contributionId })
    expect(messages).toContainEqual({ message: 'Nur für uns', image: note.image })
    const [listed] = (await read(adminListContributions)).contributionList
    // the note's picture is the note's: the contribution itself has none
    expect(listed.image).toBeNull()
    expect(listed.messages).toContainEqual({ message: 'Nur für uns', image: note.image })
    expect(await read(adminContributionImage, note.image)).toBe(TEST_PICTURE_BASE64)

    await loginAs('bibi@bloxberg.de')
    expect(await ownThread()).toEqual([{ message: message.message, image: message.image }])
    expect(await read(contributionImage, note.image)).toBeNull()
    await loginAs('bob@baumeister.de')
    expect(await read(contributionImage, message.image)).toBeNull()
    const { errors } = await query({
      query: adminContributionImage,
      variables: message.image,
    })
    expect(errors?.[0].message).toBe('401 Unauthorized')
  })

  it('is not there for a moderator of another group', async () => {
    const message = await sent(createContributionMessage, {
      contributionId,
      message: '',
      image: PICTURE,
    })
    await loginAs('raeuber@hotzenplotz.de')
    expect(await read(adminContributionImage, message.image)).toBeNull()
  })

  it('files no message where the picture is refused, nor for a contribution of another', async () => {
    const refused = await mutate({
      mutation: createContributionMessage,
      variables: { contributionId, message: 'Mit Bild', image: NO_PICTURE },
    })
    expect(refused.errors?.[0].message).toBe('CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG')

    await loginAs('bob@baumeister.de')
    clearLogs()
    const foreign = await mutate({
      mutation: createContributionMessage,
      variables: { contributionId, message: '', image: PICTURE },
    })
    expect(foreign.errors).toHaveLength(1)
    expect(await drizzleDb().select().from(contributionMessagesTable)).toEqual([])
    expect(await drizzleDb().select().from(contributionImagesTable)).toEqual([])

    const lines: string[] = []
    const stdout = jest.spyOn(process.stdout, 'write').mockImplementation((line) => {
      lines.push(String(line))
      return true
    })
    printLogs()
    stdout.mockRestore()
    // the refusal is logged, so there is a log to look at
    expect(lines.join('')).toContain('missing right ADMIN_CREATE_CONTRIBUTION_MESSAGE')
    expect(lines.join('')).not.toContain(TEST_PICTURE_BASE64.slice(0, 40))
  })
})
