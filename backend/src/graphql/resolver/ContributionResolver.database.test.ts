// AI-GENERATED — not an architecture reference
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironment } from '@test/helpers'
import {
  AppDatabase,
  ContributionsSelect,
  contributionMessagesTable,
  contributionsRepro,
  contributionsTable,
  DbUser,
  DRIZZLE_CONNECTION_LIMIT,
  dbWaitUntilRowLockAwaited,
  drizzleDb,
  transactionsTable,
} from 'database'
import { eq } from 'drizzle-orm'
import { DocumentNode } from 'graphql'
import { GradidoUnit } from 'shared'
import { MysqlDriver } from 'typeorm/driver/mysql/MysqlDriver'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import {
  adminCreateContributionMessage,
  adminDeleteContribution,
  adminUpdateContribution,
  assignContributionCreationGroups,
  confirmContribution,
  createContribution,
  createContributionMessage,
  deleteContribution,
  denyContribution,
  login,
  updateContribution,
} from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'

/**
 * Two requests at one contribution, through Apollo against the database: whoever comes second
 * waits for the first, decides on what it left, and writes the columns of its own change only.
 * bibi files the contribution, peter is the moderation. What each request does by itself is in
 * ContributionResolver.test.ts and ContributionMessageResolver.test.ts.
 */
// No mail leaves.
jest.mock('core', () => ({
  __esModule: true,
  ...jest.requireActual('core'),
  sendAddedContributionMessageEmail: jest.fn(),
  sendContributionChangedByModeratorEmail: jest.fn(),
  sendContributionConfirmedEmail: jest.fn(),
  sendContributionDeletedEmail: jest.fn(),
  sendContributionDeniedEmail: jest.fn(),
}))

const BIBI = 'bibi@bloxberg.de'
const PETER = 'peter@lustig.de'
const NOW = new Date().toString()
const filed = { amount: '40', memo: 'Beete im Gemeinschaftsgarten gejätet', contributionDate: NOW }
const changedMemo = 'Beete gejätet und gegossen'

let mutate: ApolloServerTestClient['mutate']
let peter: DbUser
let id: number

const signInAs = async (email: string): Promise<void> => {
  resetToken()
  const { errors } = await mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })
  expect(errors).toBeUndefined()
}
const theOne = () => eq(contributionsTable.id, id)
/** Signs in, with the contribution waiting for them: a message then changes the contribution too. */
const signInForTurn = async (email: string): Promise<void> => {
  await signInAs(email)
  const status = email === BIBI ? 'IN_PROGRESS' : 'PENDING'
  await drizzleDb().update(contributionsTable).set({ status }).where(theOne())
}
const stored = async (): Promise<ContributionsSelect> =>
  (await drizzleDb().select().from(contributionsTable).where(theOne()))[0]

/**
 * Sends the request while another transaction holds the row of the contribution, and lets that one
 * write `meanwhile` once the request waits for it. Returns the answer, and the row the request found.
 */
const sentMeanwhile = async (
  mutation: DocumentNode,
  variables: object,
  meanwhile: Partial<ContributionsSelect>,
) => {
  const { waiting, found } = await drizzleDb().transaction(async (tx) => {
    await tx.select().from(contributionsTable).where(theOne()).for('update')
    const waiting = mutate({ mutation, variables })
    await dbWaitUntilRowLockAwaited('contributions')
    await tx.update(contributionsTable).set(meanwhile).where(theOne())
    const [found] = await tx.select().from(contributionsTable).where(theOne())
    // wrapped: returned bare it would be awaited in here, before the commit it waits for
    return { waiting, found }
  })
  return { answer: await waiting, found }
}

beforeAll(async () => {
  mutate = (await testEnvironment()).mutate
  await cleanDB()
  await userFactoryDrizzle(bibiBloxberg)
  peter = await userFactoryDrizzle(peterLustig)
})

beforeEach(async () => {
  await drizzleDb().delete(contributionMessagesTable)
  await drizzleDb().delete(contributionsTable)
  await drizzleDb().delete(transactionsTable)
  await signInAs(BIBI)
  const { data, errors } = await mutate({ mutation: createContribution, variables: filed })
  expect(errors).toBeUndefined()
  id = data.createContribution.id
})

afterAll(async () => {
  await cleanDB()
  await AppDatabase.getInstance().destroy()
})

/** What a confirmation writes. The column keeps no milliseconds. */
const confirmation = (): Partial<ContributionsSelect> => ({
  confirmedAt: new Date(new Date().setMilliseconds(0)),
  confirmedBy: peter.id,
  status: 'CONFIRMED',
  transactionId: 4711,
})

const UNCONFIRMED = "this contribution isn't unconfirmed!"
const NOT_DELETED = 'A confirmed contribution can not be deleted'

/** name, who sends it, what, and how it is refused at a confirmed contribution */
const requests: [string, string, DocumentNode, () => object, string][] = [
  [
    'a change by the member',
    BIBI,
    updateContribution,
    () => ({ ...filed, contributionId: id, memo: changedMemo }),
    UNCONFIRMED,
  ],
  [
    'a change by the moderation',
    PETER,
    adminUpdateContribution,
    () => ({ id, amount: '20', memo: changedMemo, creationDate: NOW }),
    UNCONFIRMED,
  ],
  [
    'a message of the member',
    BIBI,
    createContributionMessage,
    () => ({ contributionId: id, message: 'Es waren drei Beete.' }),
    UNCONFIRMED,
  ],
  [
    'a question of the moderation',
    PETER,
    adminCreateContributionMessage,
    () => ({ contributionId: id, message: 'Welche Beete?', messageType: 'DIALOG' }),
    UNCONFIRMED,
  ],
  ['its deletion by the member', BIBI, deleteContribution, () => ({ id }), NOT_DELETED],
  ['its deletion by the moderation', PETER, adminDeleteContribution, () => ({ id }), NOT_DELETED],
  ['its denial', PETER, denyContribution, () => ({ id }), 'Contribution not found'],
  [
    'a change of its groups',
    PETER,
    assignContributionCreationGroups,
    () => ({ contributionId: id, creationGroupIds: [] }),
    'Cannot change the group of a closed contribution',
  ],
]

describe('a contribution that is confirmed while another request for it comes in', () => {
  it.each(requests)('stays confirmed, and refuses %s', async (...request) => {
    const [, email, mutation, variables, refusal] = request
    await signInForTurn(email)
    const { answer, found } = await sentMeanwhile(mutation, variables(), confirmation())
    expect(found).toMatchObject({ confirmedBy: peter.id, transactionId: 4711 })
    expect(await stored()).toEqual(found)
    expect(answer.errors?.[0].message).toContain(refusal)
    expect(await drizzleDb().select().from(contributionMessagesTable)).toEqual([])
  })
})

describe('a contribution another request writes to after a change has read it', () => {
  it.each<[string, () => Partial<ContributionsSelect>]>([
    ['its confirmation', confirmation],
    ['a link to files the change does not name', () => ({ fileLink: 'https://example.org/files' })],
  ])('keeps %s', async (_name, write) => {
    await signInForTurn(BIBI)
    const contributions = contributionsRepro()
    const openCreationSums = contributions.openCreationSums.bind(contributions)
    const written = write()
    let writing: Promise<unknown> | undefined
    // asked by the change between its reading and its writing
    const asked = jest
      .spyOn(contributions, 'openCreationSums')
      .mockImplementationOnce(async (...args) => {
        writing = drizzleDb().update(contributionsTable).set(written).where(theOne()).execute()
        // through at once where nobody holds the row, else once the change is written
        await Promise.race([writing, dbWaitUntilRowLockAwaited('contributions')])
        return openCreationSums(...args)
      })
    const variables = { ...filed, contributionId: id, memo: changedMemo }
    const { errors } = await mutate({ mutation: updateContribution, variables })
    asked.mockRestore()
    await writing

    expect(errors).toBeUndefined()
    expect(writing).toBeDefined()
    expect(await stored()).toMatchObject({ memo: changedMemo, ...written })
  })
})

// Whoever waits for the row holds a connection of the pool: TypeORM's for a confirmation, Drizzle's
// for everything else. Had the one they wait for to take a
// second one, it would wait for them in turn, once they are as many as the pool has.
describe('with one connection left in the pool', () => {
  it.each([
    ...requests,
    ['its confirmation', PETER, confirmContribution, () => ({ id }), ''] as (typeof requests)[0],
  ])('goes through: %s', async (_name, email, mutation, variables) => {
    await signInForTurn(email)
    const dataSource = AppDatabase.getInstance().getDataSource()
    const { connectionLimit } = (dataSource.driver as MysqlDriver).pool.config
    const others = Array.from({ length: connectionLimit - 1 }, () => dataSource.createQueryRunner())
    await Promise.all(others.map((other) => other.connect()))
    const { promise: held, resolve: releaseDrizzleOthers } = Promise.withResolvers<void>()
    let drizzleOthers: Promise<void>[] = []
    await new Promise<void>((allOpen) => {
      let open = 0
      drizzleOthers = Array.from({ length: DRIZZLE_CONNECTION_LIMIT - 1 }, () =>
        drizzleDb().transaction(async () => {
          open += 1
          if (open === DRIZZLE_CONNECTION_LIMIT - 1) {
            allOpen()
          }
          await held
        }),
      )
    })

    const request = mutate({ mutation, variables: variables() })
    let bound: NodeJS.Timeout | undefined
    const tooLong = new Promise((resolve) => {
      bound = setTimeout(() => resolve('waits for a second connection'), 15_000)
    })
    try {
      expect(await Promise.race([request, tooLong])).toMatchObject({ errors: undefined })
    } finally {
      clearTimeout(bound)
      await Promise.all(others.map((other) => other.release()))
      releaseDrizzleOthers()
      await Promise.all(drizzleOthers)
      await request
    }
  })
})

describe('a contribution that is changed while its confirmation comes in', () => {
  it('is booked as changed, and keeps the change', async () => {
    await signInAs(PETER)
    const { answer, found } = await sentMeanwhile(
      confirmContribution,
      { id },
      { memo: changedMemo, amount: GradidoUnit.fromString('30') },
    )
    expect(answer).toMatchObject({ data: { confirmContribution: true }, errors: undefined })

    const booked = await drizzleDb().select().from(transactionsTable)
    expect(booked).toMatchObject([{ memo: changedMemo, amount: found.amount }])
    expect(await stored()).toEqual({
      ...found,
      confirmedAt: expect.any(Date),
      confirmedBy: peter.id,
      status: 'CONFIRMED',
      transactionId: booked[0].id,
    })
  })

  // the lock goes with the refusal: held on, the request after it would wait for it in vain
  it('is free again where the confirmation is refused', async () => {
    await signInAs(PETER)
    await drizzleDb().update(contributionsTable).set({ userId: peter.id }).where(theOne())
    const refused = await mutate({ mutation: confirmContribution, variables: { id } })
    expect(refused.errors?.[0].message).toBe('Moderator can not confirm own contribution')
    await drizzleDb().transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(contributionsTable)
        .where(theOne())
        .for('update', { noWait: true })
      expect(rows).toHaveLength(1)
    })
  })
})
