import { Uuid } from 'shared'
import 'reflect-metadata'
import { PublishNameType } from '@/graphql/enum/PublishNameType'
import { communityDbUser } from '@/util/communityUser'

import { isHumhubUserIdenticalToDbUser } from './compareHumhubUserDbUser'
import { GetUser } from './model/GetUser'

const defaultUser = communityDbUser

describe('isHumhubUserIdenticalToDbUser', () => {
  beforeEach(() => {
    defaultUser.firstName = 'first name'
    defaultUser.lastName = 'last name'
    defaultUser.alias = 'alias'
    defaultUser.emailContact.email = 'email@gmail.com'
    defaultUser.language = 'en'
    defaultUser.gradidoID = Uuid.parse('6a0d1c2e-3f4a-4b5c-8d6e-7f8091a2b3c4')
  })

  it('Should return true because humhubUser was created from entity user', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(true)
  })

  // Since NU-024 the publish-name setting steers only account.username (the key), no
  // longer the profile display -- so a changed setting is still a difference, but it is
  // the USERNAME that differs now, not the profile names.
  it('Should return false, because the username (key) differs with the publish name type', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    defaultUser.humhubPublishName = PublishNameType.PUBLISH_NAME_FIRST
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })

  it('Should return true, even if alias is empty', () => {
    defaultUser.alias = ''
    const humhubUser = new GetUser(defaultUser, 1)
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(true)
  })

  it('Should return false because first name differ', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    humhubUser.profile.firstname = 'changed first name'
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })
  it('Should return false because last name differ', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    humhubUser.profile.lastname = 'changed last name'
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })
  it('Should return false because username differ', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    humhubUser.account.username = 'changed username'
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })

  it('Should return false because email differ', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    humhubUser.account.email = 'new@gmail.com'
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })

  it('Should return false because language differ', () => {
    const humhubUser = new GetUser(defaultUser, 1)
    humhubUser.account.language = 'de'
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })

  it('Should return false because gradido_address differ', () => {
    const humhubUser = new GetUser(defaultUser, 1)

    humhubUser.profile.gradido_address = 'changed gradido address'
    const result = isHumhubUserIdenticalToDbUser(humhubUser, defaultUser)
    expect(result).toBe(false)
  })
})
