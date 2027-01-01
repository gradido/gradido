// AI-GENERATED — not an architecture reference

import { eq } from 'drizzle-orm'
import { Order, Uuid } from 'shared'
import { User as DbUser } from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { AccountState, RoleNames } from '../enum'
import { userRolesTable } from '../schemas/drizzle.schema'
import { createCommunity } from '../seeds/community'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { peterLustig } from '../seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '../seeds/users/raeuber-hotzenplotz'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'
import { dbInsertUser } from './user'
import {
  dbFindAdminUsersPage,
  dbFindUsers,
  dbFindUsersByIds,
  dbFindUsersWithEmailContactPage,
  dbSaveUser,
  dbSetCreationAllowed,
} from './user.typeorm'
import { dbInsertUserRoles } from './userRoles'

const db = AppDatabase.getInstance()

beforeAll(async () => {
  await db.init()
})
afterAll(async () => {
  await db.destroy()
})

describe('user.typeorm.queries', () => {
  describe('dbFindUsersByIds', () => {
    let bibi: DbUser
    let peter: DbUser
    let bob: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      peter = await userFactory(peterLustig)
      bob = await userFactory(bobBaumeister)
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
    })

    it('answers the rows for the ids, and nothing for an empty list', async () => {
      const rows = await dbFindUsersByIds([bibi.id, peter.id])
      expect(rows.map((row) => row.id).sort()).toEqual([bibi.id, peter.id].sort())
      expect(await dbFindUsersByIds([])).toEqual([])
    })

    it('leaves a deleted member out unless asked to keep them', async () => {
      const living = await dbFindUsersByIds([bibi.id, bob.id])
      expect(living.map((row) => row.id)).toEqual([bibi.id])
      const all = await dbFindUsersByIds([bibi.id, bob.id], { withDeleted: true })
      expect(all.map((row) => row.id).sort()).toEqual([bibi.id, bob.id].sort())
      expect(all.find((row) => row.id === bob.id)?.deletedAt).not.toBeNull()
    })
  })

  // What the search finds in a member is `dbFindUserIdsWithEveryWord`'s test, its filters the
  // resolver's.
  describe('dbFindUsers', () => {
    let bibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      bibi = await userFactory(bibiBloxberg, await createCommunity(false))
      // a member of another community, stored with a name as they were at first
      await dbInsertUser({
        foreign: true,
        accountState: AccountState.FOREIGN,
        gradidoId: Uuid.parse('11111111-2222-4333-8444-000000000002'),
        communityUuid: Uuid.parse('99999999-2222-4333-8444-555555555555'),
        alias: 'bibiAway',
        firstName: 'Bibi',
        lastName: 'Away',
      })
    })

    it.each(['', 'bibi'])('lists own members only for "%s"', async (text) => {
      const [users, count] = await dbFindUsers(['id'], text, null, 1, 25, Order.DESC)
      expect([count, users.map(({ id }) => id)]).toEqual([1, [bibi.id]])
    })

    it('finds nobody where a text turns up in a member of another community alone', async () => {
      expect(await dbFindUsers(['id'], 'away', null, 1, 25, Order.DESC)).toEqual([[], 0])
    })
  })

  describe('dbSaveUser', () => {
    let bibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
    })

    it('writes the changed row', async () => {
      bibi.language = 'en'
      await dbSaveUser(bibi)

      expect((await DbUser.findOneByOrFail({ id: bibi.id })).language).toBe('en')
    })

    // The e-mail change moves `email_id` inside one transaction together with the contact
    // row; a save that ignored the manager would slip out of that transaction.
    it('writes through a given manager, inside its transaction', async () => {
      const runner = db.getDataSource().createQueryRunner()
      await runner.connect()
      await runner.startTransaction()
      bibi.language = 'fr'
      await dbSaveUser(bibi, runner.manager)
      await runner.rollbackTransaction()
      await runner.release()

      expect((await DbUser.findOneByOrFail({ id: bibi.id })).language).toBe('en')
    })
  })

  describe('dbSetCreationAllowed', () => {
    let before: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      await userFactory(bibiBloxberg)
      before = (await DbUser.find())[0]
    })

    it('starts as a person who may create, and switches off and on again', async () => {
      // The column's default is the sentence for every existing account.
      expect(before.creationAllowed).toBe(true)

      const off = await dbSetCreationAllowed(before.id, false, db.getDataSource().manager)
      expect(off.success).toBe(true)
      expect((await DbUser.findOneByOrFail({ id: before.id })).creationAllowed).toBe(false)

      const on = await dbSetCreationAllowed(before.id, true, db.getDataSource().manager)
      expect(on.success).toBe(true)
      const after = await DbUser.findOneByOrFail({ id: before.id })
      expect(after.creationAllowed).toBe(true)
      // Nothing else moved.
      expect(after.emailId).toBe(before.emailId)
      expect(after.firstName).toBe(before.firstName)
    })

    it('counts writing the value the row already holds as a success', async () => {
      expect(
        (await dbSetCreationAllowed(before.id, true, db.getDataSource().manager)).success,
      ).toBe(true)
    })

    it('reports an id nobody has as not found', async () => {
      const result = await dbSetCreationAllowed(424242, false, db.getDataSource().manager)
      expect(result.success).toBe(false)
    })

    it('writes through a given manager, so a rolled-back transaction takes it back', async () => {
      // The throw below is the rollback; anything else out of the block is a real failure.
      await expect(
        db.getDataSource().transaction(async (manager) => {
          expect((await dbSetCreationAllowed(before.id, false, manager)).success).toBe(true)
          throw new Error('roll it back')
        }),
      ).rejects.toThrow('roll it back')
      expect((await DbUser.findOneByOrFail({ id: before.id })).creationAllowed).toBe(true)
    })
  })

  // Pages are only pages over a fixed order. Three members with the very same `createdAt`
  // are where an order by `createdAt` alone stops being one.
  describe('paging through members', () => {
    const sameMoment = new Date(Date.UTC(2026, 0, 1, 12, 0, 0))
    let ids: number[]

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      const members = [
        await userFactory(bibiBloxberg),
        await userFactory(bobBaumeister),
        await userFactory(raeuberHotzenplotz),
      ]
      for (const member of members) {
        await dbInsertUserRoles([{ userId: member.id, role: RoleNames.MODERATOR }])
      }
      // A member without a role, so the admin list has somebody to leave out.
      await userFactory(peterLustig)
      await drizzleDb().delete(userRolesTable).where(eq(userRolesTable.role, RoleNames.ADMIN))
      await DbUser.createQueryBuilder().update().set({ createdAt: sameMoment }).execute()
      ids = members.map((member) => member.id).sort((a, b) => a - b)
    })

    it('lists the moderators newest first, and equal timestamps by id the same way', async () => {
      const [first, count] = await dbFindAdminUsersPage(1, 2, Order.DESC)
      const [second] = await dbFindAdminUsersPage(2, 2, Order.DESC)
      expect(count).toBe(3)
      expect(first.map((user) => user.id)).toEqual([ids[2], ids[1]])
      expect(second.map((user) => user.id)).toEqual([ids[0]])

      const [ascending] = await dbFindAdminUsersPage(1, 3, Order.ASC)
      expect(ascending.map((user) => user.id)).toEqual(ids)
    })

    it('walks every member with an address exactly once, by id', async () => {
      const [first, count] = await dbFindUsersWithEmailContactPage(0, 3)
      const [second] = await dbFindUsersWithEmailContactPage(1, 3)
      expect(count).toBe(4)
      const walked = [...first, ...second].map((user) => user.id)
      expect(walked).toEqual([...walked].sort((a, b) => a - b))
      expect(new Set(walked).size).toBe(4)
    })
  })
})
