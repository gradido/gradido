// AI-GENERATED — not an architecture reference
import { ContributionMessageType } from '@enum/ContributionMessageType'
import { ContributionStatus } from '@enum/ContributionStatus'
import { RoleNames } from '@enum/RoleNames'
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironment } from '@test/helpers'
import { sendAddedContributionMessageEmail, sendContributionConfirmedEmail } from 'core'
import {
  AppDatabase,
  creationFactory,
  Contribution as DbContribution,
  ContributionMessage as DbContributionMessage,
  Event as DbEvent,
  User as DbUser,
  UserContact as DbUserContact,
  dbInsertEvent,
  dbSelectUserRole,
  dbUpdateUserRoleVisibleCreationGroups,
  EventInsert,
  EventType,
} from 'database'
import { GraphQLError } from 'graphql'
import { getLogger as originalGetLogger } from 'log4js'
import { Mutex } from 'redis-semaphore'
import { FirstCreationStatus, GradidoUnit } from 'shared'
import { AnthropicClient } from '@/apis/anthropic/AnthropicClient'
import { CONFIG } from '@/config'
import { composeFirstCreationGreeting } from '@/data/FirstCreation.logic'
import { createUserContribution } from '@/graphql/resolver/util/createUserContribution'
import { userFactory } from '@/seeds/factory/user'
import {
  login,
  setFirstCreationSigner,
  skipFirstCreation,
  startFirstCreationTest,
  submitFirstCreation,
} from '@/seeds/graphql/mutations'
import {
  creaSettings,
  firstCreationStatus,
  verifyLoginFirstLoginWindows,
} from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { garrickOllivander } from '@/seeds/users/garrick-ollivander'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '@/seeds/users/raeuber-hotzenplotz'

// The whole process against a real database, with the model replaced by a hand: the
// contributions, the thread, the booking and the events are the existing paths and are
// asserted as such; only Crea's lines are canned, because the seam under test is what the
// interaction DOES with an answer, a raised hand and no answer at all.

jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendAddedContributionMessageEmail: jest.fn(),
    sendContributionConfirmedEmail: jest.fn(),
    sendEmailTranslated: jest.fn(),
  }
})

// The outcome events write a row of their own; one of them is made to fail once below.
jest.mock('database', () => {
  const actual = jest.requireActual('database')
  return { __esModule: true, ...actual, dbInsertEvent: jest.fn(actual.dbInsertEvent) }
})
// The filing core, so one entry of a bundle can be made to fail.
jest.mock('@/graphql/resolver/util/createUserContribution', () => {
  const actual = jest.requireActual('@/graphql/resolver/util/createUserContribution')
  return { ...actual, createUserContribution: jest.fn(actual.createUserContribution) }
})

// The client is a singleton behind a config gate; the tests need it present and mute. The
// spy is created INSIDE the factory (the factory runs while the imports above are still
// being resolved) and fetched back through the mocked module.
jest.mock('@/apis/anthropic/AnthropicClient', () => {
  const firstCreationLines = jest.fn()
  return { AnthropicClient: { getInstance: () => ({ firstCreationLines }) } }
})
const firstCreationLines = (
  AnthropicClient.getInstance() as unknown as { firstCreationLines: jest.Mock }
).firstCreationLines

const addedMessageMail = sendAddedContributionMessageEmail as jest.Mock
const insertEvent = dbInsertEvent as unknown as jest.Mock
const realInsertEvent = jest.requireActual('database').dbInsertEvent
// Every event goes through the same insert, so the failure is keyed to the type.
const failEventOnce = (type: EventType): void => {
  let failed = false
  insertEvent.mockImplementation(async (event: EventInsert) => {
    if (!failed && event.type === type) {
      failed = true
      throw new Error('event store down')
    }
    return realInsertEvent(event)
  })
}
const fileOne = createUserContribution as unknown as jest.Mock
const realFileOne = jest.requireActual(
  '@/graphql/resolver/util/createUserContribution',
).createUserContribution
const confirmedMail = sendContributionConfirmedEmail as jest.Mock

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let testEnv: {
  mutate: ApolloServerTestClient['mutate']
  query: ApolloServerTestClient['query']
  db: AppDatabase
}

let peter: DbUser
let bibi: DbUser
let bob: DbUser
let raeuber: DbUser

/** Signs in and hands back the login answer: it carries the member's first-creation state. */
const loginAs = async (email: string): Promise<{ firstCreationStatus: string | null }> => {
  resetToken()
  const { data, errors } = await mutate({
    mutation: login,
    variables: { email, password: 'Aa12345_' },
  })
  // A failed login leaves the token empty, and an empty token answers every guarded call
  // with `401 Unauthorized` - the very words some tests below assert.
  expect(errors).toBeUndefined()
  return data.login
}

const answer = (lines: string[], suspicious = false, reason = '') => ({
  success: true,
  value: { answer: { lines, suspicious, reason }, model: 'claude-test' },
})

/**
 * ⚠️ Whole sentences, because that is what the wallet sends since the box carries the
 * opening as an editable value: the server files what it is given. The second one keeps
 * nothing of its stem's opening on purpose — that freedom is the point of the change.
 */
const bundle = [
  {
    catalogKey: 'helpedParish',
    text: 'Ich habe in meiner Gemeinde mitgeholfen, indem ich Kuchen fürs Gemeindefest gebacken habe',
  },
  { catalogKey: 'helpedNeighbourhood', text: 'Ich habe für die Nachbarskinder gekocht' },
  { catalogKey: 'retiree' },
]

/** Where the member's first creation stands: the column on their row. */
const statusOf = async (user: DbUser) =>
  (await DbUser.findOneByOrFail({ id: user.id })).firstCreationStatus

const contributionsOf = (user: DbUser) =>
  DbContribution.find({ where: { userId: user.id }, order: { id: 'ASC' }, withDeleted: true })

/** The ids of the member's first-creation bundle: the rows that carry the mark. */
const bundleOf = async (user: DbUser) =>
  (await contributionsOf(user)).filter((c) => c.firstCreation).map((c) => c.id)

const messagesOn = (contributionId: number) =>
  DbContributionMessage.find({ where: { contributionId }, order: { id: 'ASC' } })

const eventsOf = (type: EventType, user: DbUser) =>
  DbEvent.find({ where: { type, affectedUserId: user.id } })

/**
 * Reopens a finished process the way startFirstCreationTest does: the state put to FORCED,
 * the previous bundle unmarked. By hand rather than through that mutation, because most
 * members reopened here are plain members who do not hold FUNCTION_TESTS — the mutation
 * itself is exercised further down.
 */
const reopen = async (user: DbUser, withBooking: boolean) => {
  await DbUser.update(
    { id: user.id },
    {
      firstCreationStatus: withBooking
        ? FirstCreationStatus.FORCED
        : FirstCreationStatus.FORCED_UNBOOKED,
    },
  )
  await DbContribution.update({ userId: user.id, firstCreation: true }, { firstCreation: false })
}

beforeAll(async () => {
  testEnv = await testEnvironment(originalGetLogger('apollo'))
  mutate = testEnv.mutate
  query = testEnv.query
  db = testEnv.db
  await cleanDB()
  peter = await userFactory(testEnv, peterLustig)
  bibi = await userFactory(testEnv, bibiBloxberg)
  bob = await userFactory(testEnv, { ...bobBaumeister, role: RoleNames.MODERATOR })
  raeuber = await userFactory(testEnv, raeuberHotzenplotz)
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

beforeEach(() => {
  addedMessageMail.mockClear()
  confirmedMail.mockClear()
  firstCreationLines.mockReset()
})

describe('FirstCreationResolver', () => {
  describe('before a signer is configured', () => {
    it('shows the member no window and refuses to save', async () => {
      await loginAs('bibi@bloxberg.de')
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus).toMatchObject({
        state: 'NONE',
        eligible: false,
        message: null,
        entries: [],
        // The function-test switch defaults ON and is a plain server setting, so every
        // caller learns it; the two fields behind it are for the key holders (L4).
        functionTestsEnabled: true,
        testRunsLeft: null,
        isFirstCreationSigner: null,
      })
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: bundle },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_NOT_ELIGIBLE: NO_SIGNER')])
      expect(await contributionsOf(bibi)).toHaveLength(0)
    })

    it('says so with the sign-in as well', async () => {
      await loginAs('bibi@bloxberg.de')
      const { data } = await query({ query: verifyLoginFirstLoginWindows })
      expect(data.verifyLogin.firstCreationEligible).toBe(false)
    })

    it('shows the admin no signer', async () => {
      await loginAs('peter@lustig.de')
      const { data } = await query({ query: creaSettings })
      expect(data.creaSettings.firstCreationSigner).toBeNull()
    })
  })

  describe('picking the signer', () => {
    it('is admin business - a moderator is refused', async () => {
      await loginAs('bob@baumeister.de')
      const { errors } = await mutate({
        mutation: setFirstCreationSigner,
        variables: { userId: peter.id },
      })
      expect(errors).toEqual([new GraphQLError('401 Unauthorized')])
    })

    it('refuses a plain member and a moderator with a group scope', async () => {
      await loginAs('peter@lustig.de')
      const member = await mutate({
        mutation: setFirstCreationSigner,
        variables: { userId: bibi.id },
      })
      expect(member.errors).toEqual([
        new GraphQLError('FIRST_CREATION_SIGNER_UNAVAILABLE: NOT_MODERATION'),
      ])
      const bobRole = await dbSelectUserRole(bob.id)
      expect(
        await dbUpdateUserRoleVisibleCreationGroups(bobRole!.id, JSON.stringify(['feuerwehr'])),
      ).toEqual({ success: true })
      const scoped = await mutate({
        mutation: setFirstCreationSigner,
        variables: { userId: bob.id },
      })
      expect(scoped.errors).toEqual([new GraphQLError('FIRST_CREATION_SIGNER_UNAVAILABLE: SCOPED')])
      await dbUpdateUserRoleVisibleCreationGroups(bobRole!.id, null)
      expect(
        await mutate({ mutation: setFirstCreationSigner, variables: { userId: 424242 } }),
      ).toEqual(
        expect.objectContaining({
          errors: [new GraphQLError('FIRST_CREATION_SIGNER_UNAVAILABLE: NOT_FOUND')],
        }),
      )
    })

    it('stores an admin and shows them on the settings', async () => {
      await loginAs('peter@lustig.de')
      const { data, errors } = await mutate({
        mutation: setFirstCreationSigner,
        variables: { userId: peter.id },
      })
      expect(errors).toBeUndefined()
      expect(data.setFirstCreationSigner).toMatchObject({
        userId: peter.id,
        firstName: 'Peter',
        role: 'ADMIN',
        eligible: true,
        reason: '',
      })
      const settings = await query({ query: creaSettings })
      expect(settings.data.creaSettings.firstCreationSigner).toMatchObject({
        userId: peter.id,
        eligible: true,
      })
    })
  })

  describe('with a signer, a member who never created', () => {
    it('sees the window and may skip it - the skip is an event, not a row', async () => {
      await loginAs('bibi@bloxberg.de')
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus).toMatchObject({
        state: 'NONE',
        eligible: true,
        // Never skipped: the project-account question (ES-012) is still to be asked.
        skippedBefore: false,
      })
      const skipped = await mutate({ mutation: skipFirstCreation })
      expect(skipped.data.skipFirstCreation).toBe(true)
      expect(await eventsOf(EventType.FIRST_CREATION_SKIP, bibi)).toHaveLength(1)
      expect(await statusOf(bibi)).toBeNull()
      const again = await query({ query: firstCreationStatus })
      expect(again.data.firstCreationStatus).toMatchObject({ eligible: true, skippedBefore: true })
    })

    it('says with the sign-in that the window opens', async () => {
      await loginAs('bibi@bloxberg.de')
      const { data } = await query({ query: verifyLoginFirstLoginWindows })
      expect(data.verifyLogin.firstCreationEligible).toBe(true)
    })

    it('writes no skip event for a member whose window is not open', async () => {
      // Peter is the signer and therefore not eligible; his skip must not count.
      await loginAs('peter@lustig.de')
      const skipped = await mutate({ mutation: skipFirstCreation })
      expect(skipped.data.skipFirstCreation).toBe(true)
      expect(await eventsOf(EventType.FIRST_CREATION_SKIP, peter)).toHaveLength(0)
    })

    it('refuses entries that cannot become sentences, before anything is filed', async () => {
      await loginAs('bibi@bloxberg.de')
      const cases: [object[], string][] = [
        [[], 'NO_ENTRIES'],
        [
          [{ catalogKey: 'somethingElse', text: 'x' }],
          'FIRST_CREATION_ENTRY_INVALID at 0: UNKNOWN_KEY',
        ],
        [
          [{ catalogKey: 'helpedAtHome', text: '  ' }],
          'FIRST_CREATION_ENTRY_INVALID at 0: TEXT_MISSING',
        ],
        [[{ catalogKey: 'retiree' }, { catalogKey: 'retiree' }], 'DUPLICATE_CHECK'],
      ]
      for (const [entries, detail] of cases) {
        const { errors } = await mutate({ mutation: submitFirstCreation, variables: { entries } })
        expect(errors).toEqual([new GraphQLError(`FIRST_CREATION_ENTRIES_INVALID: ${detail}`)])
      }
      expect(await contributionsOf(bibi)).toHaveLength(0)
      expect(firstCreationLines).not.toHaveBeenCalled()
    })

    it('outcome A: files, asks the model without the name, comments, confirms, thanks', async () => {
      firstCreationLines.mockResolvedValue(
        answer(['für den Kuchen zum Gemeindefest', 'für das Kochen für die Nachbarskinder']),
      )
      // Peter brought Bibi here: the window offers him as the one to thank (ZE-007).
      await DbUser.update({ id: bibi.id }, { referrerId: peter.id })
      // The login carries the state, and a member who has not started carries none.
      expect((await loginAs('bibi@bloxberg.de')).firstCreationStatus).toBeNull()
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: bundle },
      })
      expect(errors).toBeUndefined()

      // Only the two completed sentences reach the model, in the member's language; the
      // tick has its fixed line, and nothing about the person travels (E-012).
      expect(firstCreationLines).toHaveBeenCalledTimes(1)
      const [sentEntries, language] = firstCreationLines.mock.calls[0]
      expect(sentEntries.map((entry: { memo: string }) => entry.memo)).toEqual([
        'Ich habe in meiner Gemeinde mitgeholfen, indem ich Kuchen fürs Gemeindefest gebacken habe',
        'Ich habe für die Nachbarskinder gekocht',
      ])
      expect(language).toBe('de')
      expect(JSON.stringify(firstCreationLines.mock.calls[0])).not.toContain('Bibi')

      const expectedMessage = [
        composeFirstCreationGreeting('Bibi', 'de'),
        'Die Gemeinschaft dankt Dir — für den Kuchen zum Gemeindefest, für das Kochen für die Nachbarskinder. Und für Dein Lebenswerk: all die Jahre, in denen Du für andere da warst.',
        'Deine ersten 100 Gradido sind Dank für das, was Du längst getan hast.',
        'Schön, dass Du da bist.',
      ].join('\n')
      expect(data.submitFirstCreation).toMatchObject({
        state: FirstCreationStatus.DONE,
        eligible: false,
        message: expectedMessage,
        referrerAlias: peter.alias,
      })
      expect(data.submitFirstCreation.entries).toEqual([
        { memo: expect.stringContaining('Gemeindefest'), confirmed: true, status: 'CONFIRMED' },
        { memo: expect.stringContaining('Nachbarskinder'), confirmed: true, status: 'CONFIRMED' },
        { memo: 'Ich bin Rentnerin / Rentner.', confirmed: true, status: 'CONFIRMED' },
      ])

      // Three ordinary USER contributions, booked in the signer's name, 33,34 + 33,33 + 33,33.
      const contributions = await contributionsOf(bibi)
      expect(contributions).toHaveLength(3)
      expect(contributions.map((c) => c.amount.toString())).toEqual(['33.34', '33.33', '33.33'])
      for (const contribution of contributions) {
        expect(contribution).toMatchObject({
          contributionType: 'USER',
          contributionStatus: ContributionStatus.CONFIRMED,
          confirmedBy: peter.id,
        })
        expect(contribution.confirmedAt).not.toBeNull()
        expect(contribution.transactionId).not.toBeNull()
      }
      // ONE message, on the FIRST contribution, from the signer (ES-009).
      const messages = await messagesOn(contributions[0].id)
      expect(messages).toHaveLength(1)
      expect(messages[0]).toMatchObject({
        userId: peter.id,
        type: ContributionMessageType.DIALOG,
        isModerator: true,
        message: expectedMessage,
        // The lines are the model's, and the row says so.
        aiModel: 'claude-test',
      })
      expect(await messagesOn(contributions[1].id)).toHaveLength(0)
      // The one comment mail plus the normal confirmation mail per contribution.
      expect(addedMessageMail).toHaveBeenCalledTimes(1)
      expect(addedMessageMail.mock.calls[0][0]).toMatchObject({
        message: expectedMessage,
        language: 'de',
        // ⛔ WITHOUT the reply button. The comment leaves the contribution open and the
        // confirms below shut it seconds later — "answer directly at your contribution" is
        // true when this mail is sent and false when it is read (Bernd, 06.09.).
        answerable: false,
      })
      expect(confirmedMail).toHaveBeenCalledTimes(3)
      // The state, the mark and the event.
      expect(await statusOf(bibi)).toBe(FirstCreationStatus.DONE)
      expect(await bundleOf(bibi)).toEqual(contributions.map((c) => c.id))
      expect(await eventsOf(EventType.FIRST_CREATION_DONE, bibi)).toHaveLength(1)
      expect((await eventsOf(EventType.FIRST_CREATION_DONE, bibi))[0]).toMatchObject({
        actingUserId: peter.id,
        involvedContributionId: contributions[0].id,
      })
    })

    it('a second save is refused, and the status reads the ticks off the contributions', async () => {
      // The login now says where she stands: the wallet asks no status query for a member
      // whose process is settled.
      expect((await loginAs('bibi@bloxberg.de')).firstCreationStatus).toBe(FirstCreationStatus.DONE)
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: bundle },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_NOT_ELIGIBLE: ALREADY_STARTED')])
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus).toMatchObject({
        state: FirstCreationStatus.DONE,
        eligible: false,
      })
      expect(
        data.firstCreationStatus.entries.every((e: { confirmed: boolean }) => e.confirmed),
      ).toBe(true)
      expect(await contributionsOf(bibi)).toHaveLength(3)
    })
  })

  describe('the signer as a member', () => {
    it('cannot run their own first creation - the window stays shut', async () => {
      await loginAs('peter@lustig.de')
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus.eligible).toBe(false)
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'retiree' }] },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_NOT_ELIGIBLE: NO_SIGNER')])
      expect(await contributionsOf(peter)).toHaveLength(0)
    })
  })

  describe('outcome C', () => {
    it('suspicion: nothing is booked, the member reads the neutral note, the moderation the reason', async () => {
      firstCreationLines.mockResolvedValue(
        answer(['für etwas'], true, 'Gewaltverherrlichung in Eintrag 0'),
      )
      await loginAs('raeuber@hotzenplotz.de')
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [{ catalogKey: 'helpedAtHome', text: 'Ich habe etwas Schlimmes getan' }],
        },
      })
      expect(errors).toBeUndefined()
      const review = 'Deine Einträge schaut sich noch ein Mensch an. Du hörst von uns.'
      expect(data.submitFirstCreation).toMatchObject({
        state: FirstCreationStatus.IN_REVIEW,
        eligible: false,
        message: review,
        entries: [
          {
            memo: 'Ich habe etwas Schlimmes getan',
            confirmed: false,
            status: 'IN_PROGRESS',
          },
        ],
      })
      const [contribution] = await contributionsOf(raeuber)
      expect(contribution).toMatchObject({
        contributionStatus: ContributionStatus.IN_PROGRESS,
        confirmedAt: null,
      })
      expect(contribution.amount.toString()).toBe('100')
      const messages = await messagesOn(contribution.id)
      // The neutral note to the member is the house's; the reason in the internal note is
      // the model's, and only that row names it.
      expect(messages.map((m) => [m.type, m.message, m.aiModel])).toEqual([
        [ContributionMessageType.DIALOG, review, null],
        [
          ContributionMessageType.MODERATOR,
          'Crea hat bei der Erst-Schöpfung angehalten: Gewaltverherrlichung in Eintrag 0. Bitte prüfen und von Hand bestätigen, ändern oder ablehnen.',
          'claude-test',
        ],
      ])
      expect(addedMessageMail).toHaveBeenCalledTimes(1)
      // The third outcome, and the button stays here as well: the bundle waits for a human
      // and the member is meant to be able to write back to them (ES-018).
      expect(addedMessageMail.mock.calls[0][0]).toMatchObject({ answerable: true })
      expect(confirmedMail).not.toHaveBeenCalled()
      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
      expect(await bundleOf(raeuber)).toEqual([contribution.id])
      expect(await eventsOf(EventType.FIRST_CREATION_REVIEW, raeuber)).toHaveLength(1)
    })

    it('timeout: same path, no internal note', async () => {
      // The same member once more, reopened the way the function test will do it.
      await reopen(raeuber, true)
      firstCreationLines.mockResolvedValue({
        success: false,
        error: { reason: 'MODEL_TIMEOUT', message: 'FIRST_CREATION_MODEL_TIMEOUT' },
      })
      await loginAs('raeuber@hotzenplotz.de')
      const before = (await contributionsOf(raeuber)).length
      const { data } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [
            { catalogKey: 'supportedClub', text: 'Bäume gepflanzt habe' },
            { catalogKey: 'retiree' },
          ],
        },
      })
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.IN_REVIEW)
      const fresh = (await contributionsOf(raeuber)).slice(before)
      expect(fresh).toHaveLength(2)
      expect(fresh.map((c) => c.confirmedAt)).toEqual([null, null])
      expect(await messagesOn(fresh[0].id)).toHaveLength(1)
      expect(confirmedMail).not.toHaveBeenCalled()
      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
      // The bundle is the fresh one: the reopening took the mark off the earlier run.
      expect(await bundleOf(raeuber)).toEqual(fresh.map((c) => c.id))
    })

    /**
     * ⭐ Bernd, 07.09.: "Rentner" and "Kind" exclude each other, and a bundle carrying both
     * is NOT refused — it goes to a moderator, like a suspicion does.
     *
     * ⛔ The refusal would have been the easy build: `prepareEntries` already turns the same
     * tick twice away with `DUPLICATE_CHECK`, and the new rule would have fitted beside it in
     * three lines. It would also have ended the case at the member's screen with "das hat
     * nicht geklappt" and never let a human see it. The wallet stops the pair from being set
     * at all; this path is for every client that is not our wallet.
     */
    it('two ticks that exclude each other: to a moderator, and the model is never asked', async () => {
      await reopen(raeuber, true)
      await loginAs('raeuber@hotzenplotz.de')
      const before = (await contributionsOf(raeuber)).length
      const reviewsBefore = (await eventsOf(EventType.FIRST_CREATION_REVIEW, raeuber)).length
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [
            { catalogKey: 'retiree' },
            { catalogKey: 'child' },
            // ⚠️ A WRITTEN entry belongs in the bundle, and it is what makes the assertion
            // below mean anything: `askModel` skips the client of its own accord when a
            // bundle is nothing but ticks, so "the model was not asked" would have been
            // true here without the new rule at all.
            { catalogKey: 'helpedAtHome', text: 'Ich habe zu Hause mitgeholfen' },
          ],
        },
      })
      expect(errors).toBeUndefined()
      const review = 'Deine Einträge schaut sich noch ein Mensch an. Du hörst von uns.'
      expect(data.submitFirstCreation).toMatchObject({
        state: FirstCreationStatus.IN_REVIEW,
        message: review,
      })

      // ⛔ The assertion that places the rule BEFORE the model. Nobody waits half a minute
      // for an answer that will not be used — and it is what tells this branch apart from
      // the suspicion one, which reaches the same outcome through Crea.
      expect(firstCreationLines).not.toHaveBeenCalled()

      // Filed, so a moderator has something to look at, and open.
      const fresh = (await contributionsOf(raeuber)).slice(before)
      expect(fresh).toHaveLength(3)
      expect(fresh.map((c) => c.confirmedAt)).toEqual([null, null, null])
      expect(confirmedMail).not.toHaveBeenCalled()

      const messages = await messagesOn(fresh[0].id)
      expect(messages.map((m) => [m.type, m.message])).toEqual([
        [ContributionMessageType.DIALOG, review],
        [
          ContributionMessageType.MODERATOR,
          'Die Erst-Schöpfung wurde angehalten: es sind Häkchen gesetzt, die sich ausschließen — ' +
            'Ich bin Rentnerin / Rentner. Ich bin ein Kind. ' +
            'Bitte prüfen und von Hand bestätigen, ändern oder ablehnen.',
        ],
      ])
      // ⚠️ And it does NOT say "Crea hat ... angehalten": Crea was never asked, and a note
      // that put it on Crea would send a moderator through reasoning that does not exist.
      expect(messages[1].message).not.toContain('Crea')

      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
      expect(await bundleOf(raeuber)).toEqual(fresh.map((c) => c.id))
      expect(await eventsOf(EventType.FIRST_CREATION_REVIEW, raeuber)).toHaveLength(
        reviewsBefore + 1,
      )
    })

    /**
     * The other half: ONE of the two ticks is not the contradiction, and the bundle goes on
     * past the new rule to the model. Without this, "both are stopped" would also hold for a
     * rule that stopped every tick.
     *
     * ⚠️ It ends in IN_REVIEW rather than DONE, and that is deliberate: the healing tests
     * further down stage a SUBMITTED row on Raeuber's contributions and need them OPEN --
     * their own comment says so. A run to DONE here leaves them confirmed, and healing then
     * reads "all confirmed" and answers DONE. Measured the hard way, in the CI.
     */
    it('one of the two ticks alone is nothing to stop', async () => {
      await reopen(raeuber, true)
      firstCreationLines.mockResolvedValue({
        success: false,
        error: { reason: 'MODEL_TIMEOUT', message: 'FIRST_CREATION_MODEL_TIMEOUT' },
      })
      await loginAs('raeuber@hotzenplotz.de')
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [
            { catalogKey: 'child' },
            { catalogKey: 'helpedAtHome', text: 'Ich habe zu Hause mitgeholfen' },
          ],
        },
      })
      expect(errors).toBeUndefined()
      // ⛔ The assertion that carries this test: the model was ASKED, so the new rule did not
      // fire on a single tick. Where it lands afterwards is the model's business, not ours.
      expect(firstCreationLines).toHaveBeenCalledTimes(1)
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.IN_REVIEW)
    })
  })

  describe('reopened by the function test (FORCED)', () => {
    it('outcome B: without booking, the thread and the mail come, the confirms do not', async () => {
      await reopen(bibi, false)
      firstCreationLines.mockResolvedValue(answer(['für die Pizzakartons']))
      await loginAs('bibi@bloxberg.de')
      const before = (await contributionsOf(bibi)).length
      const status = await query({ query: firstCreationStatus })
      expect(status.data.firstCreationStatus).toMatchObject({
        state: FirstCreationStatus.FORCED_UNBOOKED,
        eligible: true,
        // A window about to reopen shows nothing of the run before it.
        entries: [],
        message: null,
      })
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [{ catalogKey: 'helpedAtHome', text: 'die Pizzakartons getragen hab' }],
        },
      })
      expect(errors).toBeUndefined()
      expect(data.submitFirstCreation).toMatchObject({
        state: FirstCreationStatus.DONE_UNBOOKED,
        entries: [{ memo: expect.stringContaining('Pizzakartons'), confirmed: false }],
      })
      expect(data.submitFirstCreation.message).toContain('für die Pizzakartons.')
      const contributions = await contributionsOf(bibi)
      expect(contributions).toHaveLength(before + 1)
      const fresh = contributions[contributions.length - 1]
      expect(fresh).toMatchObject({
        contributionStatus: ContributionStatus.IN_PROGRESS,
        confirmedAt: null,
      })
      expect(fresh.amount.toString()).toBe('100')
      expect(await messagesOn(fresh.id)).toHaveLength(1)
      expect(addedMessageMail).toHaveBeenCalledTimes(1)
      // ⛔ And here the button STAYS. Nothing is confirmed in this variant, the
      // contribution sits open in the admin (ES-016), and answering is exactly what it is
      // there for. The mail is not switched globally — it is switched per outcome.
      expect(addedMessageMail.mock.calls[0][0]).toMatchObject({ answerable: true })
      expect(confirmedMail).not.toHaveBeenCalled()
      // The state moved on, and the bundle is the fresh one alone.
      expect(await statusOf(bibi)).toBe(FirstCreationStatus.DONE_UNBOOKED)
      expect(await bundleOf(bibi)).toEqual([fresh.id])
      expect(await eventsOf(EventType.FIRST_CREATION_UNBOOKED, bibi)).toHaveLength(1)
    })

    it('splits seven entries into 14,32 + six times 14,28 and books all seven', async () => {
      await reopen(bibi, true)
      firstCreationLines.mockResolvedValue(
        answer(Array.from({ length: 7 }, (_, i) => `für Ding ${i}`)),
      )
      await loginAs('bibi@bloxberg.de')
      const before = (await contributionsOf(bibi)).length
      const { data } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: Array.from({ length: 7 }, (_, i) => ({
            catalogKey: 'helpedAtHome',
            text: `Ding ${i} getan habe`,
          })),
        },
      })
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.DONE)
      const fresh = (await contributionsOf(bibi)).slice(before)
      expect(fresh.map((c) => c.amount.toString())).toEqual([
        '14.32',
        '14.28',
        '14.28',
        '14.28',
        '14.28',
        '14.28',
        '14.28',
      ])
      expect(fresh.every((c) => c.confirmedAt !== null)).toBe(true)
      expect(confirmedMail).toHaveBeenCalledTimes(7)
    })

    it('keeps a thanked bundle thanked when only the outcome event fails', async () => {
      await reopen(bibi, true)
      firstCreationLines.mockResolvedValue(answer(['für den Zaun']))
      failEventOnce(EventType.FIRST_CREATION_DONE)
      await loginAs('bibi@bloxberg.de')
      const reviewsBefore = (await eventsOf(EventType.FIRST_CREATION_REVIEW, bibi)).length
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [{ catalogKey: 'helpedNeighbourhood', text: 'den Zaun repariert habe' }],
        },
      })
      expect(errors).toBeUndefined()
      // Booked and thanked - and it stays that way: no second, contradicting note.
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.DONE)
      expect(data.submitFirstCreation.message).toContain('für den Zaun')
      expect(addedMessageMail).toHaveBeenCalledTimes(1)
      expect(confirmedMail).toHaveBeenCalledTimes(1)
      expect(await statusOf(bibi)).toBe(FirstCreationStatus.DONE)
      // The process is not counted under a second outcome.
      expect(await eventsOf(EventType.FIRST_CREATION_REVIEW, bibi)).toHaveLength(reviewsBefore)
    })

    it('refuses more than ten entries before filing anything', async () => {
      await reopen(bibi, true)
      await loginAs('bibi@bloxberg.de')
      const before = (await contributionsOf(bibi)).length
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: Array.from({ length: 11 }, () => ({
            catalogKey: 'helpedAtHome',
            text: 'x getan habe',
          })),
        },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_ENTRIES_INVALID: TOO_MANY')])
      expect(await contributionsOf(bibi)).toHaveLength(before)
    })

    it('refuses to start when the month cannot take another 100 GDD (ES-015)', async () => {
      // Whatever Bibi's earlier runs in this file left in the month (open ones count too),
      // top the month up to 50 GDD free: then 100 no longer fit. Measured, not assumed, so
      // an earlier test failing or a new run above does not turn this into a false red.
      const now = new Date()
      const thisMonth = (await contributionsOf(bibi)).filter(
        (c) =>
          !c.deletedAt &&
          c.contributionStatus !== ContributionStatus.DENIED &&
          c.contributionDate.getUTCFullYear() === now.getUTCFullYear() &&
          c.contributionDate.getUTCMonth() === now.getUTCMonth(),
      )
      const used = thisMonth.reduce((sum, c) => sum.add(c.amount), new GradidoUnit(0n))
      const topUp = Number((GradidoUnit.fromNumber(950).subtract(used).gddCent / 10000n).toString())
      expect(topUp).toBeGreaterThan(0)
      await creationFactory({
        email: 'bibi@bloxberg.de',
        amount: topUp,
        memo: 'Aufgefuellt bis kurz unter die Grenze',
        contributionDate: new Date().toISOString(),
        confirmed: true,
      })
      await loginAs('bibi@bloxberg.de')
      const before = (await contributionsOf(bibi)).length
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'retiree' }] },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_QUOTA_EXCEEDED')])
      expect(await contributionsOf(bibi)).toHaveLength(before)
      expect(firstCreationLines).not.toHaveBeenCalled()
    })
  })

  describe('the function test (ES-014)', () => {
    /** An admin who is NOT the signer — the only account the test can actually run on. */
    let tessa: DbUser

    beforeAll(async () => {
      tessa = await userFactory(testEnv, {
        ...garrickOllivander,
        alias: 'TessaT',
        email: 'tessa@testerin.de',
        firstName: 'Tessa',
        lastName: 'Testerin',
        emailChecked: true,
        language: 'de',
        role: RoleNames.ADMIN,
      })
      // Half her month spent, and spent on a contribution she filed HERSELF: that is what
      // makes her an account the window would never open for again (ES-011), which is the
      // whole reason the function test exists.
      await creationFactory({
        email: 'tessa@testerin.de',
        amount: 500,
        memo: 'Im Garten der Nachbarin geholfen',
        contributionDate: new Date().toISOString(),
        confirmed: true,
      })
    })

    it('is an admin key: a moderator is refused', async () => {
      await loginAs('bob@baumeister.de')
      const { errors } = await mutate({
        mutation: startFirstCreationTest,
        variables: { withBooking: true },
      })
      expect(errors).toEqual([new GraphQLError('401 Unauthorized')])
    })

    it('refuses the configured signer before anything is written', async () => {
      await loginAs('peter@lustig.de')
      const { errors } = await mutate({
        mutation: startFirstCreationTest,
        variables: { withBooking: true },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_TEST_REFUSED: IS_SIGNER')])
      // Not merely an error message: a forced state for the signer would sit there with a
      // window that can never open, because loadSignerFor answers IS_MEMBER for them.
      expect(await statusOf(peter)).toBeNull()
    })

    it('tells the signer so before they press, and counts nothing for a member', async () => {
      await loginAs('peter@lustig.de')
      const signer = await query({ query: firstCreationStatus })
      expect(signer.data.firstCreationStatus).toMatchObject({
        functionTestsEnabled: true,
        isFirstCreationSigner: true,
      })
      await loginAs('bibi@bloxberg.de')
      const member = await query({ query: firstCreationStatus })
      expect(member.data.firstCreationStatus).toMatchObject({
        functionTestsEnabled: true,
        // Null is "not asked", and a member is never asked: both cost a read apiece.
        testRunsLeft: null,
        isFirstCreationSigner: null,
      })
    })

    it('counts the runs the month still has room for, out of the quota itself', async () => {
      // Nobody has asked yet: the login says so.
      expect((await loginAs('tessa@testerin.de')).firstCreationStatus).toBeNull()
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus).toMatchObject({
        // 1000 GDD a month, 500 of them spent above: five bundles of 100 still fit.
        testRunsLeft: 5,
        isFirstCreationSigner: false,
        // She filed that creation herself, so the window is shut for her (ES-011) - which
        // is exactly the state the button below has to get past.
        eligible: false,
        state: FirstCreationStatus.HAS_CREATED,
      })
      // Written down the first time it was asked: from now on the answer is on her row, and
      // her login says it, so the wallet asks no more.
      expect(await statusOf(tessa)).toBe(FirstCreationStatus.HAS_CREATED)
      expect((await loginAs('tessa@testerin.de')).firstCreationStatus).toBe(
        FirstCreationStatus.HAS_CREATED,
      )
    })

    it('reopens the window of an account that has long since created', async () => {
      await loginAs('tessa@testerin.de')
      const { data, errors } = await mutate({
        mutation: startFirstCreationTest,
        variables: { withBooking: false },
      })
      expect(errors).toBeUndefined()
      expect(data.startFirstCreationTest).toBe(true)
      expect(await statusOf(tessa)).toBe(FirstCreationStatus.FORCED_UNBOOKED)
      const status = await query({ query: firstCreationStatus })
      expect(status.data.firstCreationStatus).toMatchObject({
        state: FirstCreationStatus.FORCED_UNBOOKED,
        eligible: true,
      })
      expect(await eventsOf(EventType.FIRST_CREATION_TEST, tessa)).toHaveLength(1)
    })

    it('switches the mode of a run that has not started yet', async () => {
      await loginAs('tessa@testerin.de')
      const { errors } = await mutate({
        mutation: startFirstCreationTest,
        variables: { withBooking: true },
      })
      expect(errors).toBeUndefined()
      expect(await statusOf(tessa)).toBe(FirstCreationStatus.FORCED)
    })

    /**
     * Same shape as the signer refusal and the same reason: forcing the row does not open
     * a window on its own. Runs last in this block, because it takes the signer away.
     */
    it('refuses while no signer is configured at all', async () => {
      await loginAs('peter@lustig.de')
      const cleared = await mutate({
        mutation: setFirstCreationSigner,
        variables: { userId: null },
      })
      expect(cleared.errors).toBeUndefined()
      try {
        await loginAs('tessa@testerin.de')
        const { errors } = await mutate({
          mutation: startFirstCreationTest,
          variables: { withBooking: true },
        })
        expect(errors).toEqual([new GraphQLError('FIRST_CREATION_TEST_REFUSED: NO_SIGNER')])
      } finally {
        await loginAs('peter@lustig.de')
        await mutate({ mutation: setFirstCreationSigner, variables: { userId: peter.id } })
      }
    })

    /**
     * ⚠️ Placed after every test that needs Tessa's month, because it spends the rest of
     * it. The one below is unaffected: the switch is asked before the quota, so it reaches
     * its own refusal either way.
     */
    it('refuses once the month has no room for another run', async () => {
      // Measured, not assumed: fill whatever is still free, so 100 no longer fit.
      await loginAs('tessa@testerin.de')
      const before = await query({ query: firstCreationStatus })
      const runsLeft = before.data.firstCreationStatus.testRunsLeft
      expect(runsLeft).toBeGreaterThan(0)
      await creationFactory({
        email: 'tessa@testerin.de',
        amount: runsLeft * 100,
        memo: 'Den Rest des Monats aufgebraucht',
        contributionDate: new Date().toISOString(),
        confirmed: true,
      })
      await loginAs('tessa@testerin.de')
      const after = await query({ query: firstCreationStatus })
      expect(after.data.firstCreationStatus.testRunsLeft).toBe(0)
      const { errors } = await mutate({
        mutation: startFirstCreationTest,
        variables: { withBooking: true },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_TEST_REFUSED: NO_QUOTA')])
    })

    it('is gone where the server switched it off', async () => {
      CONFIG.FUNCTION_TESTS_ENABLED = false
      try {
        await loginAs('tessa@testerin.de')
        const { data } = await query({ query: firstCreationStatus })
        expect(data.firstCreationStatus).toMatchObject({
          functionTestsEnabled: false,
          testRunsLeft: null,
          isFirstCreationSigner: null,
        })
        const { errors } = await mutate({
          mutation: startFirstCreationTest,
          variables: { withBooking: true },
        })
        expect(errors).toEqual([new GraphQLError('FIRST_CREATION_TEST_REFUSED: DISABLED')])
      } finally {
        CONFIG.FUNCTION_TESTS_ENABLED = true
      }
    })
  })

  describe('two tabs, one Save each', () => {
    it('refuses the second while the first is still with the model', async () => {
      // Bob is a moderator but not the signer, so he may run his own first creation.
      let release: (value: unknown) => void = () => undefined
      firstCreationLines.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve
          }),
      )
      await loginAs('bob@baumeister.de')
      const first = mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'helpedAtHome', text: 'gebaut habe' }] },
      })
      // Wait until the first request holds the lock and sits in the model call.
      for (let i = 0; i < 200 && firstCreationLines.mock.calls.length === 0; i++) {
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
      expect(firstCreationLines).toHaveBeenCalledTimes(1)
      const second = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'helpedAtHome', text: 'gebaut habe' }] },
      })
      expect(second.errors).toEqual([new GraphQLError('FIRST_CREATION_ALREADY_RUNNING')])
      release(answer(['für das Gebaute']))
      const { data } = await first
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.DONE)
      expect(await contributionsOf(bob)).toHaveLength(1)
    })
  })

  describe('healing a process that broke between filing and confirming', () => {
    it('reads DONE when every contribution turned out confirmed', async () => {
      // Bob's process is DONE; put it back to SUBMITTED as if the last step had been lost.
      await DbUser.update({ id: bob.id }, { firstCreationStatus: FirstCreationStatus.SUBMITTED })
      const bundle = await bundleOf(bob)
      const doneBefore = (await eventsOf(EventType.FIRST_CREATION_DONE, bob)).length
      await loginAs('bob@baumeister.de')
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus.state).toBe(FirstCreationStatus.DONE)
      expect(await statusOf(bob)).toBe(FirstCreationStatus.DONE)
      // The healing writes the outcome event the process would have written, in the signer's name.
      const done = await eventsOf(EventType.FIRST_CREATION_DONE, bob)
      expect(done).toHaveLength(doneBefore + 1)
      expect(done[done.length - 1]).toMatchObject({
        actingUserId: peter.id,
        involvedContributionId: bundle[0],
      })
    })

    it('leaves a SUBMITTED process alone while its lock is held, and hands it to a human once it is free', async () => {
      // Raeuber's contributions are open (IN_REVIEW above); stage a SUBMITTED process on them.
      await DbUser.update(
        { id: raeuber.id },
        { firstCreationStatus: FirstCreationStatus.SUBMITTED },
      )
      const [first] = await bundleOf(raeuber)
      const messagesBefore = (await messagesOn(first)).length
      await loginAs('raeuber@hotzenplotz.de')
      // While somebody holds the member's lock the process is alive, whatever it looks like.
      const held = new Mutex(
        AppDatabase.getInstance().getRedisClient(),
        `FIRST_CREATION_LOCK:${raeuber.id}`,
      )
      expect(await held.tryAcquire()).toBe(true)
      const alive = await query({ query: firstCreationStatus })
      expect(alive.data.firstCreationStatus.state).toBe(FirstCreationStatus.SUBMITTED)
      expect(await messagesOn(first)).toHaveLength(messagesBefore)
      await held.release()
      const stale = await query({ query: firstCreationStatus })
      expect(stale.data.firstCreationStatus).toMatchObject({
        state: FirstCreationStatus.IN_REVIEW,
        message: 'Deine Einträge schaut sich noch ein Mensch an. Du hörst von uns.',
      })
      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
      // The review note went onto the thread once more, in the signer's name.
      const messages = await messagesOn(first)
      expect(messages).toHaveLength(messagesBefore + 1)
      expect(messages[messages.length - 1]).toMatchObject({
        userId: peter.id,
        type: ContributionMessageType.DIALOG,
      })
    })
  })

  describe('when the process breaks after the state is claimed', () => {
    it('a confirm failing mid-bundle lands in review with the note on the first open contribution', async () => {
      await reopen(raeuber, true)
      firstCreationLines.mockResolvedValue(answer(['für eins', 'für zwei', 'für drei']))
      // The mail after the SECOND booking fails: that contribution is committed, the third
      // is never reached.
      confirmedMail.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('smtp down'))
      await loginAs('raeuber@hotzenplotz.de')
      const before = (await contributionsOf(raeuber)).length
      const reviewsBefore = (await eventsOf(EventType.FIRST_CREATION_REVIEW, raeuber)).length
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [1, 2, 3].map((n) => ({
            catalogKey: 'helpedAtHome',
            text: `Ding ${n} getan habe`,
          })),
        },
      })
      expect(errors).toBeUndefined()
      expect(data.submitFirstCreation).toMatchObject({
        state: FirstCreationStatus.IN_REVIEW,
        message: 'Deine Einträge schaut sich noch ein Mensch an. Du hörst von uns.',
      })
      const fresh = (await contributionsOf(raeuber)).slice(before)
      expect(fresh.map((c) => c.confirmedAt !== null)).toEqual([true, true, false])
      // The note sits on the one still open, because the booked ones take no message.
      expect(await messagesOn(fresh[2].id)).toHaveLength(1)
      expect((await messagesOn(fresh[2].id))[0].message).toContain('noch ein Mensch')
      // Thanks note on the first, review note on the third: two mails, no more.
      expect(addedMessageMail).toHaveBeenCalledTimes(2)
      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
      expect(await bundleOf(raeuber)).toEqual(fresh.map((c) => c.id))
      expect(await eventsOf(EventType.FIRST_CREATION_REVIEW, raeuber)).toHaveLength(
        reviewsBefore + 1,
      )
    })

    it('a failing entry leaves the ones before it marked, in review, with a note', async () => {
      await reopen(raeuber, true)
      let calls = 0
      fileOne.mockImplementation((...args: unknown[]) => {
        calls += 1
        if (calls === 2) {
          throw new Error('database hiccup')
        }
        return realFileOne(...args)
      })
      await loginAs('raeuber@hotzenplotz.de')
      const before = (await contributionsOf(raeuber)).length
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: {
          entries: [1, 2, 3].map((n) => ({
            catalogKey: 'helpedAtHome',
            text: `Sache ${n} getan habe`,
          })),
        },
      })
      fileOne.mockImplementation(realFileOne)
      expect(errors).toBeUndefined()
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.IN_REVIEW)
      const fresh = (await contributionsOf(raeuber)).slice(before)
      expect(fresh).toHaveLength(1)
      expect(await messagesOn(fresh[0].id)).toHaveLength(1)
      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
      expect(await bundleOf(raeuber)).toEqual([fresh[0].id])
      expect(firstCreationLines).not.toHaveBeenCalled()
      // The window is not shut for good: the state is there, the moderation sees the bundle.
      const status = await query({ query: firstCreationStatus })
      expect(status.data.firstCreationStatus).toMatchObject({
        state: FirstCreationStatus.IN_REVIEW,
        eligible: false,
      })
    })

    it('a review whose event fails still writes the note exactly once', async () => {
      await reopen(raeuber, true)
      firstCreationLines.mockResolvedValue(answer(['für etwas'], true, 'Grund'))
      failEventOnce(EventType.FIRST_CREATION_REVIEW)
      await loginAs('raeuber@hotzenplotz.de')
      const before = (await contributionsOf(raeuber)).length
      const { data } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'helpedAtHome', text: 'etwas getan habe' }] },
      })
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.IN_REVIEW)
      const [fresh] = (await contributionsOf(raeuber)).slice(before)
      const messages = await messagesOn(fresh.id)
      expect(messages.map((m) => m.type)).toEqual([
        ContributionMessageType.DIALOG,
        ContributionMessageType.MODERATOR,
      ])
      expect(addedMessageMail).toHaveBeenCalledTimes(1)
      expect(await statusOf(raeuber)).toBe(FirstCreationStatus.IN_REVIEW)
    })

    it('a model call that throws is a model failure, not an error to the member', async () => {
      await reopen(bob, true)
      firstCreationLines.mockRejectedValue(new Error('settings table unreachable'))
      await loginAs('bob@baumeister.de')
      const { data, errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'helpedAtHome', text: 'gebaut habe' }] },
      })
      expect(errors).toBeUndefined()
      expect(data.submitFirstCreation.state).toBe(FirstCreationStatus.IN_REVIEW)
      expect(await statusOf(bob)).toBe(FirstCreationStatus.IN_REVIEW)
    })
  })

  describe('who is kept out', () => {
    let garrick: DbUser

    beforeAll(async () => {
      // Confirmed so that a password exists; the two tests below change what they need.
      // Polish: none of the ten wallet languages lacks the catalog any more, and this is the
      // member whose language core does not carry.
      garrick = await userFactory(testEnv, {
        ...garrickOllivander,
        emailChecked: true,
        language: 'pl',
      })
    })

    it('a member whose language has no catalog sees no window', async () => {
      await loginAs('garrick@ollivander.com')
      const { data } = await query({ query: firstCreationStatus })
      expect(data.firstCreationStatus).toMatchObject({ state: 'NONE', eligible: false })
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'retiree' }] },
      })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_NOT_ELIGIBLE: NO_CATALOG')])
      expect(await contributionsOf(garrick)).toHaveLength(0)
    })

    it('an unconfirmed address past the grace period is refused like every other value-creating call', async () => {
      await DbUser.update(
        { id: garrick.id },
        { language: 'de', createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
      )
      await DbUserContact.update({ id: garrick.emailId ?? 0 }, { emailChecked: false })
      await loginAs('garrick@ollivander.com')
      const status = await query({ query: firstCreationStatus })
      expect(status.errors).toEqual([new GraphQLError('401 Unauthorized')])
      const { errors } = await mutate({
        mutation: submitFirstCreation,
        variables: { entries: [{ catalogKey: 'retiree' }] },
      })
      expect(errors).toEqual([new GraphQLError('401 Unauthorized')])
      expect(await contributionsOf(garrick)).toHaveLength(0)
    })

    it('an omitted signer argument is refused rather than read as somebody', async () => {
      await loginAs('peter@lustig.de')
      const { errors } = await mutate({ mutation: setFirstCreationSigner, variables: {} })
      expect(errors).toEqual([new GraphQLError('FIRST_CREATION_SIGNER_ARGUMENT_MISSING')])
      const settings = await query({ query: creaSettings })
      expect(settings.data.creaSettings.firstCreationSigner).toMatchObject({ userId: peter.id })
    })
  })

  describe('clearing the signer', () => {
    it('shuts the window again', async () => {
      await loginAs('peter@lustig.de')
      const { data } = await mutate({
        mutation: setFirstCreationSigner,
        variables: { userId: null },
      })
      expect(data.setFirstCreationSigner).toBeNull()
      const settings = await query({ query: creaSettings })
      expect(settings.data.creaSettings.firstCreationSigner).toBeNull()
      // Ask a fresh reading of somebody with a state: eligible is false for everybody now,
      // and the state is still readable.
      await loginAs('bob@baumeister.de')
      const status = await query({ query: firstCreationStatus })
      // Whatever Bob's state says after the runs above, it is one - and no signer means no
      // window for anybody who has one.
      expect(status.data.firstCreationStatus.state).not.toBe('NONE')
      expect(status.data.firstCreationStatus.eligible).toBe(false)
    })
  })
})
