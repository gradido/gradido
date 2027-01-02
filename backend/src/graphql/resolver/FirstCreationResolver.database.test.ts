// AI-GENERATED — not an architecture reference
// The first creation through Apollo against the database, with the real filing, thread, booking,
// events and lock; only the model and the mails are faked. Every branch is decided in the unit
// tests (interactions/firstCreation/*.test.ts), the queries are tested in database.
// Each test has its own member, so that none relies on what another left.
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironment } from '@test/helpers'
import { sendAddedContributionMessageEmail, sendContributionConfirmedEmail } from 'core'
import {
  AppDatabase,
  creationFactory,
  DbUser,
  dbFindContributionById,
  dbFindLatestEventForAffectedUser,
  dbFindUserById,
  dbSelectContributionMessagesPage,
  dbSelectFirstCreationEntriesByUserId,
  dbSetFirstCreationSignerUserId,
  EventType,
  RoleNames,
} from 'database'
import { GraphQLError } from 'graphql'
import { Order } from 'shared'
import { AnthropicClient } from '@/apis/anthropic/AnthropicClient'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { login, startFirstCreationTest, submitFirstCreation } from '@/seeds/graphql/mutations'
import { firstCreationStatus, verifyLoginFirstLoginWindows } from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { garrickOllivander } from '@/seeds/users/garrick-ollivander'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '@/seeds/users/raeuber-hotzenplotz'

jest.mock('core', () => ({
  __esModule: true,
  ...jest.requireActual('core'),
  sendAddedContributionMessageEmail: jest.fn(),
  sendContributionConfirmedEmail: jest.fn(),
}))
jest.mock('@/apis/anthropic/AnthropicClient', () => {
  const firstCreationLines = jest.fn()
  return { AnthropicClient: { getInstance: () => ({ firstCreationLines }) } }
})
const firstCreationLines = (
  AnthropicClient.getInstance() as unknown as { firstCreationLines: jest.Mock }
).firstCreationLines
const addedMessageMail = sendAddedContributionMessageEmail as jest.Mock
const confirmedMail = sendContributionConfirmedEmail as jest.Mock

const REVIEW = 'Deine Einträge schaut sich noch ein Mensch an. Du hörst von uns.'
const answer = (lines: string[], suspicious = false, reason = '') => ({
  success: true,
  value: { answer: { lines, suspicious, reason }, model: 'claude-test' },
})

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let peter: DbUser

/** Signs in and hands back where the login says the member's first creation stands. */
const signInAs = async (email?: string): Promise<string | null> => {
  resetToken()
  const { data, errors } = await mutate({
    mutation: login,
    variables: { email, password: 'Aa12345_' },
  })
  expect(errors).toBeUndefined()
  return data.login.firstCreationStatus
}
const submit = (entries: object[]) =>
  mutate({ mutation: submitFirstCreation, variables: { entries } })
const contributionsOf = async ({ id }: DbUser) =>
  Promise.all(
    (await dbSelectFirstCreationEntriesByUserId(id)).map((entry) =>
      dbFindContributionById(entry.id),
    ),
  )
const messagesOn = async (contributionId: number) =>
  (
    await dbSelectContributionMessagesPage(
      contributionId,
      ['DIALOG', 'MODERATOR'],
      1,
      10,
      Order.ASC,
    )
  )[0]

beforeAll(async () => {
  ;({ mutate, query } = await testEnvironment())
  await cleanDB()
  peter = await userFactoryDrizzle(peterLustig)
  await dbSetFirstCreationSignerUserId(peter.id)
})

afterAll(async () => {
  await cleanDB()
  await AppDatabase.getInstance().destroy()
})

beforeEach(() => {
  addedMessageMail.mockReset()
  confirmedMail.mockReset()
  firstCreationLines.mockReset()
})

describe('FirstCreationResolver against the database', () => {
  it('files, thanks and books the bundle in the name of the signer', async () => {
    const bibi = await userFactoryDrizzle({ ...bibiBloxberg, referrerId: peter.id })
    firstCreationLines.mockResolvedValue(answer(['für den Kuchen', 'für das Kochen']))
    expect(await signInAs(bibi.emailContact.email)).toBeNull()
    const windows = await query({ query: verifyLoginFirstLoginWindows })
    expect(windows.data.verifyLogin.firstCreationEligible).toBe(true)

    const { data, errors } = await submit([
      { catalogKey: 'helpedParish', text: 'Ich habe Kuchen fürs Gemeindefest gebacken' },
      { catalogKey: 'helpedNeighbourhood', text: 'Ich habe für die Nachbarskinder gekocht' },
      { catalogKey: 'retiree' },
    ])

    expect(errors).toBeUndefined()
    expect(data.submitFirstCreation).toMatchObject({
      state: 'DONE',
      eligible: false,
      message: expect.stringContaining('für den Kuchen, für das Kochen'),
      referrerAlias: peter.alias,
      entries: [
        { memo: 'Ich habe Kuchen fürs Gemeindefest gebacken', confirmed: true },
        { memo: 'Ich habe für die Nachbarskinder gekocht', confirmed: true },
        { memo: 'Ich bin Rentnerin / Rentner.', confirmed: true },
      ],
    })
    const contributions = await contributionsOf(bibi)
    expect(contributions.map((contribution) => contribution?.amount.toString())).toEqual([
      '33.34',
      '33.33',
      '33.33',
    ])
    for (const contribution of contributions) {
      expect(contribution).toMatchObject({
        type: 'USER',
        status: 'CONFIRMED',
        confirmedBy: peter.id,
        transactionId: expect.any(Number),
      })
    }
    expect(await messagesOn(contributions[0]!.id)).toMatchObject([
      {
        userId: peter.id,
        type: 'DIALOG',
        isModerator: true,
        message: data.submitFirstCreation.message,
        aiModel: 'claude-test',
      },
    ])
    expect(addedMessageMail).toHaveBeenCalledTimes(1)
    expect(addedMessageMail.mock.calls[0][0]).toMatchObject({ answerable: false })
    expect(confirmedMail).toHaveBeenCalledTimes(3)
    expect(
      await dbFindLatestEventForAffectedUser(EventType.FIRST_CREATION_DONE, bibi.id),
    ).not.toBeNull()

    // settled: the next login says so, and a second save is refused
    expect(await signInAs(bibi.emailContact.email)).toBe('DONE')
    expect((await submit([{ catalogKey: 'retiree' }])).errors).toEqual([
      new GraphQLError('FIRST_CREATION_NOT_ELIGIBLE: ALREADY_STARTED'),
    ])
  })

  it('leaves a suspicion open, with a note to the member and one for the moderation', async () => {
    const raeuber = await userFactoryDrizzle(raeuberHotzenplotz)
    firstCreationLines.mockResolvedValue(answer(['für etwas'], true, 'Gewaltverherrlichung'))
    await signInAs(raeuber.emailContact.email)

    const { data, errors } = await submit([
      { catalogKey: 'helpedAtHome', text: 'Ich habe etwas Schlimmes getan' },
    ])

    expect(errors).toBeUndefined()
    expect(data.submitFirstCreation).toMatchObject({
      state: 'IN_REVIEW',
      message: REVIEW,
      entries: [{ confirmed: false, status: 'IN_PROGRESS' }],
    })
    const [contribution] = await contributionsOf(raeuber)
    expect(contribution).toMatchObject({ status: 'IN_PROGRESS', confirmedAt: null })
    expect(await messagesOn(contribution!.id)).toMatchObject([
      { type: 'DIALOG', message: REVIEW, aiModel: null },
      {
        type: 'MODERATOR',
        message: expect.stringContaining('Gewaltverherrlichung'),
        aiModel: 'claude-test',
      },
    ])
    expect(confirmedMail).not.toHaveBeenCalled()
  })

  it('refuses a second save while the first is still with the model', async () => {
    const bob = await userFactoryDrizzle(bobBaumeister)
    const { promise: answered, resolve: release } = Promise.withResolvers<unknown>()
    const { promise: asked, resolve: modelAsked } = Promise.withResolvers<void>()
    firstCreationLines.mockImplementationOnce(() => {
      modelAsked()
      return answered
    })
    await signInAs(bob.emailContact.email)
    const entries = [{ catalogKey: 'helpedAtHome', text: 'Ich habe etwas gebaut' }]

    const first = submit(entries)
    // until the first request holds the lock and sits in the model call, or ended without it
    await Promise.race([asked, first])
    expect(firstCreationLines).toHaveBeenCalledTimes(1)
    expect((await submit(entries)).errors).toEqual([
      new GraphQLError('FIRST_CREATION_ALREADY_RUNNING'),
    ])

    release(answer(['für das Gebaute']))
    expect((await first).data.submitFirstCreation.state).toBe('DONE')
    expect(await contributionsOf(bob)).toHaveLength(1)
  })

  it('reopens the window of an administrator who has created, and books nothing', async () => {
    const tessa = await userFactoryDrizzle({
      ...bobBaumeister,
      alias: 'TessaT',
      email: 'tessa@testerin.de',
      role: RoleNames.ADMIN,
    })
    await creationFactory({
      email: 'tessa@testerin.de',
      amount: 500,
      memo: 'Im Garten der Nachbarin geholfen',
      contributionDate: new Date().toISOString(),
      confirmed: true,
    })
    firstCreationLines.mockResolvedValue(answer(['für die Hilfe']))
    await signInAs(tessa.emailContact.email)

    const before = await query({ query: firstCreationStatus })
    expect(before.data.firstCreationStatus).toMatchObject({
      state: 'HAS_CREATED',
      eligible: false,
      testRunsLeft: 5,
      isFirstCreationSigner: false,
    })
    expect((await dbFindUserById(tessa.id))?.firstCreationStatus).toBe('HAS_CREATED')

    const started = await mutate({
      mutation: startFirstCreationTest,
      variables: { withBooking: false },
    })
    expect(started.errors).toBeUndefined()
    const { data } = await submit([{ catalogKey: 'helpedAtHome', text: 'Ich habe geholfen' }])
    expect(data.submitFirstCreation.state).toBe('DONE_UNBOOKED')
    expect(await contributionsOf(tessa)).toMatchObject([
      { status: 'IN_PROGRESS', confirmedAt: null },
    ])
    expect(addedMessageMail.mock.calls[0][0]).toMatchObject({ answerable: true })
  })

  it('refuses the function test to a moderator', async () => {
    const moderator = await userFactoryDrizzle({
      ...bobBaumeister,
      alias: 'ModeratorM',
      email: 'moderator@gradido.net',
      role: RoleNames.MODERATOR,
    })
    await signInAs(moderator.emailContact.email)

    const { errors } = await mutate({
      mutation: startFirstCreationTest,
      variables: { withBooking: true },
    })

    expect(errors).toEqual([new GraphQLError('401 Unauthorized')])
  })

  it('refuses a member whose address stayed unconfirmed past the grace period', async () => {
    const garrick = await userFactoryDrizzle({ ...garrickOllivander, password: true })
    await signInAs(garrick.emailContact.email)

    const status = await query({ query: firstCreationStatus })
    expect(status.errors).toEqual([new GraphQLError('401 Unauthorized')])
    expect((await submit([{ catalogKey: 'retiree' }])).errors).toEqual([
      new GraphQLError('401 Unauthorized'),
    ])
    expect(await contributionsOf(garrick)).toHaveLength(0)
  })
})
