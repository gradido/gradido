// AI-GENERATED — not an architecture reference
import { PasswordEncryptionType } from '@enum/PasswordEncryptionType'
import {
  DBNotFoundError,
  DbLoginUser,
  dbFindUserLoginByEmail,
  dbUserUpdatePassword,
} from 'database'
import { Logger } from 'log4js'
import { ok, PasswordHashPriority, Result, wrong } from 'shared'
import { encryptPassword, fakeVerifyPassword, verifyPassword } from '@/password/PasswordEncryptor'

// ⛔ The texts the wallets match on (frontend-mithril/src/pages/Login.ts): they move together.
export const NO_USER = 'No user with this credentials'
export const EMAIL_NOT_CONFIRMED = 'The Users email is not validate yet'
export const NO_PASSWORD_YET = 'The User has not set a password yet'

export type LoginRefusal = typeof NO_USER | typeof EMAIL_NOT_CONFIRMED | typeof NO_PASSWORD_YET

/**
 * The member behind an address and a password, for the sign-in of the GraphQL wallet
 * (UserResolver.login) and of the lite wallet (liteWallet/liteWalletRoutes.ts). Brings an old password
 * hash up to date on the way.
 */
export async function checkLoginCredentials(
  email: string,
  password: string,
  logger: Logger,
): Promise<Result<DbLoginUser, LoginRefusal>> {
  const address = email.trim().toLowerCase()
  // Everything about the member in one read -- row, role, address and picture. The
  // four separate reads this replaces are described at dbFindUserLoginByEmail.
  let loginUserResult: Result<DbLoginUser, DBNotFoundError>
  try {
    loginUserResult = await dbFindUserLoginByEmail(address)
  } catch (e) {
    // Not "no such address": the read itself went wrong (a broken row, the database
    // away). Logged as the error it is, and answered like an unknown address, because
    // an error message is not something an unauthenticated caller gets to see.
    await fakeVerifyPassword()
    logger.error(`login failed, reading the account raised: ${e}`)
    return wrong(NO_USER)
  }
  if (!loginUserResult.success) {
    await fakeVerifyPassword()
    // don't log email any longer because of CWE-532
    logger.warn(`login failed, user not found`)
    return wrong(NO_USER)
  }
  const dbUser: DbLoginUser = loginUserResult.value
  // add technical user identifier in logger-context for layout-pattern X{user} to print it in each logging message
  logger.addContext('user', dbUser.id)

  if (dbUser.deletedAt) {
    await fakeVerifyPassword()
    logger.warn('login failed, user was deleted')
    // the same answer as for an unknown address, against CWE-203
    return wrong(NO_USER)
  }

  // An unconfirmed address only bars the login while the account has no password —
  // that is every classic registration before its mail link was clicked. An account
  // that IS unconfirmed but holds a password came through the assisted registration
  // (EM-013): the guest typed their password at the table and may sign in right away;
  // the wallet shows the confirm reminder, and after the grace period the auth checker
  // narrows their rights until the address is confirmed. No existing account changes
  // behaviour here: unconfirmed always meant no password before EM-013.
  // "No password" is the encryption type, NOT `password === 0n`: the bigint column
  // arrives as a string at runtime (bigNumberStrings), so that comparison never
  // matches — the old TODO on the guard below said so for years.
  if (
    !dbUser.emailContact.emailChecked &&
    dbUser.passwordEncryptionType === PasswordEncryptionType.NO_PASSWORD
  ) {
    logger.warn('login failed, user email not checked')
    return wrong(EMAIL_NOT_CONFIRMED)
  }
  if (dbUser.passwordEncryptionType === PasswordEncryptionType.NO_PASSWORD) {
    // TODO we want to catch this on the frontend and ask the user to check his emails or resend code
    logger.warn('login failed, user has not set a password yet')
    return wrong(NO_PASSWORD_YET)
  }
  if (!(await verifyPassword(dbUser, password, PasswordHashPriority.HIGH))) {
    logger.warn('login failed, wrong password')
    return wrong(NO_USER)
  }

  if (
    (dbUser.passwordEncryptionType as PasswordEncryptionType) !== PasswordEncryptionType.GRADIDO_ID
  ) {
    // ⛔ The SCHEME on the row first, the hash second, and in that order. The salt is
    // not a parameter of encryptPassword -- getUserCryptographicSalt reads the scheme
    // off the row it is handed -- so encrypting before this line derives the hash from
    // the e-mail address and then stores it as GRADIDO_ID. That row cannot be signed in
    // to again, by anybody, ever: the next login derives from the gradido id and
    // compares it against a hash of an address. Written by the very sign-in that was
    // meant to bring the account up to date, and silent -- the login it happens on
    // succeeds.
    dbUser.passwordEncryptionType = PasswordEncryptionType.GRADIDO_ID
    await dbUserUpdatePassword(
      dbUser.id,
      PasswordEncryptionType.GRADIDO_ID,
      await encryptPassword(dbUser, password, PasswordHashPriority.HIGH),
    )
  }
  logger.debug('validation of login credentials successful...')
  return ok(dbUser)
}
