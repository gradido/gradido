// AI-GENERATED — not an architecture reference

import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { Uuid } from 'shared'
import { AppDatabase } from '../AppDatabase'
import { User, UserRole } from '../entity'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import {
  dbFindFullUserByGradidoId,
  dbFindUserLoginByEmail,
  dbUserUpdateField,
} from '../queries/user'
import { dbUpsertUserAvatar } from '../queries/userAvatars'
import { createCommunity } from '../seeds/community'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { fullUserToTypeOrmUser, typeOrmUserToDbLoginUser } from './mapper'

// The entity and the row are two spellings of the same member. The mapper is right when it
// hands out what the Drizzle query hands out for the same person.
describe('typeOrmUserToDbLoginUser', () => {
  const db = AppDatabase.getInstance()
  const smallPicture = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x07, 0x08])
  // loaded as the API loads the member of a request (isAuthorized)
  const loaded = (id: number) =>
    User.findOneOrFail({ where: { id }, relations: ['emailContact', 'userRole'] })
  const expected = async (email: string) => {
    const result = await dbFindUserLoginByEmail(email)
    if (!result.success) {
      throw result.error
    }
    return result.value
  }
  let bibi: User
  let bob: User

  beforeAll(async () => {
    await db.init()
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory({ ...bibiBloxberg, role: 'ADMIN' })
    bob = await userFactory(bobBaumeister)
    await dbUpsertUserAvatar({
      userId: bibi.id,
      avatarSmall: smallPicture,
      avatarFull: smallPicture,
      mimeType: 'image/jpeg',
    })
  })
  afterAll(async () => {
    await db.destroy()
  })

  it('maps a member with role and picture to what the query answers', async () => {
    expect(typeOrmUserToDbLoginUser(await loaded(bibi.id), smallPicture)).toEqual(
      await expected('bibi@bloxberg.de'),
    )
  })

  it('maps a member with neither role nor picture', async () => {
    expect(typeOrmUserToDbLoginUser(await loaded(bob.id))).toEqual(
      await expected('bob@baumeister.de'),
    )
  })
})

// The other way: right when it hands out what TypeORM loads for the same person, down to the
// entity classes (toStrictEqual), so legacy code cannot tell the two apart.
describe('fullUserToTypeOrmUser', () => {
  const db = AppDatabase.getInstance()
  const loaded = (id: number) =>
    User.findOneOrFail({ where: { id }, relations: ['emailContact', 'userRole'] })
  const full = async (gradidoId: Uuid) => {
    const user = await dbFindFullUserByGradidoId(gradidoId)
    if (!user) {
      throw new Error(`no full user for ${gradidoId}`)
    }
    return user
  }
  let bibi: User
  let bob: User

  beforeAll(async () => {
    await db.init()
    await dbDeleteAllRowsExceptMigrations()
    await createCommunity(false)
    bibi = await userFactory({ ...bibiBloxberg, role: 'ADMIN' })
    bob = await userFactory(bobBaumeister)
    // a position and a password, so the geometry and the bigint are mapped too
    await dbUserUpdateField(bibi.id, 'location', { type: 'Point', coordinates: [8.5417, 47.3769] })
    await User.update({ id: bibi.id }, { password: BigInt('18446744073709551615') })
  })
  afterAll(async () => {
    await db.destroy()
  })

  it('maps a member with role, position and password to what TypeORM loads', async () => {
    const mapped = fullUserToTypeOrmUser(await full(bibi.gradidoID))
    expect(mapped).toStrictEqual(await loaded(bibi.id))
    expect(mapped.userRole).toBeInstanceOf(UserRole)
  })

  it('maps a member without a role', async () => {
    expect(fullUserToTypeOrmUser(await full(bob.gradidoID))).toStrictEqual(await loaded(bob.id))
  })
})
