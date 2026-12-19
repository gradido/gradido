import { AccountState, DbFullUser, fullUserSchema } from 'database'
import * as v from 'valibot'

type FullUserInput = v.InferInput<typeof fullUserSchema>

/**
 * A member as isAuthorized puts them into the request context: every column of the row and of the
 * address in force, checked by fullUserSchema. The test names who they are, the rest is a
 * confirmed member without a role.
 */
export function fullUser(
  member: Pick<FullUserInput, 'id' | 'gradidoId' | 'communityUuid' | 'alias'> &
    Partial<Omit<FullUserInput, 'emailContact' | 'role'>>,
): DbFullUser {
  return v.parse(fullUserSchema, {
    foreign: false,
    emailId: member.id,
    firstName: null,
    lastName: null,
    gmsPublishName: 0,
    humhubPublishName: 0,
    deletedAt: null,
    password: 0n,
    passwordEncryptionType: 0,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    language: 'de',
    referrerId: null,
    contributionLinkId: null,
    hideAmountGdd: false,
    hideAmountGdt: false,
    gmsAllowed: false,
    location: null,
    gmsPublishLocation: 1,
    aboutMe: null,
    avatarVisibleToMembers: true,
    creationAllowed: true,
    firstCreationStatus: null,
    transfersInChat: true,
    gmsRegistered: false,
    gmsRegisteredAt: null,
    humhubAllowed: false,
    accountState: AccountState.ACTIVATED,
    gender: null,
    salutation: null,
    creaSignature: null,
    ...member,
    emailContact: {
      id: member.id,
      type: 'EMAIL',
      userId: member.id,
      email: `${member.alias}@example.org`,
      emailVerificationCode: null,
      changeVetoCode: null,
      emailOptInTypeId: 0,
      emailResendCount: 0,
      emailChecked: true,
      gmsPublishEmail: false,
      countryCode: null,
      phone: null,
      gmsPublishPhone: 0,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: null,
      deletedAt: null,
    },
    role: null,
  })
}
