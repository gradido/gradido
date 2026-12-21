// AI-GENERATED — not an architecture reference
import {
  DrizzleTransaction,
  dbEndLiteSessionsOf,
  dbFindUserWithContactById,
  dbInsertEvent,
  dbStartLiteSession,
  dbUserUpdatePassword,
  drizzleDb,
  EventType,
} from 'database'
import {
  ChangePasswordBody,
  ChangePasswordResult,
  ok,
  PasswordEncryptionType,
  Result,
  wrong,
} from 'shared'
import { liteSessionUsedSince, liteTokenHash, newLiteToken } from '@/auth/LiteSession'
import { encryptPassword, verifyPassword } from '@/password/PasswordEncryptor'

/**
 * POST /api/password: the password the member signs in with, given the one in force. It ends
 * every long-lived sign-in of the member ("Angemeldet bleiben"): whoever changes it may have lost
 * a device. The device it is changed on keeps the member signed in anew where it did
 * (`keepSignedIn`): the answer carries its token.
 *
 * shortcut: the change of `updateUserInfos` and `setPassword` stays beside this one, until a PR
 * of its own has them share it.
 */
export async function changePassword(
  { id }: { id: number },
  { password, passwordNew, keepSignedIn }: ChangePasswordBody,
): Promise<Result<ChangePasswordResult>> {
  const user = await dbFindUserWithContactById(id)
  if (!user) {
    throw new Error(`no member ${id}`)
  }
  if (!(await verifyPassword(user, password))) {
    return wrong(new Error('Old password is invalid'))
  }
  // the scheme first: the salt follows it
  const passwordHash = await encryptPassword(
    { passwordEncryptionType: PasswordEncryptionType.GRADIDO_ID, gradidoId: user.gradidoId },
    passwordNew,
  )
  const liteToken = keepSignedIn ? newLiteToken() : null
  // the password, the end of the old sign-ins, the new one and the event land together or not at
  // all: committed without its answer, the device would never get its new token
  await drizzleDb().transaction(async (tx: DrizzleTransaction) => {
    await dbUserUpdatePassword(id, PasswordEncryptionType.GRADIDO_ID, passwordHash, undefined, tx)
    await dbEndLiteSessionsOf(id, tx)
    if (liteToken) {
      await dbStartLiteSession(id, liteTokenHash(liteToken), liteSessionUsedSince(new Date()), tx)
    }
    await dbInsertEvent(
      { type: EventType.USER_INFO_UPDATE, affectedUserId: id, actingUserId: id },
      tx,
    )
  })
  return ok({ liteToken })
}
