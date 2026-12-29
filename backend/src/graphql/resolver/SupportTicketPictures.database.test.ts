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
import { sendAddedSupportTicketMessageEmail } from 'core'
import {
  AppDatabase,
  drizzleDb,
  supportTicketImagesTable,
  supportTicketMessagesTable,
  supportTicketsTable,
} from 'database'
import { gql } from 'graphql-tag'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { login } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { peterLustig } from '@/seeds/users/peter-lustig'

// A picture in a support request, the whole way through the schema: bibi asks, peter answers as
// the moderation, bob is another member. Who may see which picture is held in the query's own
// test (supportTicketImages.test.ts), the check of a picture in ChatResolver.test.ts.

// No mail leaves; what the one to the member says of a picture is core's.
jest.mock('core', () => ({
  __esModule: true,
  ...jest.requireActual('core'),
  sendNewSupportTicketEmail: jest.fn(async () => ({ accepted: ['watched'] })),
  sendAddedSupportTicketMessageEmail: jest.fn(async () => ({ accepted: ['watched'] })),
}))

const logErrorLogger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.server.LogError`)
const PICTURE = { data: TEST_PICTURE_BASE64, width: 640, height: 480 }
const NO_PICTURE = { ...PICTURE, data: Buffer.from('not an image').toString('base64') }
// the size is the one the server's decoder found, not the one that came with it
const NAMED = { imageUuid: expect.any(String), ...TEST_PICTURE_SIZE }

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']

const image = 'image { imageUuid width height }'
const createSupportTicket = gql`
  mutation ($text: String!, $image: ChatImageInput) {
    createSupportTicket(text: $text, image: $image) { id ${image} }
  }
`
const createSupportTicketMessage = gql`
  mutation ($supportTicketId: Int!, $message: String!, $image: ChatImageInput) {
    createSupportTicketMessage(supportTicketId: $supportTicketId, message: $message, image: $image) {
      id message ${image}
    }
  }
`
const adminCreateSupportTicketMessage = gql`
  mutation (
    $supportTicketId: Int!
    $message: String!
    $type: SupportTicketMessageType!
    $image: ChatImageInput
  ) {
    adminCreateSupportTicketMessage(
      supportTicketId: $supportTicketId
      message: $message
      type: $type
      close: false
      image: $image
    ) {
      id message ${image}
    }
  }
`
const listSupportTickets = gql`
  query { listSupportTickets(currentPage: 1, pageSize: 25) { tickets { id ${image} } } }
`
const listSupportTicketMessages = gql`
  query ($supportTicketId: Int!) {
    listSupportTicketMessages(supportTicketId: $supportTicketId) { message ${image} }
  }
`
const adminListSupportTicketMessages = gql`
  query ($supportTicketId: Int!) {
    adminListSupportTicketMessages(supportTicketId: $supportTicketId) { message ${image} }
  }
`
const supportTicketImage = gql`
  query ($imageUuid: String!) {
    supportTicketImage(imageUuid: $imageUuid)
  }
`
const adminSupportTicketImage = gql`
  query ($imageUuid: String!) {
    adminSupportTicketImage(imageUuid: $imageUuid)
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

beforeAll(async () => {
  const testEnv = await testEnvironment(logErrorLogger)
  mutate = testEnv.mutate
  query = testEnv.query
  await cleanDB()
  await userFactoryDrizzle(bibiBloxberg)
  await userFactoryDrizzle(bobBaumeister)
  await userFactoryDrizzle(peterLustig) // an administrator
})

beforeEach(async () => {
  await drizzleDb().delete(supportTicketImagesTable)
  await drizzleDb().delete(supportTicketMessagesTable)
  await drizzleDb().delete(supportTicketsTable)
  await loginAs('bibi@bloxberg.de')
})

afterAll(async () => {
  await cleanDB()
  await AppDatabase.getInstance().destroy()
})

describe('a picture in a support request', () => {
  it('goes both ways: with the request, with the answer without a word, and with the reply', async () => {
    const request = await sent(createSupportTicket, { text: 'Was sehe ich hier?', image: PICTURE })
    expect(request.image).toEqual(NAMED)
    expect((await read(listSupportTickets)).tickets).toEqual([request])
    const supportTicketId = request.id
    expect(await read(supportTicketImage, request.image)).toBe(TEST_PICTURE_BASE64)

    await loginAs('peter@lustig.de')
    expect(await read(adminSupportTicketImage, request.image)).toBe(TEST_PICTURE_BASE64)
    const answer = await sent(adminCreateSupportTicketMessage, {
      supportTicketId,
      message: '',
      type: 'DIALOG',
      image: PICTURE,
    })
    expect(answer).toMatchObject({ message: '', image: NAMED })
    expect(sendAddedSupportTicketMessageEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'bibi@bloxberg.de', message: '', hasImage: true }),
    )

    await loginAs('bibi@bloxberg.de')
    const reply = await sent(createSupportTicketMessage, {
      supportTicketId,
      message: 'So sieht es jetzt aus',
      image: PICTURE,
    })
    const thread = await read(listSupportTicketMessages, { supportTicketId })
    expect(thread.map((message: any) => message.image).reverse()).toEqual([
      answer.image,
      reply.image,
    ])
    expect(await read(supportTicketImage, answer.image)).toBe(TEST_PICTURE_BASE64)
  })

  it('stays with the moderation in a note, and with the member before another one', async () => {
    const request = await sent(createSupportTicket, { text: 'Was sehe ich hier?', image: PICTURE })
    await loginAs('peter@lustig.de')
    const note = await sent(adminCreateSupportTicketMessage, {
      supportTicketId: request.id,
      message: 'Nur für uns',
      type: 'MODERATOR',
      image: PICTURE,
    })
    const seen = await read(adminListSupportTicketMessages, { supportTicketId: request.id })
    expect(seen).toEqual([{ message: 'Nur für uns', image: note.image }])
    expect(await read(adminSupportTicketImage, note.image)).toBe(TEST_PICTURE_BASE64)

    await loginAs('bibi@bloxberg.de')
    expect(await read(supportTicketImage, note.image)).toBeNull()
    await loginAs('bob@baumeister.de')
    expect(await read(supportTicketImage, request.image)).toBeNull()
    const { errors } = await query({ query: adminSupportTicketImage, variables: request.image })
    expect(errors?.[0].message).toBe('401 Unauthorized')
  })

  it('files nothing where the picture is refused, and no message without words and picture', async () => {
    const refused = await mutate({
      mutation: createSupportTicket,
      variables: { text: 'Was sehe ich hier?', image: NO_PICTURE },
    })
    expect(refused.errors?.[0].message).toBe('CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG')
    expect(await read(listSupportTickets)).toEqual({ tickets: [] })

    const { id: supportTicketId } = await sent(createSupportTicket, { text: 'Was sehe ich hier?' })
    const empty = await mutate({
      mutation: createSupportTicketMessage,
      variables: { supportTicketId, message: ' ' },
    })
    expect(empty.errors?.[0].message).toBe('SUPPORT_TICKET_INVALID')
    const unread = await mutate({
      mutation: createSupportTicketMessage,
      variables: { supportTicketId, message: '', image: NO_PICTURE },
    })
    expect(unread.errors?.[0].message).toBe('CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG')
    expect(await read(listSupportTicketMessages, { supportTicketId })).toEqual([])
    expect(await drizzleDb().select().from(supportTicketImagesTable)).toEqual([])
  })

  it('leaves nothing of a picture in the log', async () => {
    clearLogs()
    const request = await sent(createSupportTicket, { text: 'Was sehe ich hier?', image: PICTURE })
    await read(supportTicketImage, request.image)
    await mutate({
      mutation: createSupportTicketMessage,
      variables: { supportTicketId: request.id + 1000, message: '', image: PICTURE },
    })
    const lines: string[] = []
    const stdout = jest.spyOn(process.stdout, 'write').mockImplementation((line) => {
      lines.push(String(line))
      return true
    })
    printLogs()
    stdout.mockRestore()
    // the refusal is logged, so there is a log to look at
    expect(lines.join('')).toContain('SUPPORT_TICKET_NOT_FOUND')
    expect(lines.join('')).not.toContain(TEST_PICTURE_BASE64.slice(0, 40))
  })
})
