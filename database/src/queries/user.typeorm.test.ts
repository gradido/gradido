// AI-GENERATED — not an architecture reference

import { User as DbUser } from '..'
import { AppDatabase } from '../AppDatabase'
import { createCommunity } from '../seeds/community'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'
import { dbSaveUser, dbSetCreationAllowed } from './user.typeorm'

const db = AppDatabase.getInstance()

beforeAll(async () => {
  await db.init()
})
afterAll(async () => {
  await db.destroy()
})

describe('user.typeorm.queries', () => {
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
})
