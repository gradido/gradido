import { eq } from 'drizzle-orm'
import {
  ContactOrigin,
  FirstCreationStatus,
  GradidoUnit,
  OptInType,
  Order,
  PasswordEncryptionType,
  UserContactType,
  Uuid,
} from 'shared'
import { clearLogs, getLogger } from '../../../config-schema/test/testSetup.bun'
import { clearDatabase } from '../../migration/clear'
import {
  CommunitiesSelect,
  Transaction as DbTransaction,
  User as DbUser,
  UserContact as DbUserContact,
} from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { AccountState, RoleNames } from '../enum'
import { EventType } from '../enum/EventType'
import { DBDuplicateEntryError, DBNotFoundError } from '../errorTypes'
import { userContactsTable, userRolesTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { creationFactory, nMonthsBefore } from '../seeds/factory/creation'
import { foreignReceive, transferGradidos } from '../seeds/factory/transaction'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { garrickOllivander } from '../seeds/users/garrick-ollivander'
import { peterLustig } from '../seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '../seeds/users/raeuber-hotzenplotz'
import { stephenHawking } from '../seeds/users/stephen-hawking'
import { LOG4JS_QUERIES_CATEGORY_NAME } from '.'
import { dbFindLatestEventForAffectedUser, dbInsertEvent } from './events'
import {
  dbDeleteAllRowsExceptMigrations,
  dbWaitUntilRowLockAwaited,
} from './informationSchemaTables'
import { getLastTransaction } from './transactions'
import {
  aliasExists,
  dbClearGmsRegistration,
  dbCountSearchedUsers,
  dbCountUnconfirmedVouchedAccounts,
  dbCountUsersDeleted,
  dbCountUsersDeletedByWeek,
  dbCountUsersFindable,
  dbCountUsersWithHome,
  dbFindAdminUsersPage,
  dbFindFullUserById,
  dbFindLatestArrival,
  dbFindLocalUserIds,
  dbFindLocalUserWithContactByIdentifier,
  dbFindReferrerAlias,
  dbFindUnconfirmedVouchedAccounts,
  dbFindUserByEmail,
  dbFindUserById,
  dbFindUserByIdentifier,
  dbFindUserLoginByEmail,
  dbFindUsersByIds,
  dbFindUsersWithEmailContactByIds,
  dbFindUserWithContactByEmail,
  dbFindUserWithContactById,
  dbHasGuestRegisteredByLink,
  dbInsertUser,
  dbIsHomeCommunityUserExistByUuid,
  dbLocalUserGradidoIdExist,
  dbLockUserRowDrizzle,
  dbMarkUsersGmsRegistered,
  dbRemoveUser,
  dbSelectForeignMemberGradidoIds,
  dbSelectForeignUsersPage,
  dbSelectLatestUserBalances,
  dbSelectLocalUsersPage,
  dbSelectReferralContactsByUserId,
  dbSelectSignInEmails,
  dbSelectUsersByUuids,
  dbUpdateForeignUserAlias,
  dbUpdateUserFirstCreationStatus,
  dbUpsertForeignUser,
  dbUserUpdateField,
  dbUserUpdateFields,
  dbUserUpdatePassword,
  findUserNamesByIds,
} from './user'
import { dbInsertUserAlias } from './userAliases'
import { dbUpsertUserAvatar } from './userAvatars'
import { dbInsertUserRoles } from './userRoles'

const db = AppDatabase.getInstance()
const userIdentifierLoggerName = `${LOG4JS_QUERIES_CATEGORY_NAME}.user.dbFindByIdentifier`

beforeAll(async () => {
  await db.init()
})
afterAll(async () => {
  await db.destroy()
})

describe('user.queries', () => {
  describe('aliasExists', () => {
    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      const homeCom = await createCommunity(false)
      await userFactory({ ...bibiBloxberg, alias: 'b-b' }, homeCom)
    })

    it('should return true if alias exists', async () => {
      expect(await aliasExists('b-b')).toBe(true)
    })

    it('should return true if alias exists even with deviating casing', async () => {
      expect(await aliasExists('b-B')).toBe(true)
    })

    it('should return false if alias does not exist', async () => {
      expect(await aliasExists('bibi')).toBe(false)
    })
  })

  describe('aliasExists across communities and across time', () => {
    let bibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      await createCommunity(false)
      bibi = await userFactory({ ...bibiBloxberg, alias: 'bibi-now' })
    })

    // Rows with foreign = 1 are cached copies of members of other communities. Aliases
    // are unique per community since migration 0073, so one held over there must not
    // refuse a member here - and the refusal would be unexplainable, because the row
    // that caused it appears in no member list of this community.
    it('lets a member take a name that only a cached foreign member holds', async () => {
      await dbInsertUser({
        foreign: true,
        alias: 'faraway',
        gradidoId: Uuid.parse('11111111-2222-4333-8444-555555555555'),
        communityUuid: Uuid.parse('99999999-2222-4333-8444-555555555555'),
        firstName: 'Far',
        lastName: 'Away',
      })

      expect(await aliasExists('faraway')).toBe(false)
    })

    it('refuses the name of a deleted member, as the unique key does', async () => {
      const gone = await userFactory({ ...bobBaumeister, alias: 'bob-gone' })
      await DbUser.softRemove(gone)

      expect(await aliasExists('bob-gone', bibi.id)).toBe(true)
    })

    it('refuses a name another member left behind', async () => {
      const peter = await userFactory({ ...peterLustig, alias: 'peter-now' })
      await dbInsertUserAlias({ userId: peter.id, alias: 'peter-was', origin: 'chosen' })

      expect(await aliasExists('peter-was', bibi.id)).toBe(true)
    })

    it('lets a member take back a name of their own', async () => {
      await dbInsertUserAlias({ userId: bibi.id, alias: 'bibi-was', origin: 'chosen' })

      expect(await aliasExists('bibi-was', bibi.id)).toBe(false)
      // ...and it stays blocked for everybody else.
      expect(await aliasExists('bibi-was')).toBe(true)
    })

    it('blocks a name somebody else holds in another capitalisation', async () => {
      const peter = await DbUser.findOneByOrFail({ alias: 'peter-now' })
      await dbInsertUserAlias({
        userId: peter.id,
        alias: 'Peter-Case',
        origin: 'chosen',
      })

      expect(await aliasExists('peter-case', bibi.id)).toBe(true)
    })

    // Changing a name checks and writes inside one transaction. Given it, the check asks
    // over it - which shows in a name the transaction has written and not yet committed:
    // seen through `tx`, not beside it.
    it('asks over the transaction it is given', async () => {
      await drizzleDb().transaction(async (tx) => {
        await dbInsertUserAlias({ userId: bibi.id, alias: 'bibi-pending', origin: 'chosen' }, tx)

        expect(await aliasExists('bibi-pending', undefined, tx)).toBe(true)
        expect(await aliasExists('bibi-pending')).toBe(false)
      })
    })
  })

  describe('dbFindUserLoginByEmail', () => {
    const smallPicture = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x07, 0x08])
    let bibi: DbUser
    let bob: DbUser
    let home: Uuid

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const community = await createCommunity(false)
      home = community.communityUuid
      bibi = await userFactory({ ...bibiBloxberg, role: 'ADMIN' })
      bob = await userFactory(bobBaumeister)
      await dbUpsertUserAvatar({
        userId: bibi.id,
        avatarSmall: smallPicture,
        avatarFull: smallPicture,
        mimeType: 'image/jpeg',
      })
    })

    it('answers the row, the role, the address in force and the picture in one go', async () => {
      const result = await dbFindUserLoginByEmail('bibi@bloxberg.de')

      expect(result.success).toBe(true)
      if (!result.success) {
        return
      }
      expect(result.value.id).toBe(bibi.id)
      expect(result.value.gradidoId).toEqual(bibi.gradidoID)
      expect(result.value.communityUuid).toEqual(home)
      expect(result.value.emailContact.email).toBe('bibi@bloxberg.de')
      expect(result.value.role?.role).toBe('ADMIN')
      expect(Buffer.from(result.value.avatar as Buffer).equals(smallPicture)).toBe(true)
    })

    // 0..1 for both joins, so the member without either has to come back all the same --
    // an inner join on one of them would have shut the ordinary member out of the wallet.
    it('answers a member who has neither role nor picture', async () => {
      const result = await dbFindUserLoginByEmail('bob@baumeister.de')

      expect(result.success).toBe(true)
      if (!result.success) {
        return
      }
      expect(result.value.id).toBe(bob.id)
      expect(result.value.role).toBeNull()
      expect(result.value.avatar).toBeNull()
    })

    it('reports an address nobody holds', async () => {
      const result = await dbFindUserLoginByEmail('nobody@bloxberg.de')

      expect(result.success).toBe(false)
    })

    // ⛔ The login has to tell "this account was deleted" apart from "no such address":
    // the two get different answers, and only the caller can decide that. A
    // `deleted_at IS NULL` here would turn a deleted member into an unknown one and the
    // message they were meant to read into "no user with this credentials".
    it('answers a deleted account, so the caller can say that it was deleted', async () => {
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
      try {
        const result = await dbFindUserLoginByEmail('bob@baumeister.de')

        expect(result.success).toBe(true)
        if (!result.success) {
          return
        }
        expect(result.value.deletedAt).toBeInstanceOf(Date)
      } finally {
        await DbUser.update({ id: bob.id }, { deletedAt: null })
      }
    })

    // ⛔ The whole `users` row is read here, `location` with it. mysql2 parses a geometry
    // column into `{ x, y }` before drizzle sees it, and wkx refuses that with "first
    // argument must be a string or Buffer" -- so every member who had ever saved a
    // position was answered with an exception rather than a session, and nothing about
    // the failure named the picture on a map. See customGeometry.
    it('answers a member who has saved a position, and reads it back as a point', async () => {
      await DbUser.update(
        { id: bibi.id },
        { location: { type: 'Point', coordinates: [8.6821, 50.1109] } },
      )
      try {
        const result = await dbFindUserLoginByEmail('bibi@bloxberg.de')

        expect(result.success).toBe(true)
        if (!result.success) {
          return
        }
        expect(result.value.location).toEqual({ type: 'Point', coordinates: [8.6821, 50.1109] })
      } finally {
        await DbUser.update({ id: bibi.id }, { location: null })
      }
    })

    // ⛔ The one state the row count still guards: two `users` rows naming the same address
    // row. Refused rather than resolved -- picking one would sign somebody in as whichever
    // member the database reached first. (A second role can no longer cause it:
    // user_roles.user_id is UNIQUE since migration 0135, see userRoles.test.ts.)
    it('refuses an address that two accounts point at rather than picking one', async () => {
      const bobBefore = await DbUser.findOneByOrFail({ id: bob.id })
      await DbUser.update({ id: bob.id }, { emailId: bibi.emailId })
      try {
        await expect(dbFindUserLoginByEmail('bibi@bloxberg.de')).rejects.toThrow(
          'DB_DUPLICATE_ENTRY',
        )
      } finally {
        await DbUser.update({ id: bob.id }, { emailId: bobBefore.emailId })
      }
    })

    // The address IN FORCE, which is what `users.email_id` names -- not any row that
    // carries the member's name. Signing in with an address they have moved away from
    // must not work, or a member who changed their address after a leak has changed
    // nothing.
    it('does not answer for an address the member no longer holds', async () => {
      const former = DbUserContact.create()
      former.userId = bibi.id
      former.type = bibi.emailContact.type
      former.email = 'bibi-was@bloxberg.de'
      former.emailChecked = true
      await DbUserContact.save(former)
      try {
        expect((await dbFindUserLoginByEmail('bibi-was@bloxberg.de')).success).toBe(false)
      } finally {
        await DbUserContact.delete({ id: former.id })
      }
    })
  })

  describe('dbUserUpdatePassword, dbUserUpdateField and dbUserUpdateFields', () => {
    let bibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
    })

    // Both columns, in one write. A row holding a hash derived under one scheme while the
    // column names another cannot be signed in to at all, so the two must never be able
    // to disagree.
    it('stores the password together with the scheme it was derived under', async () => {
      await dbUserUpdatePassword(bibi.id, PasswordEncryptionType.GRADIDO_ID, 4711n)

      const stored = await DbUser.findOneByOrFail({ id: bibi.id })
      expect(stored.password.toString()).toBe('4711')
      expect(stored.passwordEncryptionType).toBe(PasswordEncryptionType.GRADIDO_ID)
    })

    // setPassword activates the account with the password it sets, together with the
    // contact it confirms: in one transaction, so the write has to go through it.
    it('activates the account in the same write, inside the transaction it is given', async () => {
      await dbUserUpdateField(bibi.id, 'accountState', AccountState.REGISTERED)

      await drizzleDb().transaction(async (tx) => {
        expect(
          await dbUserUpdatePassword(
            bibi.id,
            PasswordEncryptionType.GRADIDO_ID,
            4712n,
            AccountState.ACTIVATED,
            tx,
          ),
        ).toBe(1)
        expect((await DbUser.findOneByOrFail({ id: bibi.id })).password.toString()).toBe('4711')
      })

      const stored = await DbUser.findOneByOrFail({ id: bibi.id })
      expect(stored.password.toString()).toBe('4712')
      expect(stored.accountState).toBe(AccountState.ACTIVATED)
      expect(stored.emailId).toBe(bibi.emailId)
    })

    it('counts nothing for a member nobody has', async () => {
      expect(await dbUserUpdatePassword(999999, PasswordEncryptionType.GRADIDO_ID, 1n)).toBe(0)
      expect(await dbUserUpdateFields(999999, { firstName: 'Nobody' })).toBe(0)
    })

    // A name may be NULL in the column, though the entity's type says string.
    it('writes several columns in one write, NULL included', async () => {
      expect(await dbUserUpdateFields(bibi.id, { firstName: null, lastName: 'Blocksberg' })).toBe(1)
      const stored = await DbUser.findOneByOrFail({ id: bibi.id })
      expect(stored.firstName).toBeNull()
      expect(stored.lastName).toBe('Blocksberg')
      expect(stored.emailId).toBe(bibi.emailId)
      await dbUserUpdateFields(bibi.id, { firstName: bibi.firstName, lastName: bibi.lastName })
    })

    it('writes the one named column and leaves the rest of the row alone', async () => {
      const before = await DbUser.findOneByOrFail({ id: bibi.id })

      await dbUserUpdateField(bibi.id, 'language', 'nl')

      const stored = await DbUser.findOneByOrFail({ id: bibi.id })
      expect(stored.language).toBe('nl')
      expect(stored.firstName).toBe(before.firstName)
      expect(stored.alias).toBe(before.alias)
      expect(stored.password.toString()).toBe(before.password.toString())
    })

    // declareProjectAccount writes the column and its event together or not at all.
    it('goes back with the transaction it was written in, and the event with it', async () => {
      await expect(
        drizzleDb().transaction(async (tx) => {
          expect(await dbUserUpdateField(bibi.id, 'creationAllowed', false, tx)).toBe(1)
          await dbInsertEvent(
            {
              type: EventType.PROJECT_ACCOUNT_DECLARE,
              affectedUserId: bibi.id,
              actingUserId: bibi.id,
            },
            tx,
          )
          throw new Error('roll it back')
        }),
      ).rejects.toThrow('roll it back')

      expect((await DbUser.findOneByOrFail({ id: bibi.id })).creationAllowed).toBe(true)
      expect(
        await dbFindLatestEventForAffectedUser(EventType.PROJECT_ACCOUNT_DECLARE, bibi.id),
      ).toBeNull()
    })

    // ⛔ The write half of customGeometry. A geometry column refuses a plain WKT string
    // ("Cannot get geometry object from data you send to the GEOMETRY field"): TypeORM
    // wrapped the parameter in ST_GeomFromText() itself and Drizzle does not, so the
    // custom type has to. `location` is reachable through this function -- it is a column
    // of `users` like any other -- which is what makes it worth holding down here.
    it('stores a position through the geometry column and reads it back', async () => {
      await dbUserUpdateField(bibi.id, 'location', {
        type: 'Point',
        coordinates: [8.6821, 50.1109],
      })

      const result = await dbFindUserLoginByEmail('bibi@bloxberg.de')
      expect(result.success).toBe(true)
      if (!result.success) {
        return
      }
      expect(result.value.location).toEqual({ type: 'Point', coordinates: [8.6821, 50.1109] })
      // ...and the TypeORM side reads the same row the same way, which is the point of
      // porting the transformer rather than inventing a second encoding.
      expect((await DbUser.findOneByOrFail({ id: bibi.id })).location).toEqual({
        type: 'Point',
        coordinates: [8.6821, 50.1109],
      })
    })

    // What Location2Point writes for "no position": a point with no coordinates. wkx turns
    // it into `POINT EMPTY`, which MariaDB accepts and stores as NULL -- the same "unset"
    // the column holds for every member who never set a pin. It must not raise.
    it('accepts a point without coordinates as "no position"', async () => {
      await dbUserUpdateField(bibi.id, 'location', { type: 'Point', coordinates: [] })

      const result = await dbFindUserLoginByEmail('bibi@bloxberg.de')
      expect(result.success).toBe(true)
      if (!result.success) {
        return
      }
      expect(result.value.location).toBeNull()
    })

    it('touches nobody else', async () => {
      const peter = await userFactory(peterLustig)

      await dbUserUpdateField(bibi.id, 'language', 'tr')

      expect((await DbUser.findOneByOrFail({ id: peter.id })).language).toBe(peterLustig.language)
    })
  })

  describe('dbClearGmsRegistration', () => {
    let registered: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)

      registered = await userFactory(bibiBloxberg)
      await DbUser.update(
        { id: registered.id },
        { gmsRegistered: true, gmsRegisteredAt: new Date() },
      )
    })

    it('forgets that the GMS holds the member', async () => {
      const result = await dbClearGmsRegistration(registered.id)

      expect(result.success).toBe(true)
      const stored = await DbUser.findOneByOrFail({ id: registered.id })
      expect(stored.gmsRegistered).toBe(false)
      expect(stored.gmsRegisteredAt).toBeNull()
    })

    it('succeeds when the member already counted as not registered', async () => {
      await dbClearGmsRegistration(registered.id)

      // Writing the value that is already there still matches the row, and matching is
      // what the result reports - mysql2 connects with FOUND_ROWS.
      await expect(dbClearGmsRegistration(registered.id)).resolves.toEqual({ success: true })
    })

    it('reports a member that does not exist', async () => {
      const result = await dbClearGmsRegistration(registered.id + 1000)

      expect(result.success).toBe(false)
    })
  })

  describe('dbUpdateUserFirstCreationStatus', () => {
    let member: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      member = await userFactory(bibiBloxberg)
    })

    it('claims the process of a member who has not started, once', async () => {
      const claimed = await dbUpdateUserFirstCreationStatus(
        member.id,
        null,
        FirstCreationStatus.SUBMITTED,
      )
      expect(claimed.success).toBe(true)
      // The second tab, one Save later: the row is no longer in the state it expects.
      const again = await dbUpdateUserFirstCreationStatus(
        member.id,
        null,
        FirstCreationStatus.SUBMITTED,
      )
      expect(again.success).toBe(false)
      if (!again.success) {
        expect(again.error).toBeInstanceOf(DBNotFoundError)
      }
      const stored = await DbUser.findOneByOrFail({ id: member.id })
      expect(stored.firstCreationStatus).toBe(FirstCreationStatus.SUBMITTED)
    })

    it('moves forward only from the state it is expected to be in', async () => {
      const done = await dbUpdateUserFirstCreationStatus(
        member.id,
        FirstCreationStatus.SUBMITTED,
        FirstCreationStatus.DONE,
      )
      expect(done.success).toBe(true)
      // A late writer that still believes the process is SUBMITTED after it has moved on
      // finds nothing -- the whole protection against a model answer arriving after the
      // deadline.
      const late = await dbUpdateUserFirstCreationStatus(
        member.id,
        FirstCreationStatus.SUBMITTED,
        FirstCreationStatus.IN_REVIEW,
      )
      expect(late.success).toBe(false)
      const stored = await DbUser.findOneByOrFail({ id: member.id })
      expect(stored.firstCreationStatus).toBe(FirstCreationStatus.DONE)
    })

    it('reports a member that does not exist', async () => {
      const result = await dbUpdateUserFirstCreationStatus(
        member.id + 1000,
        null,
        FirstCreationStatus.SUBMITTED,
      )
      expect(result.success).toBe(false)
    })
  })

  describe('dbIsHomeCommunityUserExistByUuid', () => {
    const PEER = Uuid.parse('33333333-3333-4333-8333-333333333333')
    const FOREIGN = Uuid.parse('55555555-5555-4555-8555-555555555551')
    let bibi: DbUser
    let bob: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      bob = await userFactory(bobBaumeister)
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
      // a member of another community, filed here without a contact
      const foreign = DbUser.create()
      foreign.foreign = true
      foreign.alias = 'FarAway'
      foreign.communityUuid = PEER
      foreign.gradidoID = FOREIGN
      await foreign.save()
    })

    it('is true for a member of this community', async () => {
      expect(await dbIsHomeCommunityUserExistByUuid(bibi.gradidoID)).toBe(true)
    })

    it('is false for a gradido id nobody has', async () => {
      expect(
        await dbIsHomeCommunityUserExistByUuid(Uuid.parse('00000000-0000-4000-8000-000000000000')),
      ).toBe(false)
    })

    it('is false for a member of another community', async () => {
      expect(await dbIsHomeCommunityUserExistByUuid(FOREIGN)).toBe(false)
    })

    it('is false for a member whose account is deleted', async () => {
      expect(await dbIsHomeCommunityUserExistByUuid(bob.gradidoID)).toBe(false)
    })
  })

  describe('dbSelectUsersByUuids', () => {
    const OTHER = Uuid.parse('99999999-9999-4999-8999-999999999999')
    let bibi: DbUser
    let bob: DbUser
    let stored: DbUser
    let home: Uuid

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const community = await createCommunity(false)
      home = community.communityUuid
      bibi = await userFactory(bibiBloxberg)
      bob = await userFactory(bobBaumeister)
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
      // A member of another community the federation stored a row for.
      stored = new DbUser()
      stored.gradidoID = Uuid.parse('aaaaaaaa-1111-2222-3333-444444444444')
      stored.communityUuid = OTHER
      stored.alias = 'storedOne'
      stored.foreign = true
      stored = await stored.save()
    })

    const pairOf = (user: DbUser) => ({
      communityUuid: user.communityUuid,
      gradidoId: user.gradidoID,
    })

    it('finds the rows of the pairs, deleted and stored members included', async () => {
      const rows = await dbSelectUsersByUuids([pairOf(bibi), pairOf(bob), pairOf(stored)])
      expect(rows.map((row) => row.id).sort((a, b) => a - b)).toEqual(
        [bibi.id, bob.id, stored.id].sort((a, b) => a - b),
      )
      const bobRow = rows.find((row) => row.id === bob.id)
      expect(bobRow?.deletedAt).toBeInstanceOf(Date)
      expect(rows.find((row) => row.id === stored.id)).toMatchObject({
        communityUuid: OTHER,
        alias: 'storedOne',
        deletedAt: null,
      })
    })

    it('finds a pair written in capitals, and hands it back as the row spells it', async () => {
      const [row] = await dbSelectUsersByUuids([
        {
          communityUuid: Uuid.parse(home.toString().toUpperCase()),
          gradidoId: Uuid.parse(bibi.gradidoID.toString().toUpperCase()),
        },
      ])
      expect(row).toMatchObject({ id: bibi.id, communityUuid: home, gradidoId: bibi.gradidoID })
    })

    it('leaves out a pair without a row, and takes the whole pair', async () => {
      expect(
        await dbSelectUsersByUuids([
          { communityUuid: home, gradidoId: Uuid.parse('00000000-0000-0000-0000-000000000000') },
          // bibi's id in another community is another person, and nobody.
          { communityUuid: OTHER, gradidoId: bibi.gradidoID },
        ]),
      ).toEqual([])
    })

    it('answers nothing for no pairs', async () => {
      expect(await dbSelectUsersByUuids([])).toEqual([])
    })
  })

  describe('dbSelectForeignMemberGradidoIds', () => {
    const PEER = Uuid.parse('33333333-3333-4333-8333-333333333333')
    const OTHER_PEER = Uuid.parse('44444444-4444-4444-8444-444444444444')
    const FIRST = Uuid.parse('55555555-5555-4555-8555-555555555551')
    const SECOND = Uuid.parse('55555555-5555-4555-8555-555555555552')
    const ELSEWHERE = Uuid.parse('55555555-5555-4555-8555-555555555553')
    const NOT_FOREIGN = Uuid.parse('55555555-5555-4555-8555-555555555554')
    const DELETED = Uuid.parse('55555555-5555-4555-8555-555555555555')

    /** A `users` row the way core and federation `storeForeignUser` write one: no contact. */
    const storedRow = async (communityUuid: Uuid, gradidoID: Uuid, foreign = true) => {
      const row = DbUser.create()
      row.foreign = foreign
      // Every row carries a name (`users.alias` is NOT NULL): a foreign one the name its
      // community sent.
      row.alias = foreign ? `far${gradidoID.toString().slice(-2)}` : 'notForeign'
      row.communityUuid = communityUuid
      row.gradidoID = gradidoID
      return await row.save()
    }

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await storedRow(PEER, FIRST)
      await storedRow(OTHER_PEER, ELSEWHERE)
      await storedRow(PEER, SECOND)
      // Not a state the code writes -- this community's members carry the home uuid -- but
      // the dates of a member of THIS community must never be asked of another one, and a
      // query that only looked at the uuid would do exactly that.
      await storedRow(PEER, NOT_FOREIGN, false)
      const deleted = await storedRow(PEER, DELETED)
      await DbUser.update({ id: deleted.id }, { deletedAt: new Date() })
    })

    it('names the stored members of that community, in the order they were stored', async () => {
      expect(await dbSelectForeignMemberGradidoIds(PEER)).toEqual([FIRST, SECOND])
      expect(await dbSelectForeignMemberGradidoIds(OTHER_PEER)).toEqual([ELSEWHERE])
    })

    it('names nobody for a community it holds no rows for', async () => {
      expect(
        await dbSelectForeignMemberGradidoIds(Uuid.parse('66666666-6666-4666-8666-666666666666')),
      ).toEqual([])
    })
  })

  /**
   * E-034: the first chat message from a member of another community files them here, the way
   * the receiving side of a transfer files its sender -- foreign, the pair, the alias.
   */
  describe('dbUpsertForeignUser and dbUpdateForeignUserAlias', () => {
    const PEER = Uuid.parse('77777777-7777-4777-8777-777777777777')
    const NEWCOMER = Uuid.parse('88888888-8888-4888-8888-888888888881')
    const TWICE = Uuid.parse('88888888-8888-4888-8888-888888888882')
    const RENAMED = Uuid.parse('88888888-8888-4888-8888-888888888883')
    const HOLDER = Uuid.parse('88888888-8888-4888-8888-888888888884')
    let home: Uuid
    let bibi: DbUser

    const rowOf = (gradidoID: Uuid) => DbUser.findOneOrFail({ where: { gradidoID } })

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      home = (await createCommunity(false)).communityUuid
      bibi = await userFactory(bibiBloxberg)
    })

    it('files an unknown member as foreign, with the pair and the alias, nothing else', async () => {
      const filed = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: NEWCOMER,
        alias: 'newcomer',
      })

      const row = await rowOf(NEWCOMER)
      expect(filed).toEqual({ success: true, value: row.id })
      expect(row).toMatchObject({
        foreign: true,
        communityUuid: PEER,
        gradidoID: NEWCOMER,
        alias: 'newcomer',
        firstName: null,
        lastName: null,
        emailId: null,
      })
    })

    // Two first messages at the same moment: the second insert meets the first row.
    it('files one row for a pair that is on file already, and hands back its id', async () => {
      const first = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: TWICE,
        alias: 'twice',
      })
      const second = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: TWICE,
        alias: 'twiceAgain',
      })

      expect(second).toEqual(first)
      expect(await DbUser.count({ where: { gradidoID: TWICE } })).toBe(1)
      expect((await rowOf(TWICE)).alias).toBe('twiceAgain')
    })

    // Every further transfer with the same member: nothing on the row changes.
    it('hands back the id of a pair that is on file with the same alias', async () => {
      const member = { communityUuid: PEER, gradidoId: Uuid.v4(), alias: 'unchanged' }
      const first = await dbUpsertForeignUser(member)

      expect(first).toEqual({ success: true, value: expect.any(Number) })
      // somebody else in between: the id must be the member's, not the last one inserted
      const other = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: Uuid.v4(),
        alias: 'inBetween',
      })
      expect(other).toEqual({ success: true, value: expect.any(Number) })
      expect(other).not.toEqual(first)
      expect(await dbUpsertForeignUser(member)).toEqual(first)
    })

    // A member of this community is a programmer error on the caller's side, not a runtime case.
    it('never turns a member of this community into a foreign one', async () => {
      await expect(
        dbUpsertForeignUser({ communityUuid: home, gradidoId: bibi.gradidoID, alias: 'notBibi' }),
      ).rejects.toThrow('home community')

      expect(await rowOf(bibi.gradidoID)).toMatchObject({ id: bibi.id, foreign: false })
      expect(await DbUser.count({ where: { gradidoID: bibi.gradidoID } })).toBe(1)
    })

    it('sets the alias of a foreign row, and takes the same alias again as done', async () => {
      const filed = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: RENAMED,
        alias: 'renamed',
      })
      if (!filed.success) {
        throw filed.error
      }

      expect(await dbUpdateForeignUserAlias(filed.value, 'anna')).toEqual({ success: true })
      expect((await rowOf(RENAMED)).alias).toBe('anna')
      expect(await dbUpdateForeignUserAlias(filed.value, 'annaFar')).toEqual({ success: true })
      expect(await dbUpdateForeignUserAlias(filed.value, 'annaFar')).toEqual({ success: true })
      expect((await rowOf(RENAMED)).alias).toBe('annaFar')
    })

    // An alias stays its member's for good: a community that sends it for another one broke the rule.
    it('keeps the alias a row had when another row of that community holds the new one', async () => {
      const holder = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: HOLDER,
        alias: 'taken',
      })
      if (!holder.success) {
        throw holder.error
      }
      const renamed = await rowOf(RENAMED)

      const updated = await dbUpdateForeignUserAlias(renamed.id, 'taken')

      expect(updated).toEqual({ success: false, error: expect.any(DBDuplicateEntryError) })
      expect((await rowOf(RENAMED)).alias).toBe('annaFar')
      expect((await rowOf(HOLDER)).alias).toBe('taken')
    })

    it('files nothing for a newcomer under an alias another row of that community holds', async () => {
      const newcomer = Uuid.v4()

      const filed = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: newcomer,
        alias: 'taken',
      })

      expect(filed).toEqual({ success: false, error: expect.any(DBDuplicateEntryError) })
      expect(await DbUser.count({ where: { gradidoID: newcomer } })).toBe(0)
      expect((await rowOf(HOLDER)).alias).toBe('taken')
    })

    it('keeps the alias of a known pair when another row of that community holds the new one', async () => {
      const filed = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: RENAMED,
        alias: 'taken',
      })

      expect(filed).toEqual({ success: false, error: expect.any(DBDuplicateEntryError) })
      expect((await rowOf(RENAMED)).alias).toBe('annaFar')
      expect((await rowOf(HOLDER)).alias).toBe('taken')
    })

    // The name is taken within its community only (`alias_key` is alias + community).
    it('files a member of another community under an alias this community holds', async () => {
      const namesake = Uuid.v4()

      const filed = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: namesake,
        alias: bibi.alias,
      })

      expect(filed).toEqual({ success: true, value: expect.any(Number) })
      expect((await rowOf(namesake)).alias).toBe(bibi.alias)
    })

    it('writes no alias onto a member of this community', async () => {
      const updated = await dbUpdateForeignUserAlias(bibi.id, 'notBibi')

      expect(updated).toEqual({ success: false, error: expect.any(DBNotFoundError) })
      expect((await rowOf(bibi.gradidoID)).alias).toBe(bibi.alias)
    })
  })

  // TypeORM left deleted accounts out of every one of these without being asked (the
  // entity's `@DeleteDateColumn`); Drizzle has to be told. Each describe below holds one
  // deleted member for exactly that reason.
  describe('findUserNamesByIds', () => {
    let bibi: DbUser
    let peter: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      peter = await userFactory(peterLustig)
      await DbUser.update({ id: peter.id }, { deletedAt: new Date() })
    })

    it('answers the real name by id, and leaves a deleted account out', async () => {
      const names = await findUserNamesByIds([bibi.id, peter.id])
      expect(names).toEqual(new Map([[bibi.id, 'Bibi Bloxberg']]))
    })

    it('answers an empty map for an empty list', async () => {
      expect(await findUserNamesByIds([])).toEqual(new Map())
    })
  })

  describe('dbSelectLocalUsersPage', () => {
    let michaelMueller: DbUser
    let michaelMerz: DbUser
    let peter: DbUser

    const insertAddress = (
      userId: number,
      email: string,
      {
        deletedAt = null,
        emailChecked = true,
        optIn = OptInType.EMAIL_OPT_IN_REGISTER,
      }: { deletedAt?: Date | null; emailChecked?: boolean; optIn?: OptInType } = {},
    ) =>
      drizzleDb().insert(userContactsTable).values({
        userId,
        email,
        type: UserContactType.USER_CONTACT_EMAIL,
        emailChecked,
        emailOptInTypeId: optIn,
        deletedAt,
      })

    const found = async (...words: string[]) => {
      const { count, users } = await dbSelectLocalUsersPage(words.join(' '), null, 1, 25, Order.ASC)
      expect(count).toBe(users.length)
      return users.map(({ id }) => id).sort()
    }

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const homeCom = await createCommunity(false)
      michaelMueller = await userFactory(
        {
          ...bibiBloxberg,
          firstName: 'Michael E.',
          lastName: 'Müller',
          email: 'willkommen@dorf.example',
          alias: 'MichaelEM',
        },
        homeCom,
      )
      michaelMerz = await userFactory(
        {
          ...bobBaumeister,
          firstName: 'Michael',
          lastName: 'Merz',
          email: 'honey@melon.example',
          alias: 'MichaelM',
        },
        homeCom,
      )
      peter = await userFactory(peterLustig, homeCom)
    })

    it('finds a member by two words, past what stands between them, in either order', async () => {
      expect(await found('michael', 'müller')).toEqual([michaelMueller.id])
      expect(await found('müller', 'michael')).toEqual([michaelMueller.id])
      expect(await found('michael', 'e.', 'müller')).toEqual([michaelMueller.id])
    })

    it('finds everybody a single word turns up in', async () => {
      expect(await found('michael')).toEqual([michaelMueller.id, michaelMerz.id].sort())
    })

    it('asks every word: one nobody here has leaves nobody', async () => {
      expect(await found('michael', 'lustig')).toEqual([])
      expect(await found('peter', 'michael')).toEqual([])
      expect(await found('michael', 'nobody-here')).toEqual([])
    })

    it('takes parts of words, whatever the capitalisation', async () => {
      expect(await found('MICH', 'mÜl')).toEqual([michaelMueller.id])
    })

    it('finds a word in the address and in the username', async () => {
      expect(await found('michael', 'willkommen')).toEqual([michaelMueller.id])
      expect(await found('merz', 'melon')).toEqual([michaelMerz.id])
      expect(await found('peterl')).toEqual([peter.id])
      expect(await found('michaelm', 'merz')).toEqual([michaelMerz.id])
    })

    it('reads every address a member holds, and not a deleted one', async () => {
      await insertAddress(michaelMueller.id, 'first-address@dorf.example')
      await insertAddress(michaelMueller.id, 'pending-address@dorf.example', {
        emailChecked: false,
        optIn: OptInType.EMAIL_OPT_IN_CHANGE,
      })
      await insertAddress(michaelMueller.id, 'gone-address@dorf.example', {
        deletedAt: new Date(),
      })
      expect(await found('michael', 'first-address')).toEqual([michaelMueller.id])
      expect(await found('michael', 'pending-address')).toEqual([michaelMueller.id])
      expect(await found('michael', 'gone-address')).toEqual([])
    })

    it('reads every name a member owned', async () => {
      const held = await dbInsertUserAlias({
        userId: peter.id,
        alias: 'peter-was',
        origin: 'chosen',
      })
      expect(held.success).toBe(true)
      expect(await found('r-wa', 'lustig')).toEqual([peter.id])
    })

    it('names a member once, however many of their rows match', async () => {
      await insertAddress(peter.id, 'same-word-one@lustig.example')
      await insertAddress(peter.id, 'same-word-two@lustig.example')
      expect(await found('same-word')).toEqual([peter.id])
    })

    it('finds a deleted member too, unless the filter says otherwise', async () => {
      const filtered = async (byDeleted: boolean) =>
        (await dbSelectLocalUsersPage('michael', { byDeleted }, 1, 25, Order.ASC)).users.map(
          ({ id }) => id,
        )
      await DbUser.update({ id: michaelMerz.id }, { deletedAt: new Date() })
      expect(await found('merz')).toEqual([michaelMerz.id])
      expect(await filtered(true)).toEqual([michaelMerz.id])
      expect(await filtered(false)).toEqual([michaelMueller.id])
      await DbUser.update({ id: michaelMerz.id }, { deletedAt: null })
    })

    it('asks the address in force whether it is confirmed', async () => {
      const filtered = async (byActivated: boolean) =>
        (await dbSelectLocalUsersPage('', { byActivated }, 1, 25, Order.ASC)).users.map(
          ({ id }) => id,
        )
      const addressInForce = { id: peter.emailId! }
      await DbUserContact.update(addressInForce, { emailChecked: false })
      expect(await filtered(false)).toEqual([peter.id])
      expect(await filtered(true)).toEqual([michaelMueller.id, michaelMerz.id])
      await DbUserContact.update(addressInForce, { emailChecked: true })
    })

    it('lists own members only, a page at a time and in either order', async () => {
      await dbInsertUser({
        foreign: true,
        accountState: AccountState.FOREIGN,
        gradidoId: Uuid.parse('11111111-2222-4333-8444-000000000002'),
        communityUuid: Uuid.parse('99999999-2222-4333-8444-555555555555'),
        alias: 'michaelAway',
        firstName: 'Michael',
        lastName: 'Away',
      })
      const page = async (text: string, currentPage: number, order: Order) => {
        const { count, users } = await dbSelectLocalUsersPage(text, null, currentPage, 2, order)
        return [count, users.map(({ id }) => id)]
      }
      expect(await page('', 1, Order.ASC)).toEqual([3, [michaelMueller.id, michaelMerz.id]])
      expect(await page('', 2, Order.ASC)).toEqual([3, [peter.id]])
      expect(await page('michael', 1, Order.DESC)).toEqual([2, [michaelMerz.id, michaelMueller.id]])
      expect(await page('away', 1, Order.ASC)).toEqual([0, []])
    })
  })

  describe('dbCountSearchedUsers and dbSelectForeignUsersPage', () => {
    const NOWHERE = Uuid.parse('99999999-2222-4333-8444-555555555555')
    let faraway: CommunitiesSelect
    // stored as this server stores a member of another community today: by the username alone
    let byAlias: number
    // stored before, with the name; the community is not known here any more
    let byName: number

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const homeCom = await createCommunity(false)
      faraway = await createCommunity(true)
      await userFactory(bibiBloxberg, homeCom)
      await userFactory(peterLustig, homeCom)
      await userFactory(garrickOllivander, homeCom)
      await userFactory(stephenHawking, homeCom)
      const stored = await dbUpsertForeignUser({
        communityUuid: faraway.communityUuid,
        gradidoId: Uuid.parse('11111111-2222-4333-8444-000000000001'),
        alias: 'wanderer',
      })
      byAlias = stored.success ? stored.value : 0
      await dbInsertUser({
        foreign: true,
        accountState: AccountState.FOREIGN,
        gradidoId: Uuid.parse('11111111-2222-4333-8444-000000000002'),
        communityUuid: NOWHERE,
        alias: 'peterAway',
        firstName: 'Peter',
        lastName: 'Away',
      })
      byName = (await dbSelectForeignUsersPage('away', 1, 25, Order.DESC)).users[0].userId
    })

    it('counts each own member under their tabs, and one of another community under theirs only', async () => {
      // Stephen is deleted and his address was confirmed: he counts as deleted, not as activated.
      expect(await dbCountSearchedUsers('')).toEqual({
        all: 4,
        activated: 2,
        unconfirmed: 1,
        deleted: 1,
        foreign: 2,
      })
    })

    it('counts under every tab whom the text finds', async () => {
      expect(await dbCountSearchedUsers('peter')).toEqual({
        all: 1,
        activated: 1,
        unconfirmed: 0,
        deleted: 0,
        foreign: 1,
      })
      expect(await dbCountSearchedUsers('nobody-here')).toEqual({
        all: 0,
        activated: 0,
        unconfirmed: 0,
        deleted: 0,
        foreign: 0,
      })
    })

    it('counts a deleted member as deleted where the address was never confirmed as well', async () => {
      const { userId } = (
        await drizzleDb()
          .select({ userId: userContactsTable.userId })
          .from(userContactsTable)
          .where(eq(userContactsTable.email, garrickOllivander.email!))
      )[0]
      await DbUser.update({ id: userId }, { deletedAt: new Date() })
      expect(await dbCountSearchedUsers('')).toMatchObject({ all: 4, unconfirmed: 0, deleted: 2 })
      await DbUser.update({ id: userId }, { deletedAt: null })
    })

    it('lists the members of other communities alone, with the community where it is known', async () => {
      const { count, users } = await dbSelectForeignUsersPage('', 1, 25, Order.DESC)
      expect(count).toBe(2)
      expect(users).toMatchObject([
        {
          userId: byName,
          communityUuid: NOWHERE,
          communityName: null,
          alias: 'peterAway',
          firstName: 'Peter',
          lastName: 'Away',
        },
        {
          userId: byAlias,
          communityUuid: faraway.communityUuid,
          communityName: faraway.name,
          alias: 'wanderer',
          firstName: null,
          lastName: null,
        },
      ])
      expect(users[0].createdAt).toBeInstanceOf(Date)
    })

    it('finds one stored by the username alone by a part of it', async () => {
      const { count, users } = await dbSelectForeignUsersPage('ander', 1, 25, Order.DESC)
      expect([count, users.map(({ userId }) => userId)]).toEqual([1, [byAlias]])
    })

    it('keeps one deleted here among them, and says so', async () => {
      await DbUser.update({ id: byAlias }, { deletedAt: new Date() })
      const { count, users } = await dbSelectForeignUsersPage('', 1, 25, Order.DESC)
      expect(count).toBe(2)
      expect(users.map(({ deletedAt }) => deletedAt)).toEqual([null, expect.any(Date)])
      expect(await dbCountSearchedUsers('')).toMatchObject({ all: 4, deleted: 1, foreign: 2 })
      await DbUser.update({ id: byAlias }, { deletedAt: null })
    })

    it('pages in either order, and counts them all', async () => {
      const page = async (currentPage: number, order: Order) => {
        const { count, users } = await dbSelectForeignUsersPage('', currentPage, 1, order)
        return [count, users.map(({ userId }) => userId)]
      }
      expect(await page(1, Order.DESC)).toEqual([2, [byName]])
      expect(await page(2, Order.DESC)).toEqual([2, [byAlias]])
      expect(await page(1, Order.ASC)).toEqual([2, [byAlias]])
      expect(await page(3, Order.ASC)).toEqual([2, []])
    })
  })

  // Pages are only pages over a fixed order. Three members with the very same `createdAt`
  // are where an order by `createdAt` alone stops being one.
  describe('dbFindAdminUsersPage', () => {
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
      const { users: first, count } = await dbFindAdminUsersPage(1, 2, Order.DESC)
      const { users: second } = await dbFindAdminUsersPage(2, 2, Order.DESC)
      expect(count).toBe(3)
      expect(first.map((user) => user.id)).toEqual([ids[2], ids[1]])
      expect(second.map((user) => user.id)).toEqual([ids[0]])

      const { users: ascending } = await dbFindAdminUsersPage(1, 3, Order.ASC)
      expect(ascending.map((user) => user.id)).toEqual(ids)
    })
  })

  describe('dbFindLocalUserIds and dbMarkUsersGmsRegistered', () => {
    let bibi: DbUser
    let peter: DbUser
    let bob: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      peter = await userFactory(peterLustig)
      bob = await userFactory(bobBaumeister)
    })

    it('finds the local members, all or those who allow the GMS, and nobody deleted', async () => {
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
      await DbUser.update({ id: bibi.id }, { gmsAllowed: true })
      try {
        expect((await dbFindLocalUserIds()).sort()).toEqual([bibi.id, peter.id].sort())
        expect(await dbFindLocalUserIds(true)).toEqual([bibi.id])
        await DbUser.update({ id: bibi.id }, { foreign: true })
        expect(await dbFindLocalUserIds()).toEqual([peter.id])
        expect(await dbFindLocalUserIds(true)).toEqual([])
      } finally {
        await DbUser.update({ id: bibi.id }, { foreign: false })
        await DbUser.update({ id: peter.id }, { gmsAllowed: true })
        await DbUser.update({ id: bob.id }, { deletedAt: null })
      }
    })

    it('marks exactly the given members as published', async () => {
      await dbMarkUsersGmsRegistered([bibi.id, bob.id])

      const [storedBibi, storedPeter, storedBob] = await Promise.all(
        [bibi, peter, bob].map((user) => DbUser.findOneByOrFail({ id: user.id })),
      )
      expect(storedBibi.gmsRegistered).toBe(true)
      expect(storedBibi.gmsRegisteredAt).toBeInstanceOf(Date)
      expect(storedBob.gmsRegistered).toBe(true)
      expect(storedPeter.gmsRegistered).toBe(false)
      expect(storedPeter.gmsRegisteredAt).toBeNull()
    })
  })

  describe('dbSelectLatestUserBalances', () => {
    const day = (n: number): Date => new Date(Date.UTC(2026, 7, n, 12, 0, 0))
    let bibi: DbUser
    let peter: DbUser

    beforeAll(async () => {
      await clearDatabase()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      peter = await userFactory(peterLustig)
      const bob = await userFactory(bobBaumeister)
      await creationFactory(
        {
          email: 'bibi@bloxberg.de',
          amount: 1000,
          memo: 'Herzlich Willkommen bei Gradido!',
          contributionDate: nMonthsBefore(new Date()),
          confirmed: true,
          moveCreationDate: 12,
        },
        bibi,
        peter,
      )
      await transferGradidos(bibi, peter, new GradidoUnit(100000n), 'one', day(1))
      await transferGradidos(bibi, bob, new GradidoUnit(50000n), 'two', day(2))
      await transferGradidos(peter, bibi, new GradidoUnit(20000n), 'three', day(3))
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
    })

    it('answers one row per member with bookings - their latest - newest first', async () => {
      const rows = await dbSelectLatestUserBalances()
      // bob has bookings too, but his account is deleted.
      expect(rows.map((row) => row.balanceDate)).toEqual([day(3), day(3)])
      const bibiLatest = await DbTransaction.findOneOrFail({
        where: { userId: bibi.id },
        order: { balanceDate: Order.DESC, id: Order.DESC },
      })
      const peterLatest = await DbTransaction.findOneOrFail({
        where: { userId: peter.id },
        order: { balanceDate: Order.DESC, id: Order.DESC },
      })
      // Each member's latest balance - what the statistics resolver adds up.
      expect(rows.map((row) => row.balance.gddCent || 0n).sort()).toEqual(
        [bibiLatest.balance.gddCent, peterLatest.balance.gddCent].sort(),
      )
    })
  })

  describe('dbSelectSignInEmails', () => {
    beforeAll(async () => {
      await clearDatabase()
      await createCommunity(false)
      const bibi = await userFactory(bibiBloxberg)
      const peter = await userFactory(peterLustig)
      // No password, an address never confirmed, a deleted account: none of them can sign in.
      await userFactory(bobBaumeister)
      const garrick = await userFactory(garrickOllivander)
      const stephen = await userFactory(stephenHawking)
      for (const user of [bibi, peter, garrick, stephen]) {
        await dbUserUpdatePassword(user.id, PasswordEncryptionType.GRADIDO_ID, 1n)
      }
      await creationFactory(
        {
          email: 'bibi@bloxberg.de',
          amount: 1000,
          memo: 'Herzlich Willkommen bei Gradido!',
          contributionDate: nMonthsBefore(new Date()),
          confirmed: true,
        },
        bibi,
        peter,
      )
      await transferGradidos(bibi, peter, GradidoUnit.fromNumber(50), 'one', new Date())
    })

    it('answers the members who can sign in', async () => {
      expect(await dbSelectSignInEmails()).toEqual([bibiBloxberg.email, peterLustig.email])
    })

    it('answers only those with more than the balance asked for', async () => {
      expect(await dbSelectSignInEmails(GradidoUnit.fromNumber(100))).toEqual([bibiBloxberg.email])
    })
  })

  // Two bookings at the very same moment - production had a member like that. Matching on
  // `balance_date = MAX(balance_date)` answered both rows, so the statistics counted the
  // member twice as active and added both balances.
  describe('dbSelectLatestUserBalances with two bookings at the same moment', () => {
    const FOREIGN_COMMUNITY = Uuid.parse('99999999-9999-4999-8999-999999999999')
    const moment = new Date(Date.UTC(2026, 7, 7, 12, 0, 0))
    const fromAfar = (gradidoID: Uuid) => ({
      communityUuid: FOREIGN_COMMUNITY,
      gradidoID,
      alias: `sarah${gradidoID.toString().slice(0, 4)}`,
    })
    let bibi: DbUser

    beforeAll(async () => {
      await clearDatabase()
      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      await foreignReceive(
        bibi,
        fromAfar(Uuid.parse('dddddddd-dddd-4ddd-8ddd-dddddddddddd')),
        new Date(Date.UTC(2026, 7, 1, 12, 0, 0)),
      )
      await foreignReceive(
        bibi,
        fromAfar(Uuid.parse('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')),
        moment,
        new GradidoUnit(20000n),
      )
      await foreignReceive(
        bibi,
        fromAfar(Uuid.parse('ffffffff-ffff-4fff-8fff-ffffffffffff')),
        moment,
        new GradidoUnit(30000n),
      )
    })

    it('answers the member once, with the balance of the later booking', async () => {
      const rows = await dbSelectLatestUserBalances()
      const latest = await getLastTransaction(bibi.id)

      expect(rows).toHaveLength(1)
      expect(rows[0].balanceDate).toEqual(moment)
      expect(rows[0].balance?.gddCent).toBe(latest?.balance.gddCent)
    })
  })

  describe('the referral trace', () => {
    let host: DbUser
    let stranger: DbUser
    let older: DbUser
    let newer: DbUser
    // The one home community of this block. ⚠️ Created once: `createCommunity` inserts,
    // and `communities.url` is unique, so a second call inside a test fails the insert.
    let homeCom: CommunitiesSelect | null

    /** A member who arrived over `host`, with the address state and age the case needs. */
    async function arrival(
      seed: { email?: string; alias: string; emailChecked?: boolean },
      createdAt: Date,
    ): Promise<DbUser> {
      return await userFactory({ ...seed, createdAt, referrerId: host.id }, homeCom)
    }

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      homeCom = await createCommunity(false)
      host = await userFactory({ ...bibiBloxberg, alias: 'host-bibi' }, homeCom)
      stranger = await userFactory(peterLustig, homeCom)
      older = await arrival(
        { email: 'older@arrival.de', alias: 'olderone', emailChecked: true },
        new Date('2026-01-10T10:00:00Z'),
      )
      newer = await arrival(
        { email: 'newer@arrival.de', alias: 'newerone', emailChecked: true },
        new Date('2026-02-10T10:00:00Z'),
      )
    })

    /**
     * ⛔ One rule, so one test per reader of it. The guard lives in `reachableOnTrace`,
     * which all three readers stand on -- a test only on the contact list would leave the
     * tile free to name a member as their own referrer while the list left them out, which
     * is the drift the shared condition exists to prevent.
     */
    describe('a row that names itself as its own referrer', () => {
      beforeAll(async () => {
        await DbUser.update(stranger.id, { referrerId: stranger.id })
      })
      afterAll(async () => {
        await DbUser.update(stranger.id, { referrerId: null })
      })

      it('is nobody to the tile that names who showed this member Gradido', async () => {
        await expect(dbFindReferrerAlias(stranger.id)).resolves.toBeNull()
      })

      it('is nobody to the tile that mirrors an arrival back', async () => {
        await expect(dbFindLatestArrival(stranger.id)).resolves.toBeNull()
      })

      it('is nobody to the contact list', async () => {
        await expect(dbSelectReferralContactsByUserId(stranger.id)).resolves.toEqual([])
      })
    })

    describe('dbFindReferrerAlias', () => {
      it('is the public name of whoever brought this member here', async () => {
        await expect(dbFindReferrerAlias(newer.id)).resolves.toBe('host-bibi')
      })

      it('is null for a member nobody brought', async () => {
        await expect(dbFindReferrerAlias(stranger.id)).resolves.toBeNull()
      })

      it('is null when the referrer has deleted their account', async () => {
        await DbUser.update(host.id, { deletedAt: new Date() })
        await expect(dbFindReferrerAlias(newer.id)).resolves.toBeNull()
        await DbUser.update(host.id, { deletedAt: null })
      })
    })

    describe('dbFindLatestArrival', () => {
      it('is null for a member nobody arrived over', async () => {
        await expect(dbFindLatestArrival(stranger.id)).resolves.toBeNull()
      })

      it('is the youngest arrival, and not the first one', async () => {
        await expect(dbFindLatestArrival(host.id)).resolves.toEqual({
          userId: newer.id,
          gradidoId: newer.gradidoID,
          alias: 'newerone',
          firstName: newer.firstName,
          lastName: newer.lastName,
          createdAt: newer.createdAt,
          first: false,
        })
      })

      it('says `first` when there is exactly one', async () => {
        await DbUser.update(newer.id, { referrerId: null })
        await expect(dbFindLatestArrival(host.id)).resolves.toEqual({
          userId: older.id,
          gradidoId: older.gradidoID,
          alias: 'olderone',
          firstName: older.firstName,
          lastName: older.lastName,
          createdAt: older.createdAt,
          first: true,
        })
        await DbUser.update(newer.id, { referrerId: host.id })
      })

      it('does not count an address nobody confirmed', async () => {
        const unconfirmed = await arrival(
          { email: 'unconfirmed@arrival.de', alias: 'unconfirmd', emailChecked: false },
          new Date('2026-03-10T10:00:00Z'),
        )
        // Younger than both confirmed ones, so it would win if it counted at all.
        expect(unconfirmed.createdAt.getTime()).toBeGreaterThan(newer.createdAt.getTime())
        await expect(dbFindLatestArrival(host.id)).resolves.toMatchObject({
          alias: 'newerone',
          first: false,
        })
        await DbUser.update(unconfirmed.id, { referrerId: null })
      })

      it('does not count a deleted account', async () => {
        await DbUser.update(newer.id, { deletedAt: new Date() })
        await expect(dbFindLatestArrival(host.id)).resolves.toEqual({
          userId: older.id,
          gradidoId: older.gradidoID,
          alias: 'olderone',
          firstName: older.firstName,
          lastName: older.lastName,
          createdAt: older.createdAt,
          first: true,
        })
        await DbUser.update(newer.id, { deletedAt: null })
      })

      it('greets a later arrival as the first once the earlier one is gone', async () => {
        // The decided reading of `first`: the arrivals still there, not everyone who ever
        // arrived. A closed account leaves no trace to be counted against a third party.
        await DbUser.update(older.id, { deletedAt: new Date() })
        await expect(dbFindLatestArrival(host.id)).resolves.toEqual({
          userId: newer.id,
          gradidoId: newer.gradidoID,
          alias: 'newerone',
          firstName: newer.firstName,
          lastName: newer.lastName,
          createdAt: newer.createdAt,
          first: true,
        })
        await DbUser.update(older.id, { deletedAt: null })
      })

      it('does not count a member of another community', async () => {
        await DbUser.update(newer.id, { foreign: true })
        await expect(dbFindLatestArrival(host.id)).resolves.toMatchObject({
          alias: 'olderone',
          first: true,
        })
        await DbUser.update(newer.id, { foreign: false })
      })
    })

    describe('dbSelectReferralContactsByUserId', () => {
      /**
       * The rows for one member, oldest arrival first.
       *
       * ⛔ Ordered by the DATE, not by the gradidoID: the ids are fresh uuids per run
       * (`userFactory`), so a test that sorts by them and compares against a list written
       * in any other order passes or fails by coin flip. The dates are the fixture's own
       * and are what the assertions below are written in terms of.
       */
      const traceOf = async (userId: number) =>
        (await dbSelectReferralContactsByUserId(userId)).sort(
          (a, b) => a.firstAt.getTime() - b.firstAt.getTime(),
        )

      it("names whoever showed this member Gradido, dated with the asking member's own arrival", async () => {
        const rows = await traceOf(newer.id)
        expect(rows).toHaveLength(1)
        expect(rows[0]).toEqual({
          linkedUserId: host.id,
          communityUuid: host.communityUuid,
          gradidoId: host.gradidoID,
          alias: 'host-bibi',
          deletedAt: null,
          // The day THIS contact began is the day the asking member registered, not the
          // day the other one did -- host is older than both arrivals.
          firstAt: newer.createdAt,
          lastAt: newer.createdAt,
          bookings: 0,
          origin: ContactOrigin.REFERRER,
        })
      })

      it('names everybody who came over this member, each with their own arrival date', async () => {
        const rows = await traceOf(host.id)
        expect(rows).toHaveLength(2)
        // Oldest arrival first, by the order traceOf imposes -- so the pairs below say
        // which row is which without depending on a uuid.
        expect(rows.map((row) => [row.alias, row.origin, row.bookings])).toEqual([
          ['olderone', ContactOrigin.ARRIVAL, 0],
          ['newerone', ContactOrigin.ARRIVAL, 0],
        ])
        expect(rows.map((row) => row.linkedUserId)).toEqual([older.id, newer.id])
        // One moment, not a span: each arrival carries its own registration, twice.
        expect(rows[0].firstAt).toEqual(older.createdAt)
        expect(rows[0].lastAt).toEqual(older.createdAt)
        expect(rows[1].firstAt).toEqual(newer.createdAt)
      })

      it('answers nobody for a member at neither end of the trace', async () => {
        await expect(dbSelectReferralContactsByUserId(stranger.id)).resolves.toEqual([])
      })

      /**
       * ⛔ The confirmation window, and the two directions are NOT alike in it.
       *
       * Only a confirmed arrival reaches the member who showed them Gradido (KF-013) --
       * otherwise anybody could plant themselves in a stranger's list by registering under
       * that stranger's address. The other direction has no such condition, deliberately:
       * the arriving member already reads their referrer's name off the overview tile
       * (`dbFindReferrerAlias`, which has never asked about the address either), so a
       * condition here would make the list say less than the tile -- the exact drift the
       * shared conditions exist to prevent, in the other direction.
       *
       * So the trace is one-sided while an address is unconfirmed, and the moment it is
       * confirmed both sides see each other. That is a window, not a state: an account can
       * be in it and signed in, because assisted registration (EM-013) sets a password
       * before the address is confirmed.
       */
      it('reaches the member who was shown Gradido, but not yet the one who showed it', async () => {
        const unconfirmed = await arrival(
          { email: 'unconfirmed-contact@arrival.de', alias: 'noconfirm', emailChecked: false },
          new Date('2026-03-10T10:00:00Z'),
        )
        // The inviter's side stays closed.
        const rows = await traceOf(host.id)
        expect(rows.map((row) => row.linkedUserId)).not.toContain(unconfirmed.id)
        expect(rows).toHaveLength(2)
        // The arriving member's side is open, as the tile already is.
        const theirs = await traceOf(unconfirmed.id)
        expect(theirs.map((row) => [row.linkedUserId, row.origin])).toEqual([
          [host.id, ContactOrigin.REFERRER],
        ])
        await DbUser.update(unconfirmed.id, { referrerId: null })
      })

      it('opens the inviter side the moment the address is confirmed', async () => {
        const confirming = await arrival(
          { email: 'confirming@arrival.de', alias: 'willconfirm', emailChecked: false },
          new Date('2026-04-10T10:00:00Z'),
        )
        expect((await traceOf(host.id)).map((row) => row.linkedUserId)).not.toContain(confirming.id)
        await DbUserContact.update({ userId: confirming.id }, { emailChecked: true })
        expect((await traceOf(host.id)).map((row) => row.linkedUserId)).toContain(confirming.id)
        await DbUser.update(confirming.id, { referrerId: null })
      })

      it('leaves out an arrival who has deleted their account', async () => {
        await DbUser.update(newer.id, { deletedAt: new Date() })
        const rows = await traceOf(host.id)
        expect(rows.map((row) => row.linkedUserId)).toEqual([older.id])
        await DbUser.update(newer.id, { deletedAt: null })
      })

      it('leaves out an arrival who belongs to another community', async () => {
        await DbUser.update(newer.id, { foreign: true })
        const rows = await traceOf(host.id)
        expect(rows.map((row) => row.linkedUserId)).toEqual([older.id])
        await DbUser.update(newer.id, { foreign: false })
      })

      it('leaves out a referrer who has deleted their account', async () => {
        await DbUser.update(host.id, { deletedAt: new Date() })
        await expect(dbSelectReferralContactsByUserId(newer.id)).resolves.toEqual([])
        await DbUser.update(host.id, { deletedAt: null })
      })
    })
  })

  describe('dbFindUnconfirmedVouchedAccounts', () => {
    let bob: DbUser
    let peter: DbUser
    const guests: DbUser[] = []

    // A guest who opened an account at bob's table: bob is the referrer, a password is set,
    // the address is not confirmed - PARTLY_ACTIVATED_GUARANTOR.
    const tableGuest = async (n: number, referrer: DbUser): Promise<DbUser> => {
      const guest = await userFactory({
        email: `guest${n}@table.example`,
        firstName: `First${n}`,
        lastName: `Last${n}`,
        alias: `guest${n}`,
        emailChecked: false,
        createdAt: new Date(Date.UTC(2026, 8, n, 12)),
      })
      await DbUser.update(guest.id, {
        referrerId: referrer.id,
        passwordEncryptionType: PasswordEncryptionType.GRADIDO_ID,
        accountState: AccountState.PARTLY_ACTIVATED_GUARANTOR,
      })
      return guest
    }

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      await createCommunity(false)
      bob = await userFactory(bobBaumeister)
      peter = await userFactory(peterLustig)
    })

    it('finds nobody for a member who vouches for nobody', async () => {
      await expect(dbFindUnconfirmedVouchedAccounts(bob.id)).resolves.toEqual([])
    })

    describe('with five unconfirmed guests at the table', () => {
      beforeAll(async () => {
        for (const n of [1, 2, 3, 4, 5]) {
          guests.push(await tableGuest(n, bob))
        }
      })

      it('finds all five, oldest first, with their names', async () => {
        const found = await dbFindUnconfirmedVouchedAccounts(bob.id)

        expect(found.map((guest) => guest.id)).toEqual(guests.map((guest) => guest.id))
        expect(found[0]).toEqual(
          expect.objectContaining({
            firstName: 'First1',
            lastName: 'Last1',
            alias: 'guest1',
            createdAt: new Date(Date.UTC(2026, 8, 1, 12)),
          }),
        )
      })

      // No time window: an account from months ago counts until it confirms (E-019).
      it('keeps counting a guest who has not confirmed for months', async () => {
        await DbUser.update(guests[0].id, { createdAt: new Date(Date.UTC(2026, 0, 1)) })

        expect((await dbFindUnconfirmedVouchedAccounts(bob.id)).map((guest) => guest.id)).toContain(
          guests[0].id,
        )
      })

      // A referred account from the classic registration is REGISTERED, not
      // PARTLY_ACTIVATED_GUARANTOR: it holds no password and cannot act before confirming.
      it('counts neither a classic registration nor the guests of another member', async () => {
        const classic = await userFactory({
          alias: 'ClassicG',
          email: 'classic@table.example',
          firstName: 'Classic',
          lastName: 'Guest',
          emailChecked: false,
        })
        await DbUser.update(classic.id, { referrerId: bob.id })
        const petersGuest = await tableGuest(6, peter)

        const found = (await dbFindUnconfirmedVouchedAccounts(bob.id)).map((guest) => guest.id)
        expect(found).toHaveLength(5)
        expect(found).not.toContain(classic.id)
        expect(found).not.toContain(petersGuest.id)
        expect((await dbFindUnconfirmedVouchedAccounts(peter.id)).map((g) => g.id)).toEqual([
          petersGuest.id,
        ])
      })

      it('lets a guest go who confirms, and one who is deleted', async () => {
        await DbUserContact.update(guests[1].emailId!, { emailChecked: true })
        await DbUser.update(guests[1].id, { accountState: AccountState.ACTIVATED })
        expect(await dbFindUnconfirmedVouchedAccounts(bob.id)).toHaveLength(4)

        await DbUser.update(guests[2].id, {
          deletedAt: new Date(),
          accountState: AccountState.DELETED,
        })
        const found = (await dbFindUnconfirmedVouchedAccounts(bob.id)).map((guest) => guest.id)
        expect(found).toHaveLength(3)
        expect(found).not.toContain(guests[1].id)
        expect(found).not.toContain(guests[2].id)
      })
    })
  })

  describe('dbFindFullUserById', () => {
    let peter: DbUser
    let bibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      peter = await userFactory(peterLustig)
      bibi = await userFactory(bibiBloxberg)
    })

    it('brings the role row and the address along', async () => {
      const found = await dbFindFullUserById(peter.id)
      expect(found?.id).toBe(peter.id)
      expect(found?.role?.role).toBe('ADMIN')
      expect(found?.emailContact.email).toBe(peterLustig.email)
    })

    it('answers no role for a plain member', async () => {
      const found = await dbFindFullUserById(bibi.id)
      expect(found?.id).toBe(bibi.id)
      expect(found?.role).toBeNull()
    })

    it('answers null for an id nobody has', async () => {
      expect(await dbFindFullUserById(999999, true)).toBeNull()
    })

    it('finds a deleted member only when asked for', async () => {
      await DbUser.update(bibi.id, { deletedAt: new Date() })
      expect(await dbFindFullUserById(bibi.id)).toBeNull()
      expect((await dbFindFullUserById(bibi.id, true))?.deletedAt).toBeInstanceOf(Date)
      await DbUser.update(bibi.id, { deletedAt: null })
    })

    it('answers null for a foreign member, deleted ones included or not', async () => {
      await DbUser.update(bibi.id, { foreign: true })
      expect(await dbFindFullUserById(bibi.id)).toBeNull()
      expect(await dbFindFullUserById(bibi.id, true)).toBeNull()
      await DbUser.update(bibi.id, { foreign: false })
    })
  })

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
      const all = await dbFindUsersByIds([bibi.id, bob.id], true)
      expect(all.map((row) => row.id).sort()).toEqual([bibi.id, bob.id].sort())
      expect(all.find((row) => row.id === bob.id)?.deletedAt).not.toBeNull()
    })
  })

  describe('dbFindUsersWithEmailContactByIds', () => {
    it('answers own members with their address, nobody deleted and nobody of another community', async () => {
      await dbDeleteAllRowsExceptMigrations()
      await createCommunity(false)
      const bibi = await userFactory(bibiBloxberg)
      const bob = await userFactory(bobBaumeister)
      await DbUser.update({ id: bob.id }, { deletedAt: new Date() })
      const away = await dbUpsertForeignUser({
        communityUuid: Uuid.parse('99999999-2222-4333-8444-555555555555'),
        gradidoId: Uuid.parse('11111111-2222-4333-8444-000000000001'),
        alias: 'wanderer',
      })
      if (!away.success) {
        throw away.error
      }

      const users = await dbFindUsersWithEmailContactByIds([bibi.id, bob.id, away.value])
      expect(users.map(({ id, emailContact }) => [id, emailContact.email])).toEqual([
        [bibi.id, bibiBloxberg.email!],
      ])
      expect(await dbFindUsersWithEmailContactByIds([])).toEqual([])
    })
  })

  describe('dbFindUserByIdentifier and dbFindLocalUserWithContactByIdentifier', () => {
    const foreign = { communityUuid: Uuid.v4(), gradidoId: Uuid.v4(), alias: bibiBloxberg.alias! }
    let communityUuid: Uuid
    let userBibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      communityUuid = (await createCommunity(false)).communityUuid
      userBibi = await userFactory(bibiBloxberg)
      await userFactory(peterLustig)
      await userFactory(bobBaumeister)
      await dbUpsertForeignUser(foreign)
    })
    beforeEach(() => {
      clearLogs()
    })

    describe.each([
      ['gradido id', () => userBibi.gradidoID],
      ['gradido id as string', () => userBibi.gradidoID.toString()],
      ['alias', () => userBibi.alias],
      ['alias in another capitalisation', () => userBibi.alias.toUpperCase()],
      ['email', () => userBibi.emailContact.email],
    ])('by %s', (_, identifier) => {
      it('finds the member in the community given', async () => {
        const user = await dbFindUserByIdentifier(identifier(), communityUuid)
        expect(user?.id).toBe(userBibi.id)
      })

      it('finds the local member without a community', async () => {
        expect((await dbFindUserByIdentifier(identifier()))?.id).toBe(userBibi.id)
      })

      it('hands the address out only where it is asked for', async () => {
        expect(await dbFindUserByIdentifier(identifier())).not.toHaveProperty('emailContact')
        expect(await dbFindLocalUserWithContactByIdentifier(identifier())).toMatchObject({
          id: userBibi.id,
          emailContact: { email: userBibi.emailContact.email },
        })
      })

      it('does not find the member in another community', async () => {
        expect(await dbFindUserByIdentifier(identifier(), Uuid.v4())).toBeNull()
      })

      it('does not find a deleted member', async () => {
        await DbUser.update({ id: userBibi.id }, { deletedAt: new Date() })
        try {
          expect(await dbFindUserByIdentifier(identifier(), communityUuid)).toBeNull()
          expect(await dbFindLocalUserWithContactByIdentifier(identifier())).toBeNull()
        } finally {
          await DbUser.update({ id: userBibi.id }, { deletedAt: null })
        }
      })
    })

    it('finds nobody for an unknown alias', async () => {
      expect(await dbFindUserByIdentifier('unknown', communityUuid)).toBeNull()
    })

    it('warns about an identifier of no known type', async () => {
      expect(await dbFindUserByIdentifier('sa')).toBeNull()
      expect(getLogger(userIdentifierLoggerName).warn).toHaveBeenCalledWith(
        'Unknown identifier type',
        'sa',
      )
    })

    it('finds a member of another community only where that one is given', async () => {
      for (const identifier of [foreign.alias, foreign.gradidoId]) {
        const user = await dbFindUserByIdentifier(identifier, foreign.communityUuid)
        expect(user?.foreign).toBe(true)
        expect(user?.gradidoId.equals(foreign.gradidoId)).toBe(true)
      }
      expect(await dbFindUserByIdentifier(foreign.gradidoId)).toBeNull()
      expect(await dbFindLocalUserWithContactByIdentifier(foreign.gradidoId.toString())).toBeNull()
    })

    it('finds a member whose address is not confirmed, but not by that address', async () => {
      const { id, email } = userBibi.emailContact
      await DbUserContact.update({ id }, { emailChecked: false })
      try {
        expect(await dbFindUserByIdentifier(email, communityUuid)).toBeNull()
        for (const identifier of [userBibi.alias, userBibi.gradidoID]) {
          const user = await dbFindUserByIdentifier(identifier, communityUuid)
          expect(user?.id).toBe(userBibi.id)
        }
      } finally {
        await DbUserContact.update({ id }, { emailChecked: true })
      }
    })

    it('finds a member whose address row is deleted only where no address is asked for', async () => {
      const { id, email } = userBibi.emailContact
      await DbUserContact.update({ id }, { deletedAt: new Date() })
      try {
        expect((await dbFindUserByIdentifier(userBibi.alias))?.id).toBe(userBibi.id)
        expect(await dbFindUserByIdentifier(email)).toBeNull()
        expect(await dbFindLocalUserWithContactByIdentifier(userBibi.alias)).toBeNull()
      } finally {
        await DbUserContact.update({ id }, { deletedAt: null })
      }
    })
  })

  // The point of keeping every name a member ever held: a card printed under the old
  // one still reaches them. This is the path `…/u/alias` takes.
  describe('finding somebody by a name they no longer use', () => {
    let communityUuid: Uuid
    let bibi: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      communityUuid = (await createCommunity(false)).communityUuid
      bibi = await userFactory({ ...bibiBloxberg, alias: 'newname' })
      await dbInsertUserAlias({ userId: bibi.id, alias: 'oldname', origin: 'chosen' })
    })

    it('finds them by the name they hold now', async () => {
      const user = await dbFindUserByIdentifier('newname', communityUuid)
      expect(user?.id).toBe(bibi.id)
    })

    it('finds them by a name they left behind', async () => {
      const user = await dbFindUserByIdentifier('oldname', communityUuid)
      expect(user?.id).toBe(bibi.id)
    })

    it('still finds nobody for a name that was never held', async () => {
      expect(await dbFindUserByIdentifier('nevermine', communityUuid)).toBeNull()
    })

    it('finds them by an earlier name a foreign member holds now, where no community is given', async () => {
      await dbUpsertForeignUser({
        communityUuid: Uuid.v4(),
        gradidoId: Uuid.v4(),
        alias: 'oldname',
      })
      expect((await dbFindUserByIdentifier('oldname'))?.id).toBe(bibi.id)
    })
  })

  describe('an address the member has left behind', () => {
    let bibi: DbUser
    let leftBehind: string

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      await createCommunity(false)
      bibi = await userFactory(bibiBloxberg)
      leftBehind = bibi.emailContact.email

      // What a confirmed e-mail change leaves: the old row stays - it is the address the GDT
      // server knows the member by - and `users.email_id` points at the new one.
      const moved = DbUserContact.create({
        userId: bibi.id,
        email: 'bibi-moved-on@bloxberg.de',
        type: bibi.emailContact.type,
        emailChecked: true,
        emailOptInTypeId: bibi.emailContact.emailOptInTypeId,
        emailVerificationCode: '112233445566778899',
      })
      await moved.save()
      // Through the column, not through the entity: `bibi` still carries its ORIGINAL
      // `emailContact` relation, and that relation IS `email_id` - saving the entity would
      // write the old contact's id straight back over the new one. That is precisely what
      // happened on the first run, and it made both tests below fail for opposite reasons.
      await DbUser.update({ id: bibi.id }, { emailId: moved.id })
      // So the fixture has to prove itself. A silent no-op here would leave two tests that
      // look like they cover something and cover the reverse.
      expect((await DbUser.findOneByOrFail({ id: bibi.id })).emailId).toBe(moved.id)
    })

    // The row left behind is still `emailChecked`: only `users.email_id` tells it apart.
    it('answers with nothing', async () => {
      expect(await dbFindUserByIdentifier(leftBehind)).toBeNull()
    })

    it('still finds the member under the address that is now in force', async () => {
      expect((await dbFindUserByIdentifier('bibi-moved-on@bloxberg.de'))?.id).toBe(bibi.id)
    })
  })

  describe('the queries registration uses', () => {
    let homeCommunityUuid: Uuid
    let bob: DbUser
    let peter: DbUser

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()

      homeCommunityUuid = (await createCommunity(false)).communityUuid!
      bob = await userFactory(bobBaumeister)
      peter = await userFactory(peterLustig)
    })

    describe('dbCountUnconfirmedVouchedAccounts', () => {
      const guests: DbUser[] = []

      // A guest who opened an account at the table: the member is the referrer, a password
      // is set, the address is not confirmed - PARTLY_ACTIVATED_GUARANTOR.
      const tableGuest = async (n: number, referrer: DbUser): Promise<DbUser> => {
        const guest = await userFactory({
          email: `guest${n}@table.example`,
          firstName: `First${n}`,
          lastName: `Last${n}`,
          alias: `guest${n}`,
          emailChecked: false,
        })
        await DbUser.update(guest.id, {
          referrerId: referrer.id,
          passwordEncryptionType: PasswordEncryptionType.GRADIDO_ID,
          accountState: AccountState.PARTLY_ACTIVATED_GUARANTOR,
        })
        return guest
      }

      it('counts nobody for a member who vouches for nobody', async () => {
        expect(await dbCountUnconfirmedVouchedAccounts(bob.id)).toBe(0)
      })

      describe('with five unconfirmed guests at the table', () => {
        beforeAll(async () => {
          for (const n of [1, 2, 3, 4, 5]) {
            guests.push(await tableGuest(n, bob))
          }
        })

        it('counts all five', async () => {
          expect(await dbCountUnconfirmedVouchedAccounts(bob.id)).toBe(5)
        })

        // No time window: an account from months ago counts until it confirms (E-019).
        it('keeps counting a guest who has not confirmed for months', async () => {
          await DbUser.update(guests[0].id, { createdAt: new Date(Date.UTC(2026, 0, 1)) })
          expect(await dbCountUnconfirmedVouchedAccounts(bob.id)).toBe(5)
        })

        // A referred account from the classic registration is REGISTERED, not
        // PARTLY_ACTIVATED_GUARANTOR: it holds no password and cannot act before confirming.
        it('counts neither a classic registration nor the guests of another member', async () => {
          const classic = await userFactory({
            alias: 'ClassicG',
            email: 'classic@table.example',
            firstName: 'Classic',
            lastName: 'Guest',
            emailChecked: false,
          })
          await DbUser.update(classic.id, { referrerId: bob.id })
          await tableGuest(6, peter)

          expect(await dbCountUnconfirmedVouchedAccounts(bob.id)).toBe(5)
          expect(await dbCountUnconfirmedVouchedAccounts(peter.id)).toBe(1)
        })

        it('lets a guest go who confirms, and one who is deleted', async () => {
          await DbUserContact.update(guests[1].emailId!, { emailChecked: true })
          await DbUser.update(guests[1].id, { accountState: AccountState.ACTIVATED })
          expect(await dbCountUnconfirmedVouchedAccounts(bob.id)).toBe(4)

          await DbUser.update(guests[2].id, {
            deletedAt: new Date(),
            accountState: AccountState.DELETED,
          })
          expect(await dbCountUnconfirmedVouchedAccounts(bob.id)).toBe(3)
        })

        it('answers the same inside a transaction', async () => {
          const inside = await drizzleDb().transaction((tx) =>
            dbCountUnconfirmedVouchedAccounts(bob.id, tx),
          )
          expect(inside).toBe(await dbCountUnconfirmedVouchedAccounts(bob.id))
        })
      })
    })

    // One redeem link vouches for one account: the event of a registration through the link
    // is the trace, found through the accounts the member brought.
    describe('dbHasGuestRegisteredByLink', () => {
      const LINK = 4711
      const OTHER_LINK = 4712
      let viaLink: DbUser

      // An account a member brought, registered through one of their redeem links:
      // RegisterUserFromTransactionLinkRole writes the referrer and this event.
      const linkGuest = async (name: string, referrer: DbUser, linkId: number) => {
        const guest = await userFactory({
          alias: `${name}G`,
          email: `${name}@link.example`,
          firstName: name,
          lastName: 'Guest',
          emailChecked: false,
        })
        await DbUser.update(guest.id, { referrerId: referrer.id })
        await dbInsertEvent({
          type: EventType.USER_REGISTER_REDEEM,
          affectedUserId: guest.id,
          actingUserId: guest.id,
          involvedTransactionLinkId: linkId,
        })
        return guest
      }

      it('finds nobody before anybody registered through the link', async () => {
        expect(await dbHasGuestRegisteredByLink(bob.id, LINK)).toBe(false)
      })

      it('finds the account registered through the link', async () => {
        viaLink = await linkGuest('vialink', bob, LINK)

        expect(await dbHasGuestRegisteredByLink(bob.id, LINK)).toBe(true)
      })

      it('asks for this link, not for another one of the same member', async () => {
        expect(await dbHasGuestRegisteredByLink(bob.id, OTHER_LINK)).toBe(false)
      })

      // The way in is the member: an account somebody else brought is not theirs to count,
      // whatever link its event names.
      it('does not count an account another member brought', async () => {
        await linkGuest('peterslink', peter, OTHER_LINK)

        expect(await dbHasGuestRegisteredByLink(bob.id, OTHER_LINK)).toBe(false)
        expect(await dbHasGuestRegisteredByLink(peter.id, OTHER_LINK)).toBe(true)
      })

      // Accepting a link names the link too (TRANSACTION_LINK_REDEEM): no registration.
      it('counts the registration only, not another event that names the link', async () => {
        await dbInsertEvent({
          type: EventType.TRANSACTION_LINK_REDEEM,
          affectedUserId: viaLink.id,
          actingUserId: viaLink.id,
          involvedUserId: bob.id,
          involvedTransactionLinkId: OTHER_LINK,
        })

        expect(await dbHasGuestRegisteredByLink(bob.id, OTHER_LINK)).toBe(false)
      })

      // Support deletes a dead guest account, and the member's place is free again. The link
      // was used all the same.
      it('still finds an account that was deleted since', async () => {
        await DbUser.update(viaLink.id, {
          deletedAt: new Date(),
          accountState: AccountState.DELETED,
        })

        expect(await dbHasGuestRegisteredByLink(bob.id, LINK)).toBe(true)
      })

      // The registration writes the event in its transaction, and the next one asks in its own.
      it('sees an event written in the same transaction, and nothing once that is taken back', async () => {
        const NEW_LINK = 4713
        let inside: boolean | undefined
        await expect(
          drizzleDb().transaction(async (tx) => {
            await dbInsertEvent(
              {
                type: EventType.USER_REGISTER_REDEEM,
                affectedUserId: viaLink.id,
                actingUserId: viaLink.id,
                involvedTransactionLinkId: NEW_LINK,
              },
              tx,
            )
            inside = await dbHasGuestRegisteredByLink(bob.id, NEW_LINK, tx)
            throw new Error('taken back')
          }),
        ).rejects.toThrow('taken back')

        expect(inside).toBe(true)
        expect(await dbHasGuestRegisteredByLink(bob.id, NEW_LINK)).toBe(false)
      })
    })

    describe('dbLockUserRowDrizzle', () => {
      const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

      it('holds the row until the transaction ends: a second one waits for it', async () => {
        const order: string[] = []
        let release: () => void = () => undefined
        const held = new Promise<void>((resolve) => {
          release = resolve
        })

        const first = drizzleDb().transaction(async (tx) => {
          await dbLockUserRowDrizzle(peter.id, tx)
          order.push('first holds')
          await held
          order.push('first ends')
        })
        while (!order.includes('first holds')) {
          await pause(10)
        }
        const second = drizzleDb().transaction(async (tx) => {
          await dbLockUserRowDrizzle(peter.id, tx)
          order.push('second holds')
        })
        try {
          await dbWaitUntilRowLockAwaited('users')
          expect(order).toEqual(['first holds'])
        } finally {
          // also where the wait fails: the transactions end with this test
          release()
          await Promise.allSettled([first, second])
        }
        await Promise.all([first, second])
        expect(order).toEqual(['first holds', 'first ends', 'second holds'])
      })

      // What the registration relies on (REPEATABLE READ): with the lock as its first
      // statement, a transaction that waited counts what the one before it stored.
      it('lets the one that waited count what the one before it stored', async () => {
        const before = await dbCountUnconfirmedVouchedAccounts(peter.id)
        const newcomer = await userFactory({
          alias: 'NewC',
          email: 'newcomer@link.example',
          firstName: 'New',
          lastName: 'Comer',
          emailChecked: false,
        })
        let entered = false
        let release: () => void = () => undefined
        const held = new Promise<void>((resolve) => {
          release = resolve
        })

        const first = drizzleDb().transaction(
          async (tx) => {
            await dbLockUserRowDrizzle(peter.id, tx)
            entered = true
            await held
            await dbUserUpdateField(newcomer.id, 'referrerId', peter.id, tx)
            await dbUserUpdateField(
              newcomer.id,
              'accountState',
              AccountState.PARTLY_ACTIVATED_GUARANTOR,
              tx,
            )
          },
          { isolationLevel: 'repeatable read' },
        )
        while (!entered) {
          await pause(10)
        }
        const second = drizzleDb().transaction(
          async (tx) => {
            await dbLockUserRowDrizzle(peter.id, tx)
            return dbCountUnconfirmedVouchedAccounts(peter.id, tx)
          },
          { isolationLevel: 'repeatable read' },
        )
        try {
          await dbWaitUntilRowLockAwaited('users')
        } finally {
          release()
          await Promise.allSettled([first, second])
        }

        await first
        expect(await second).toBe(before + 1)
      })
    })

    describe('dbFindUserByEmail', () => {
      it('finds the member by their address', async () => {
        expect((await dbFindUserByEmail(bobBaumeister.email!))?.id).toBe(bob.id)
      })

      it('finds nobody for an unknown address', async () => {
        expect(await dbFindUserByEmail('unknown@example.org')).toBeNull()
      })

      // A deleted member still holds their address - the row stays, and `email` is unique - so
      // a registration with it has to answer as for any taken address, not collide: it asks
      // withDeleted.
      it('finds a deleted member only withDeleted', async () => {
        const gone = await userFactory({
          alias: 'GoneM',
          email: 'gone@example.org',
          firstName: 'Gone',
          lastName: 'Member',
        })
        await DbUser.softRemove(gone)
        expect(await dbFindUserByEmail('gone@example.org')).toBeNull()
        expect((await dbFindUserByEmail('gone@example.org', true))?.id).toBe(gone.id)
      })

      // A change typed in and never confirmed is a second row of the member's, not their
      // address: whoever registers with it finds nobody and releases the row.
      it('finds nobody for an address a never-confirmed change holds', async () => {
        await drizzleDb().insert(userContactsTable).values({
          userId: bob.id,
          email: 'wanted@example.org',
          type: UserContactType.USER_CONTACT_EMAIL,
          emailChecked: false,
          emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE,
        })
        expect(await dbFindUserByEmail('wanted@example.org')).toBeNull()
      })
    })

    describe('dbInsertUser, dbFindUserWithContactById and dbRemoveUser', () => {
      const newUser = () => ({
        gradidoId: Uuid.v4(),
        alias: `new${Math.floor(Math.random() * 1_000_000)}`,
        communityUuid: homeCommunityUuid,
        firstName: 'New',
        lastName: 'Member',
        language: 'de',
      })

      it('stores the member and returns the new id', async () => {
        const row = newUser()
        const result = await dbInsertUser(row)
        expect(result.success).toBe(true)
        if (result.success) {
          expect(await DbUser.findOneByOrFail({ id: result.value })).toEqual(
            expect.objectContaining({ gradidoID: row.gradidoId, firstName: 'New' }),
          )
          expect(await dbLocalUserGradidoIdExist(row.gradidoId)).toBe(true)
        }
      })

      // The registration writes no value for the switch: a new member has it on, by the
      // column's default (migration 0147).
      it('gives a new member the switch for the transfers in the conversations, on', async () => {
        const result = await dbInsertUser(newUser())
        if (!result.success) {
          throw result.error
        }
        expect((await dbFindUserById(result.value))?.transfersInChat).toBe(true)
      })

      // RegisterUserRole draws a new gradido id then - the insert must answer, not throw.
      it('answers a taken gradido id with DBDuplicateEntryError', async () => {
        const row = newUser()
        await dbInsertUser(row)
        const again = await dbInsertUser({ ...row, firstName: 'Twin' })
        expect(again).toEqual({ success: false, error: expect.any(DBDuplicateEntryError) })
      })

      it('finds the member together with their address, and removes them for good', async () => {
        const created = await userFactory({
          alias: 'WithC',
          email: 'with-contact@example.org',
          firstName: 'With',
          lastName: 'Contact',
        })
        const found = await dbFindUserWithContactById(created.id)
        expect(found?.emailContact.email).toBe('with-contact@example.org')

        expect(await dbRemoveUser(created.id)).toBe(1)
        expect(await DbUser.findOne({ where: { id: created.id }, withDeleted: true })).toBeNull()
      })

      it('finds a deleted member with their address only withDeleted, by id and by address', async () => {
        const gone = await userFactory({
          alias: 'GoneC',
          email: 'gone-contact@example.org',
          firstName: 'Gone',
          lastName: 'Contact',
        })
        await DbUser.softRemove(gone)

        expect(await dbFindUserWithContactById(gone.id)).toBeNull()
        expect((await dbFindUserWithContactById(gone.id, true))?.emailContact.email).toBe(
          'gone-contact@example.org',
        )
        expect(await dbFindUserWithContactByEmail('gone-contact@example.org')).toBeNull()
        expect((await dbFindUserWithContactByEmail('gone-contact@example.org', true))?.id).toBe(
          gone.id,
        )
      })
    })
  })

  // The counts of the admin's start page: this community's own accounts, never a row the
  // federation stores for a member of another community. The accounts in force:
  // UserRepository.countUsers.
  describe('dbCountUsersDeleted', () => {
    const now = Date.now()
    const daysAgo = (days: number): Date => new Date(now - days * 24 * 60 * 60 * 1000)
    const PEER = Uuid.parse('66666666-6666-4666-8666-666666666666')

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const homeCom = await createCommunity(false)
      await userFactory(bibiBloxberg, homeCom)
      await userFactory(peterLustig, homeCom)
      // Deleted yesterday, and in 2018 (the seed says so).
      const bob = await userFactory(bobBaumeister, homeCom)
      await dbUserUpdateField(bob.id, 'deletedAt', daysAgo(1))
      await userFactory(stephenHawking, homeCom)
      // Two members of another community, one of them deleted: nobody's account here.
      await dbUpsertForeignUser({ communityUuid: PEER, gradidoId: Uuid.v4(), alias: 'FarOne' })
      const gone = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: Uuid.v4(),
        alias: 'FarTwo',
      })
      if (!gone.success) {
        throw gone.error
      }
      await dbUserUpdateField(gone.value, 'deletedAt', daysAgo(1))
    })

    it('counts the deleted accounts of this community, once from each moment on', async () => {
      expect(await dbCountUsersDeleted([daysAgo(5), null])).toEqual([1, 2])
    })

    it('counts no account deleted from a moment still to come', async () => {
      expect(await dbCountUsersDeleted([new Date(now + 24 * 60 * 60 * 1000)])).toEqual([0])
    })

    it('refuses to count without a moment', async () => {
      await expect(dbCountUsersDeleted([])).rejects.toThrow()
    })
  })

  // By calendar week, from Monday 7 September 2026: two accounts deleted in its week -- one at
  // its very last moment --, none in the week after, one in the week of 21 September, and one in
  // the week before the first.
  describe('dbCountUsersDeletedByWeek', () => {
    const from = new Date('2026-09-07T00:00:00.000Z')
    const PEER = Uuid.parse('66666666-6666-4666-8666-666666666666')

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const homeCom = await createCommunity(false)
      const deleted = async (seed: typeof bibiBloxberg, moment: string) => {
        const user = await userFactory(seed, homeCom)
        await dbUserUpdateField(user.id, 'deletedAt', new Date(moment))
      }
      await deleted(bibiBloxberg, '2026-09-08T12:00:00.000Z')
      await deleted(peterLustig, '2026-09-13T23:59:59.000Z')
      await deleted(bobBaumeister, '2026-09-22T12:00:00.000Z')
      await deleted(raeuberHotzenplotz, '2026-09-04T12:00:00.000Z')
      // Deleted in 2018, says the seed.
      await userFactory(stephenHawking, homeCom)
      // A member of another community, deleted in the first week: nobody's account here.
      const gone = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: Uuid.v4(),
        alias: 'FarGone',
      })
      if (!gone.success) {
        throw gone.error
      }
      await dbUserUpdateField(gone.value, 'deletedAt', new Date('2026-09-09T12:00:00.000Z'))
    })

    it('counts the deleted accounts of this community in each week, from the Monday it is given on', async () => {
      expect(await dbCountUsersDeletedByWeek(from)).toEqual([
        { weekStart: '2026-09-07', n: 2 },
        { weekStart: '2026-09-21', n: 1 },
      ])
    })
  })

  describe('dbCountUsersWithHome and dbCountUsersFindable', () => {
    const PEER = Uuid.parse('66666666-6666-4666-8666-666666666666')
    /** A home as the column holds it: GeoJSON, longitude first. */
    const home = (longitude: number, latitude: number) => ({
      type: 'Point' as const,
      coordinates: [longitude, latitude],
    })

    beforeAll(async () => {
      await dbDeleteAllRowsExceptMigrations()
      const homeCom = await createCommunity(false)
      // Bibi lives in Berlin and can be found; Peter lives in London, west of the meridian,
      // and cannot.
      const bibi = await userFactory(bibiBloxberg, homeCom)
      await dbUserUpdateField(bibi.id, 'location', home(13.405, 52.52))
      await dbUserUpdateField(bibi.id, 'gmsAllowed', true)
      const peter = await userFactory(peterLustig, homeCom)
      await dbUserUpdateField(peter.id, 'location', home(-0.1276, 51.5072))
      // Bob allows being found and has set no home.
      const bob = await userFactory(bobBaumeister, homeCom)
      await dbUserUpdateField(bob.id, 'gmsAllowed', true)
      // Two points no map can draw, written before the rule on the way in: a latitude of 91
      // and a longitude of 190. Neither is a home.
      const raeuber = await userFactory(raeuberHotzenplotz, homeCom)
      await dbUserUpdateField(raeuber.id, 'location', home(10, 91))
      await dbUserUpdateField(raeuber.id, 'gmsAllowed', true)
      const garrick = await userFactory(garrickOllivander, homeCom)
      await dbUserUpdateField(garrick.id, 'location', home(190, 10))
      // A deleted account (the seed says so) and a member of another community, both with a
      // home and findable: nobody's account here.
      const stephen = await userFactory(stephenHawking, homeCom)
      await dbUserUpdateField(stephen.id, 'location', home(0.1218, 52.2053))
      await dbUserUpdateField(stephen.id, 'gmsAllowed', true)
      const foreign = await dbUpsertForeignUser({
        communityUuid: PEER,
        gradidoId: Uuid.v4(),
        alias: 'FarAway',
      })
      if (!foreign.success) {
        throw foreign.error
      }
      await dbUserUpdateField(foreign.value, 'location', home(2.3522, 48.8566))
      await dbUserUpdateField(foreign.value, 'gmsAllowed', true)
    })

    it('counts the accounts of this community with a home the map can draw', async () => {
      expect(await dbCountUsersWithHome()).toBe(2)
    })

    it('counts the accounts that allow being found and have such a home', async () => {
      expect(await dbCountUsersFindable()).toBe(1)
    })
  })
})
