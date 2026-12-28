import { Duration, GradidoUnit } from 'shared'
import {
  AccountState,
  AppDatabase,
  bibiBloxberg,
  TransactionLink as DbTransactionLink,
  User as DbUser,
  UserContact as DbUserContact,
  dbFindOpenTransactionLinkWithCreatorByCode,
  dbFindTransactionLinkByCode,
  dbFindTransactionLinkByCodeWithUser,
  dbFindTransactionLinkForCodeHolder,
  dbFindTransactionLinkForPreview,
  dbFindTransactionLinkWithOwner,
  dbInsertThankYouGreeting,
  dbInsertThankYouGreetingPicture,
  dbInsertTransactionLinks,
  dbTransactionLinkRedeemed,
  drizzleDb,
  peterLustig,
  TransactionLinkInterface,
  transactionLinkFactory,
  transactionLinkFactoryBulk,
  transactionLinksPendingFromUserOrderByIdASC,
  transactionLinksTable,
  userFactory,
} from '..'

import { createCommunity } from '../seeds/community'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'

const db = AppDatabase.getInstance()

beforeAll(async () => {
  await db.init()
})
afterAll(async () => {
  await db.destroy()
})

let bibiUser: DbUser
const startDate = new Date('2022-03-21T03:33:33Z')

describe('transactionLinks', () => {
  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)

    const bibi = bibiBloxberg
    bibiUser = await userFactory(bibi)
  })
  it('transactionLinksPendingFromUserOrderByIdASC', async () => {
    const transactionLinks: TransactionLinkInterface[] = [
      {
        email: bibiUser.emailContact.email,
        amount: 100.5,
        memo: 'test',
        createdAt: Duration.days(10).addToDate(startDate),
      },
      {
        email: bibiUser.emailContact.email,
        amount: 17.21,
        memo: 'test',
        createdAt: Duration.days(7).addToDate(startDate),
      },
      {
        email: bibiUser.emailContact.email,
        amount: 124.64,
        memo: 'test',
        createdAt: Duration.days(3).addToDate(startDate),
      },
      {
        email: bibiUser.emailContact.email,
        amount: 100,
        memo: 'test',
        createdAt: Duration.days(1).addToDate(startDate),
      },
    ]
    // fill db
    await transactionLinkFactoryBulk(
      transactionLinks,
      new Map([[bibiUser.emailContact.email, bibiUser]]),
    )
    let dbTransactionLinks = await transactionLinksPendingFromUserOrderByIdASC(
      bibiUser.id,
      4,
      0,
      Duration.days(11).addToDate(startDate),
    )
    expect(dbTransactionLinks.length).toBe(4)

    dbTransactionLinks = await transactionLinksPendingFromUserOrderByIdASC(
      bibiUser.id,
      2,
      0,
      Duration.days(11).addToDate(startDate),
    )
    expect(dbTransactionLinks.length).toBe(2)
  })

  it('transactionLinksPendingFromUserOrderByIdASC pagination', async () => {
    // the data from previous test are still in db, so let's start after all should be expired
    const localStartDate = Duration.days(17).addToDate(startDate)
    const transactionLinks: TransactionLinkInterface[] = []
    let sumAmount = new GradidoUnit(0n)
    for (let i = 0; i < 25; i++) {
      const amount = Math.random() * 1000
      sumAmount = sumAmount.add(GradidoUnit.fromNumber(amount))
      transactionLinks.push({
        email: bibiUser.emailContact.email,
        amount: amount,
        memo: `test ${i}`,
        createdAt: Duration.days(Math.floor(Math.random() * 11)).addToDate(localStartDate),
      })
    }
    const endDate = Duration.days(12).addToDate(localStartDate)
    const created = await transactionLinkFactoryBulk(
      transactionLinks,
      new Map([[bibiUser.emailContact.email, bibiUser]]),
    )
    // The ids the database gave these 25, in ascending order. Never fixed numbers: clearing the
    // tables does not reset the auto-increment, so where the ids start depends on what ran before.
    const ids = created.map((link) => link.id).sort((a, b) => a - b)
    expect(ids).toHaveLength(25)

    // The first page starts at the first of them: the links of the previous test have run out.
    let result = await transactionLinksPendingFromUserOrderByIdASC(bibiUser.id, 10, 0, endDate)
    expect(result.map((link) => link.id)).toEqual(ids.slice(0, 10))

    // `lastId` is exclusive: the page after an id starts with the next one, wherever that id
    // stands -- in the middle of the first page ...
    result = await transactionLinksPendingFromUserOrderByIdASC(bibiUser.id, 8, ids[5], endDate)
    expect(result.map((link) => link.id)).toEqual(ids.slice(6, 14))
    // ... or at its end, which is how the next page is asked for.
    result = await transactionLinksPendingFromUserOrderByIdASC(bibiUser.id, 8, ids[9], endDate)
    expect(result.map((link) => link.id)).toEqual(ids.slice(10, 18))

    // The last page is as long as what is left.
    result = await transactionLinksPendingFromUserOrderByIdASC(bibiUser.id, 10, ids[19], endDate)
    expect(result.map((link) => link.id)).toEqual(ids.slice(20))
  })

  it('fill db with 1.000 random data sets', async () => {
    const localStartDate = Duration.days(35).addToDate(startDate)
    const transactionLinks: TransactionLinkInterface[] = []
    let sumAmount = new GradidoUnit(0n)
    for (let i = 0; i < 1000; i++) {
      const amount = Math.random() * 1000
      sumAmount = sumAmount.add(GradidoUnit.fromNumber(amount))
      transactionLinks.push({
        email: bibiUser.emailContact.email,
        amount: amount,
        memo: `test ${i}`,
        createdAt: Duration.days(Math.floor(Math.random() * 11)).addToDate(localStartDate),
      })
    }
    await transactionLinkFactoryBulk(
      transactionLinks,
      new Map([[bibiUser.emailContact.email, bibiUser]]),
    )
  })

  it('test speed with 1.000 random data sets', async () => {
    const endDate = Duration.days(12 + 35).addToDate(startDate)
    const result = await transactionLinksPendingFromUserOrderByIdASC(bibiUser.id, 1000, 0, endDate)
    expect(result.length).toBe(1000)
    // no assertion, just to check if it is fast enough
  })
})

describe('dbInsertTransactionLinks', () => {
  const row = (code: string) => ({
    userId: 1,
    memo: 'a memo',
    code,
    createdAt: new Date(),
    validUntil: new Date(),
  })

  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
  })

  it('returns the id each row got, in the order of the rows', async () => {
    const ids = await dbInsertTransactionLinks([row('first'), row('second'), row('third')])

    const stored = await drizzleDb()
      .select({ id: transactionLinksTable.id, code: transactionLinksTable.code })
      .from(transactionLinksTable)
    const codeOf = new Map(stored.map(({ id, code }) => [id, code]))
    expect(ids.map((id) => codeOf.get(id))).toEqual(['first', 'second', 'third'])
  })

  it('returns no id and writes nothing for an empty list', async () => {
    const before = await drizzleDb().select().from(transactionLinksTable)

    expect(await dbInsertTransactionLinks([])).toEqual([])

    expect(await drizzleDb().select().from(transactionLinksTable)).toHaveLength(before.length)
  })
})

describe('dbFindTransactionLinkByCode', () => {
  let link: Awaited<ReturnType<typeof transactionLinkFactory>>

  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    const bibi = await userFactory(bibiBloxberg)
    link = await transactionLinkFactory(
      { email: bibi.emailContact.email, amount: 10, memo: 'for a newcomer' },
      bibi.id,
    )
  })

  it('finds the link, and with it who created it', async () => {
    expect(await dbFindTransactionLinkByCode(link.code)).toEqual(
      expect.objectContaining({ id: link.id, userId: link.userId }),
    )
  })

  it('finds nothing for an unknown code', async () => {
    expect(await dbFindTransactionLinkByCode('unknown-code')).toBeNull()
  })

  it('finds no deleted link', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })
    expect(await dbFindTransactionLinkByCode(link.code)).toBeNull()
  })

  it('finds a deleted link where asked for', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })
    expect((await dbFindTransactionLinkByCode(link.code, true))?.id).toBe(link.id)
  })
})

describe('dbFindTransactionLinkByCodeWithUser', () => {
  let bibi: DbUser
  let link: Awaited<ReturnType<typeof transactionLinkFactory>>

  beforeEach(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory(bibiBloxberg)
    link = await transactionLinkFactory(
      { email: bibi.emailContact.email, amount: 10, memo: 'for a newcomer' },
      bibi.id,
    )
  })

  it('finds the link with the member who made it', async () => {
    expect(await dbFindTransactionLinkByCodeWithUser(link.code)).toMatchObject({
      id: link.id,
      code: link.code,
      user: { id: bibi.id, gradidoId: bibi.gradidoID, alias: bibi.alias },
    })
  })

  it('finds nothing for an unknown code', async () => {
    expect(await dbFindTransactionLinkByCodeWithUser('unknown-code', true, true)).toBeNull()
  })

  it('finds a deleted link only where asked for', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })
    expect(await dbFindTransactionLinkByCodeWithUser(link.code)).toBeNull()
    expect((await dbFindTransactionLinkByCodeWithUser(link.code, true))?.id).toBe(link.id)
  })

  it('finds the link of a deleted member only where asked for', async () => {
    await DbUser.update(bibi.id, { deletedAt: new Date() })
    expect(await dbFindTransactionLinkByCodeWithUser(link.code, true)).toBeNull()
    expect((await dbFindTransactionLinkByCodeWithUser(link.code, false, true))?.user.id).toBe(
      bibi.id,
    )
  })
})

// What decides whether a redeem link vouches for an account, read with the link: the link's
// own columns, and where the account of the member who made it stands.
// What paying a link out to another community needs: the open link, its maker with the address.
describe('dbFindOpenTransactionLinkWithCreatorByCode', () => {
  let bibi: DbUser
  let link: Awaited<ReturnType<typeof transactionLinkFactory>>

  beforeEach(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory(bibiBloxberg)
    link = await transactionLinkFactory(
      { email: bibi.emailContact.email, amount: 10, memo: 'for a newcomer' },
      bibi.id,
    )
  })

  it('finds the link with the member who made it and their address', async () => {
    const found = await dbFindOpenTransactionLinkWithCreatorByCode(link.code)
    expect(found?.link).toMatchObject({ id: link.id, code: link.code, memo: 'for a newcomer' })
    expect(found?.creator).toMatchObject({
      id: bibi.id,
      gradidoId: bibi.gradidoID,
      emailContact: { email: bibi.emailContact.email },
    })
  })

  it('finds nothing for an unknown code', async () => {
    expect(await dbFindOpenTransactionLinkWithCreatorByCode('a'.repeat(24))).toBeNull()
  })

  it('finds no deleted link', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })
    expect(await dbFindOpenTransactionLinkWithCreatorByCode(link.code)).toBeNull()
  })

  it('finds no redeemed link', async () => {
    await DbTransactionLink.update(link.id, { redeemedAt: new Date(), redeemedBy: bibi.id })
    expect(await dbFindOpenTransactionLinkWithCreatorByCode(link.code)).toBeNull()
  })
})

// Marking a link paid out: only an open one, so that a link redeemed or deleted meanwhile
// stops the booking it would go with (settlePendingTransaction).
describe('dbTransactionLinkRedeemed', () => {
  let bibi: DbUser
  let link: Awaited<ReturnType<typeof transactionLinkFactory>>
  const at = new Date('2026-12-18T10:00:00.000Z')

  beforeEach(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory(bibiBloxberg)
    link = await transactionLinkFactory(
      { email: bibi.emailContact.email, amount: 10, memo: 'for a newcomer' },
      bibi.id,
    )
  })

  it('marks an open link redeemed by the member and when', async () => {
    expect(await dbTransactionLinkRedeemed(link.id, 31, at)).toBe(1)
    expect(await DbTransactionLink.findOneBy({ id: link.id })).toMatchObject({
      redeemedBy: 31,
      redeemedAt: at,
    })
  })

  it('leaves a link alone that was redeemed meanwhile', async () => {
    await DbTransactionLink.update(link.id, { redeemedAt: new Date(), redeemedBy: bibi.id })
    expect(await dbTransactionLinkRedeemed(link.id, 31, at)).toBe(0)
    expect((await DbTransactionLink.findOneBy({ id: link.id }))?.redeemedBy).toBe(bibi.id)
  })

  it('leaves a deleted link alone', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })
    expect(await dbTransactionLinkRedeemed(link.id, 31, at)).toBe(0)
  })
})

// What another community shows of a link to whoever holds its code: the link in any state,
// its maker, its greeting.
describe('dbFindTransactionLinkForCodeHolder', () => {
  let bibi: DbUser
  let link: Awaited<ReturnType<typeof transactionLinkFactory>>

  beforeEach(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory(bibiBloxberg)
    link = await transactionLinkFactory(
      { email: bibi.emailContact.email, amount: 10, memo: 'for a newcomer' },
      bibi.id,
    )
  })

  it('finds the link with its maker, and no greeting where it has none', async () => {
    const found = await dbFindTransactionLinkForCodeHolder(link.code)
    expect(found?.link).toMatchObject({ id: link.id, memo: 'for a newcomer' })
    expect(found?.maker).toEqual({
      gradidoId: bibi.gradidoID,
      communityUuid: bibi.communityUuid,
      alias: bibi.alias,
    })
    expect(found?.greeting).toBeNull()
  })

  it('finds the greeting of the link', async () => {
    await dbInsertThankYouGreeting({
      transactionLinkCode: link.code,
      motif: 'sun',
      line: 'Thank you',
      recipientName: 'Emma',
    })
    expect((await dbFindTransactionLinkForCodeHolder(link.code))?.greeting).toEqual({
      id: expect.any(Number),
      motif: 'sun',
      line: 'Thank you',
      recipientName: 'Emma',
    })
  })

  // A greeting with a photo of its own: no motif, and here neither line nor name either.
  it('finds a greeting all of whose texts are empty', async () => {
    await dbInsertThankYouGreeting({ transactionLinkCode: link.code })
    expect((await dbFindTransactionLinkForCodeHolder(link.code))?.greeting).toEqual({
      id: expect.any(Number),
      motif: null,
      line: null,
      recipientName: null,
    })
  })

  // The page says what became of it.
  it('finds a deleted link too', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })
    expect((await dbFindTransactionLinkForCodeHolder(link.code))?.link.deletedAt).not.toBeNull()
  })

  it('finds nothing for an unknown code, nor a link whose maker is deleted', async () => {
    expect(await dbFindTransactionLinkForCodeHolder('a'.repeat(24))).toBeNull()
    await DbUser.update(bibi.id, { deletedAt: new Date() })
    expect(await dbFindTransactionLinkForCodeHolder(link.code)).toBeNull()
  })
})

describe('dbFindTransactionLinkWithOwner', () => {
  let bibi: DbUser
  let link: Awaited<ReturnType<typeof transactionLinkFactory>>

  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory(bibiBloxberg)
    link = await transactionLinkFactory(
      { email: bibi.emailContact.email, amount: 20, memo: 'for a newcomer' },
      bibi.id,
    )
  })

  it('reads an open link of a confirmed member as that', async () => {
    // As the column holds it: without the milliseconds the factory's date had.
    const { validUntil } = await DbTransactionLink.findOneByOrFail({ id: link.id })

    expect(await dbFindTransactionLinkWithOwner(link.id)).toEqual({
      userId: bibi.id,
      validUntil,
      redeemedAt: null,
      redeemedBy: null,
      deletedAt: null,
      ownerDeletedAt: null,
      ownerForeign: false,
      ownerEmailChecked: true,
    })
  })

  it('finds nothing for an unknown id', async () => {
    expect(await dbFindTransactionLinkWithOwner(link.id + 1000)).toBeNull()
  })

  it('answers the same inside a transaction', async () => {
    const inside = await drizzleDb().transaction((tx) =>
      dbFindTransactionLinkWithOwner(link.id, tx),
    )
    expect(inside).toEqual(await dbFindTransactionLinkWithOwner(link.id))
  })

  it('shows that the thank-you was accepted, and by whom', async () => {
    const redeemedAt = new Date('2026-10-03T08:00:00.000Z')
    await DbTransactionLink.update(link.id, { redeemedAt, redeemedBy: 4711 })

    expect(await dbFindTransactionLinkWithOwner(link.id)).toEqual(
      expect.objectContaining({ redeemedAt, redeemedBy: 4711 }),
    )
  })

  // Unlike dbFindTransactionLinkByCode, a deleted link is found here: the caller holds its id
  // from before the lock, and has to see that it was deleted since.
  it('shows a deleted link as deleted', async () => {
    await DbTransactionLink.update(link.id, { deletedAt: new Date() })

    const found = await dbFindTransactionLinkWithOwner(link.id)
    expect(found?.deletedAt).toBeInstanceOf(Date)
  })

  // The address in force is the one `users.email_id` names.
  it('shows a member whose address is not confirmed', async () => {
    await DbUserContact.update(bibi.emailId as number, { emailChecked: false })

    expect((await dbFindTransactionLinkWithOwner(link.id))?.ownerEmailChecked).toBe(false)
  })

  it('shows a deleted member as deleted', async () => {
    await DbUser.update(bibi.id, { deletedAt: new Date(), accountState: AccountState.DELETED })

    expect((await dbFindTransactionLinkWithOwner(link.id))?.ownerDeletedAt).toBeInstanceOf(Date)
  })
})

// What the preview of a redeem link is made from, read with the link in one statement: the
// link's own columns, the member who made it, the greeting and what is known of its pictures.
describe('dbFindTransactionLinkForPreview', () => {
  // Codes as createTransactionLink makes them, 24 hex characters - with letters in them, so
  // that asking in the other case of letters is another text.
  const PLAIN = 'a1f9c2d41b7e19981fa0d001'
  const MOTIF = 'b2e0d5a2996c19981fa0d002'
  const PHOTO = 'c3d1e6b3447d19981fa0d003'
  const CLOSED = 'e5b3a8d5669f19981fa0d005'
  const NO_MAKER = 'f6a4b9e6770a19981fa0d006'
  const TWINS = 'a7b5c0f7881b19981fa0d007'
  const CREATED_AT = new Date('2026-10-05T12:00:00.000Z')
  const VALID_UNTIL = new Date('2026-10-19T12:00:00.000Z')
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9])

  let bibi: DbUser
  let peter: DbUser

  const linkWithCode = async (code: string, maker: DbUser = bibi) => {
    const link = await transactionLinkFactory(
      {
        email: maker.emailContact.email,
        amount: 20,
        memo: 'Danke für die Suppe!',
        createdAt: CREATED_AT,
      },
      maker.id,
    )
    await DbTransactionLink.update(link.id, { code })
    return link
  }

  /** The statements a function sends, as the pool gets them. */
  const statementsOf = async (run: () => Promise<unknown>): Promise<string[]> => {
    const pool = (drizzleDb() as any).$client
    const original = pool.query
    const sent: string[] = []
    pool.query = function (query: any, ...rest: unknown[]) {
      sent.push(typeof query === 'string' ? query : query.sql)
      return original.call(this, query, ...rest)
    }
    try {
      await run()
    } finally {
      pool.query = original
    }
    return sent
  }

  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory(bibiBloxberg)
    // Peter has no username: `users.alias` is null.
    peter = await userFactory(peterLustig)
  })

  it('reads a plain link with the member who made it, and no greeting', async () => {
    await linkWithCode(PLAIN)

    expect(await dbFindTransactionLinkForPreview(PLAIN)).toEqual({
      link: {
        code: PLAIN,
        userId: bibi.id,
        validUntil: VALID_UNTIL,
        redeemedAt: null,
        redeemedBy: null,
        deletedAt: null,
      },
      maker: { alias: 'BBB', gradidoId: bibi.gradidoID, language: 'de', deletedAt: null },
      greeting: null,
      pictures: [],
    })
  })

  it('finds the link of a code written in capitals, and answers with the code of the row', async () => {
    const found = await dbFindTransactionLinkForPreview(PLAIN.toUpperCase())

    expect(PLAIN.toUpperCase()).not.toBe(PLAIN)
    expect(found?.link.code).toBe(PLAIN)
  })

  it('reads the motif of a greeting', async () => {
    await linkWithCode(MOTIF)
    await dbInsertThankYouGreeting({
      transactionLinkCode: MOTIF,
      motif: 'bouquet',
      line: 'Einfach so.',
      recipientName: 'Sarah',
    })

    const found = await dbFindTransactionLinkForPreview(MOTIF)
    expect(found?.greeting).toEqual({ motif: 'bouquet' })
    expect(found?.pictures).toEqual([])
  })

  // The motif of a greeting with a photo is null, and that is still a greeting.
  it('reads a greeting with a photo as a greeting, with what is known of both renditions', async () => {
    await linkWithCode(PHOTO)
    await dbInsertThankYouGreeting({
      transactionLinkCode: PHOTO,
      motif: null,
      line: 'Einfach so.',
      recipientName: 'Sarah',
    })
    for (const [rendition, width, height] of [
      ['small', 831, 577],
      ['large', 1080, 750],
    ] as const) {
      await dbInsertThankYouGreetingPicture({
        transactionLinkCode: PHOTO,
        rendition,
        width,
        height,
        image: JPEG,
        mimeType: 'image/jpeg',
      })
    }

    const found = await dbFindTransactionLinkForPreview(PHOTO)
    expect(found?.greeting).toEqual({ motif: null })
    expect(found?.pictures.map(({ id, ...picture }) => ({ ...picture, id: typeof id }))).toEqual(
      expect.arrayContaining([
        { rendition: 'small', width: 831, height: 577, id: 'number' },
        { rendition: 'large', width: 1080, height: 750, id: 'number' },
      ]),
    )
    expect(found?.pictures).toHaveLength(2)
  })

  // No condition on the state: the rule that reads the columns stands in the backend.
  it('finds an accepted and a deleted link, and shows what became of them', async () => {
    const link = await linkWithCode(CLOSED)
    const redeemedAt = new Date('2026-10-06T08:00:00.000Z')
    const deletedAt = new Date('2026-10-07T09:00:00.000Z')
    await DbTransactionLink.update(link.id, { redeemedAt, redeemedBy: 4711, deletedAt })

    expect((await dbFindTransactionLinkForPreview(CLOSED))?.link).toEqual(
      expect.objectContaining({ redeemedAt, redeemedBy: 4711, deletedAt }),
    )
  })

  it('finds nothing for a code no link has', async () => {
    expect(await dbFindTransactionLinkForPreview('0123456789abcdef01234567')).toBeNull()
  })

  it('finds nothing where the member who made the link has no row', async () => {
    const link = await linkWithCode(NO_MAKER)
    await DbTransactionLink.update(link.id, { userId: peter.id + 1000 })

    expect(await dbFindTransactionLinkForPreview(NO_MAKER)).toBeNull()
  })

  // The column carries no unique key: of two links one may be open and the other accepted.
  it('finds nothing where two links carry the code', async () => {
    await linkWithCode(TWINS)
    expect(await dbFindTransactionLinkForPreview(TWINS)).not.toBeNull()
    await linkWithCode(TWINS)

    expect(await dbFindTransactionLinkForPreview(TWINS)).toBeNull()
  })

  it('asks once, and reads neither a picture nor amount, memo, line or a name a person carries', async () => {
    const statements = await statementsOf(() => dbFindTransactionLinkForPreview(PHOTO))

    expect(statements).toHaveLength(1)
    // The check reads the statement: what the answer is made of stands in it.
    expect(statements[0]).toContain('`thank_you_greeting_pictures`.`rendition`')
    for (const column of [
      'image',
      'mime_type',
      'amount_gdd4',
      'hold_available_amount_gdd4',
      'memo',
      'line',
      'recipient_name',
      'first_name',
      'last_name',
    ]) {
      expect(statements[0]).not.toContain(`\`${column}\``)
    }
  })

  it('shows a deleted member as deleted', async () => {
    const deletedAt = new Date('2026-10-08T10:00:00.000Z')
    await DbUser.update(bibi.id, { deletedAt, accountState: AccountState.DELETED })

    expect((await dbFindTransactionLinkForPreview(PLAIN))?.maker.deletedAt).toEqual(deletedAt)
  })
})
