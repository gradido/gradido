// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { hasNativeMysql, NativeDatabase, NativeUserQueries } from 'shared-native'
import { TransactionLink as DbTransactionLink, User as DbUser } from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import { dbFindLastTransactionBalance } from '../queries/transactions'
import { dbUserUpdateField } from '../queries/user'
import { dbUserContactUpdateField } from '../queries/userContacts'
import { createCommunity } from '../seeds/community'
import { creationFactory, nMonthsBefore } from '../seeds/factory/creation'
import { transactionLinkFactory } from '../seeds/factory/transactionLink'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { peterLustig } from '../seeds/users/peter-lustig'
import { NativeUserRepository, UserRepository } from './UserRepository'

const db = AppDatabase.getInstance()
// what both implementations answer the same for: the drizzle one is the reference
const reference = new UserRepository()
let native: NativeDatabase | undefined
let bibi: DbUser
let peter: DbUser
// neither bookings nor links
let bob: DbUser
// with milliseconds, which the decay of the native side has to count like GradidoUnit does
const time = new Date(Date.now() - 1234)

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  await createCommunity(false)
  bibi = await userFactory(bibiBloxberg)
  peter = await userFactory(peterLustig)
  bob = await userFactory(bobBaumeister)
  await creationFactory(
    {
      email: bibi.emailContact.email,
      amount: 1000,
      memo: 'Herzlich Willkommen bei Gradido!',
      contributionDate: nMonthsBefore(new Date()),
      confirmed: true,
      moveCreationDate: 12,
    },
    bibi,
    peter,
  )
  // an open link holds part of the balance back
  await transactionLinkFactory(
    {
      email: bibi.emailContact.email,
      amount: 100,
      memo: 'Danke für die Suppe!',
      createdAt: new Date(time.getTime() - 86_400_789),
    },
    bibi.id,
  )
  // a link without any booking: no balance to hold back from
  await transactionLinkFactory(
    {
      email: peter.emailContact.email,
      amount: 10,
      memo: 'Danke für den Tee!',
      createdAt: new Date(time.getTime() - 60_000),
    },
    peter.id,
  )
  native = hasNativeMysql
    ? new NativeDatabase({
        host: CONFIG.DB_HOST,
        port: CONFIG.DB_PORT,
        user: CONFIG.DB_USER,
        password: CONFIG.DB_PASSWORD,
        database: CONFIG.DB_DATABASE,
      })
    : undefined
})

afterAll(async () => {
  native?.close()
  await db.destroy()
})

describe.each([
  ['drizzle', () => new UserRepository()],
  ...(hasNativeMysql
    ? [['native', () => new NativeUserRepository(new NativeUserQueries(native!))] as const]
    : []),
] as const)('UserRepository, %s', (_, make) => {
  it.each([
    ['with an open link', () => peter],
    ['without links', () => bob],
  ])('answers 0 for a member without bookings, %s', async (_, member) => {
    expect(await make().balanceAt(member().id, time)).toMatchObject({
      linkCount: 0,
      lastTransaction: false,
    })
    expect((await make().balanceAt(member().id, time)).balance.toString()).toBe('0')
  })

  it('answers the last booking decayed, less the open link, to the cent', async () => {
    const { balance, linkCount, lastTransaction } = await make().balanceAt(bibi.id, time)
    expect(lastTransaction).toBe(true)
    expect(balance.toString()).not.toBe('0')
    expect(balance.toString()).toBe((await reference.balanceAt(bibi.id, time)).balance.toString())
    expect(linkCount).toBe(1)
  })

  it('answers what the open link holds back, decayed, and its amount', async () => {
    const { linkHold, linkAmount } = await make().balanceAt(bibi.id, time)
    expect(linkAmount.toString()).toBe('100')
    expect(linkHold.isPositive()).toBe(true)
    expect(linkHold.toString()).toBe((await reference.balanceAt(bibi.id, time)).linkHold.toString())
  })

  it('leaves out a booking after the time asked for', async () => {
    // bibi's only booking: before it there is no balance, whatever links there are
    const booked = (await dbFindLastTransactionBalance(bibi.id))!.balanceDate
    const before = new Date(booked.getTime() - 60_000)
    const { balance, linkCount, lastTransaction } = await make().balanceAt(bibi.id, before)
    expect(lastTransaction).toBe(false)
    expect(balance.toString()).toBe('0')
    expect(linkCount).toBe(0)
  })

  it('counts a link redeemed after the time asked for as open then', async () => {
    const open = await make().balanceAt(bibi.id, time)
    await DbTransactionLink.update(
      { userId: bibi.id },
      { redeemedAt: new Date(time.getTime() + 60_000) },
    )
    try {
      expect(await make().balanceAt(bibi.id, time)).toEqual(open)
      const later = await make().balanceAt(bibi.id, new Date(time.getTime() + 120_000))
      expect(later.linkCount).toBe(0)
    } finally {
      await DbTransactionLink.update({ userId: bibi.id }, { redeemedAt: null })
    }
  })

  it('answers the same inside a drizzle transaction', async () => {
    const outside = await make().balanceAt(bibi.id, time)
    const inside = await drizzleDb().transaction((tx) => make().balanceAt(bibi.id, time, tx))
    expect(inside).toEqual(outside)
  })

  it.each([
    ['without a role row', () => bibi, null],
    ['with a role row', () => peter, 'ADMIN'],
  ])('answers the member %s with their role', async (_, member, role) => {
    const { id, gradidoID, createdAt } = member()
    expect(await make().authUserByGradidoId(gradidoID)).toEqual({
      id,
      role,
      supportDuty: false,
      creationAllowed: true,
      emailChecked: true,
      createdAt,
    })
  })

  it('answers whether the address is confirmed', async () => {
    await dbUserContactUpdateField(bibi.emailId, 'emailChecked', false)
    try {
      expect((await make().authUserByGradidoId(bibi.gradidoID))?.emailChecked).toBe(false)
    } finally {
      await dbUserContactUpdateField(bibi.emailId, 'emailChecked', true)
    }
  })

  it('answers null for a gradido id no member has', async () => {
    expect(
      await make().authUserByGradidoId(Uuid.parse('6f1c4ad5-4e5b-4c2a-9a0e-3f3c6f6b8e11')),
    ).toBeNull()
  })

  it.each([
    ['deleted', 'deletedAt', new Date(), null],
    ['of another community', 'foreign', true, false],
  ] as const)("counts the community's own accounts, not one %s", async (_, field, on, off) => {
    expect(await make().countUsers()).toBe(3)
    await dbUserUpdateField(bob.id, field, on)
    try {
      expect(await make().countUsers()).toBe(2)
    } finally {
      await dbUserUpdateField(bob.id, field, off)
    }
  })

  it("counts the community's deleted accounts as well where asked to, not one of another community", async () => {
    await dbUserUpdateField(bob.id, 'deletedAt', new Date())
    await dbUserUpdateField(peter.id, 'foreign', true)
    try {
      expect(await make().countUsers(true)).toBe(2)
      expect(await make().countUsers()).toBe(1)
    } finally {
      await dbUserUpdateField(bob.id, 'deletedAt', null)
      await dbUserUpdateField(peter.id, 'foreign', false)
    }
  })

  describe('findFullUserByGradidoId', () => {
    it('answers the member without a role row, with their address and position', async () => {
      await dbUserUpdateField(bibi.id, 'location', {
        type: 'Point',
        coordinates: [8.5417, 47.3769],
      })
      try {
        const full = await make().findFullUserByGradidoId(bibi.gradidoID)
        // every column, keyed and typed as drizzle reads them: the native side builds its own
        expect(full).toEqual(await reference.findFullUserByGradidoId(bibi.gradidoID))
        expect(full).toMatchObject({
          id: bibi.id,
          location: { type: 'Point', coordinates: [8.5417, 47.3769] },
          emailContact: { email: bibi.emailContact.email },
          role: null,
        })
      } finally {
        await dbUserUpdateField(bibi.id, 'location', null)
      }
    })

    it('answers a member whose text needs a larger arena than a usual row', async () => {
      // about_me is TEXT: up to 64 KB, where a usual row has a few hundred bytes of text
      await dbUserUpdateField(bibi.id, 'aboutMe', 'ä'.repeat(3000))
      try {
        const full = await make().findFullUserByGradidoId(bibi.gradidoID)
        expect(full).toEqual(await reference.findFullUserByGradidoId(bibi.gradidoID))
        expect(full?.aboutMe).toHaveLength(3000)
      } finally {
        await dbUserUpdateField(bibi.id, 'aboutMe', null)
      }
    })

    it('answers a member whose about_me fills its TEXT column', async () => {
      // 65535 bytes, the most a TEXT holds: past the pool's largest grade, an arena from the host
      await dbUserUpdateField(bibi.id, 'aboutMe', 'a'.repeat(65535))
      try {
        const full = await make().findFullUserByGradidoId(bibi.gradidoID)
        expect(full).toEqual(await reference.findFullUserByGradidoId(bibi.gradidoID))
        expect(full?.aboutMe).toHaveLength(65535)
      } finally {
        await dbUserUpdateField(bibi.id, 'aboutMe', null)
      }
    })

    it('answers every one of many reads at once with its own member', async () => {
      // the native reads take and give back their arenas on several threads at the same time
      const members = [bibi, peter, bob]
      const expected = await Promise.all(
        members.map((member) => reference.findFullUserByGradidoId(member.gradidoID)),
      )
      const repository = make()
      const answers = await Promise.all(
        // the drizzle pool queues at most 100 beside its 20 connections (AppDatabase.ts)
        Array.from({ length: 100 }, (_, i) =>
          repository.findFullUserByGradidoId(members[i % members.length].gradidoID),
        ),
      )
      answers.forEach((answer, i) => expect(answer).toEqual(expected[i % members.length]))
    })

    it('answers the member with their role row', async () => {
      const full = await make().findFullUserByGradidoId(peter.gradidoID)
      expect(full).toEqual(await reference.findFullUserByGradidoId(peter.gradidoID))
      expect(full).toMatchObject({ id: peter.id, location: null, role: { role: 'ADMIN' } })
    })

    it('answers null for a gradido id no member has', async () => {
      expect(
        await make().findFullUserByGradidoId(Uuid.parse('6f1c4ad5-4e5b-4c2a-9a0e-3f3c6f6b8e11')),
      ).toBeNull()
    })

    it.each([
      ['deleted', { deletedAt: new Date() }, { deletedAt: null }],
      ['foreign', { foreign: true }, { foreign: false }],
    ])('answers null for a member who is %s', async (_, change, back) => {
      await DbUser.update({ id: bob.id }, change)
      try {
        expect(await make().findFullUserByGradidoId(bob.gradidoID)).toBeNull()
      } finally {
        await DbUser.update({ id: bob.id }, back)
      }
    })
  })
})
