// AI-GENERATED — not an architecture reference
import { GmsPublishLocationType } from '@enum/GmsPublishLocationType'
import { KlickTipp } from '@model/KlickTipp'
import { User } from '@model/User'
import {
  DBNotFoundError,
  DbLoginUser,
  dbEndLiteSession,
  dbFindAliasesByUser,
  dbFindProjectSpaceId,
  dbFindUserAvatarSmall,
  dbFindUserLoginByEmail,
  dbInsertEvent,
  dbUserUpdatePassword,
  EventType,
  usersRepro,
} from 'database'
import { getLogger } from 'log4js'
import {
  LoginBody,
  LoginResult,
  LogoutBody,
  MemberResult,
  memberResultSchema,
  ok,
  PasswordEncryptionType,
  PasswordHashPriority,
  Result,
  Uuid,
  wrong,
} from 'shared'
import { IRestResponse } from 'typed-rest-client'
import * as v from 'valibot'
import { HumHubClient } from '@/apis/humhub/HumHubClient'
import { GetUser } from '@/apis/humhub/model/GetUser'
import { PostUser } from '@/apis/humhub/model/PostUser'
import { encode } from '@/auth/JWT'
import { liteTokenHash } from '@/auth/LiteSession'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { holdsSettledAlias } from '@/data/Alias.logic'
import { startLiteSession } from '@/graphql/resolver/LiteSessionResolver'
import { getKlicktippState } from '@/graphql/resolver/util/getKlicktippState'
import { readEventMatchingArrival } from '@/graphql/resolver/util/readEventMatchingArrival'
import { syncHumhub } from '@/graphql/resolver/util/syncHumhub'
import { isEligible } from '@/interactions/firstCreation/FirstCreation.context'
import { encryptPassword, fakeVerifyPassword, verifyPassword } from '@/password/PasswordEncryptor'

/**
 * Signs a member in with address and password: what POST /api/login and the GraphQL mutation
 * `login` do, each answering in its own form. Refused with the text the wallet reads
 * (frontend-mithril/src/pages/Login.ts).
 */
export async function signIn({ email, password, project, keepSignedIn }: LoginBody): Promise<
  Result<{
    user: DbLoginUser
    token: string
    liteToken: string | undefined
    humhubAllowed: boolean
    klickTipp: KlickTipp
  }>
> {
  const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.server.api.login`)
  logger.info(`login with ${email.substring(0, 3)}..., project=${project} ...`)
  // Everything about the member in one read -- row, role, address and picture. The
  // four separate reads this replaces are described at dbFindUserLoginByEmail.
  let found: Result<DbLoginUser, DBNotFoundError>
  try {
    found = await dbFindUserLoginByEmail(email)
  } catch (e) {
    // Not "no such address": the read itself went wrong (a broken row, the database
    // away). Logged as the error it is, and answered like an unknown address, because
    // an error message is not something an unauthenticated caller gets to see.
    await fakeVerifyPassword()
    logger.error(`login failed, reading the account raised: ${e}`)
    return wrong(new Error('No user with this credentials'))
  }
  if (!found.success) {
    await fakeVerifyPassword()
    // don't log email any longer because of CWE-532
    logger.warn(`login failed, user not found`)
    return wrong(new Error('No user with this credentials'))
  }
  const user = found.value
  // add technical user identifier in logger-context for layout-pattern X{user} to print it in each logging message
  logger.addContext('user', user.id)

  if (user.deletedAt) {
    await fakeVerifyPassword()
    logger.warn('login failed, user was deleted')
    // the same answer as for an unknown address, against CWE-203
    return wrong(new Error('No user with this credentials'))
  }

  // An unconfirmed address only bars the login while the account has no password —
  // that is every classic registration before its mail link was clicked. An account
  // that IS unconfirmed but holds a password came through the assisted registration
  // (EM-013): the guest typed their password at the table and may sign in right away;
  // the wallet shows the confirm reminder, and after the grace period the auth checker
  // narrows their rights until the address is confirmed.
  // "No password" is the encryption type, NOT `password === 0n`: the bigint column
  // arrives as a string at runtime (bigNumberStrings), so that comparison never matches.
  if (user.passwordEncryptionType === PasswordEncryptionType.NO_PASSWORD) {
    if (!user.emailContact.emailChecked) {
      logger.warn('login failed, user email not checked')
      return wrong(new Error('The Users email is not validate yet'))
    }
    // TODO we want to catch this on the frontend and ask the user to check his emails or resend code
    logger.warn('login failed, user has not set a password yet')
    return wrong(new Error('The User has not set a password yet'))
  }
  if (!(await verifyPassword(user, password, PasswordHashPriority.HIGH))) {
    logger.warn('login failed, wrong password')
    return wrong(new Error('No user with this credentials'))
  }

  // request to humhub and klicktipp run in parallel
  let humhubUserPromise: Promise<IRestResponse<GetUser>> | undefined
  let projectBrandingSpaceIdPromise: Promise<number | null | undefined> | undefined
  const klicktippStatePromise = getKlicktippState(user.emailContact.email)
  if (CONFIG.HUMHUB_ACTIVE && user.humhubAllowed) {
    const getHumhubUser = new PostUser(user)
    humhubUserPromise = HumHubClient.getInstance()?.userByUsernameAsync(
      getHumhubUser.account.username,
    )
  }
  if (project) {
    projectBrandingSpaceIdPromise = dbFindProjectSpaceId(project)
  }

  if (user.passwordEncryptionType !== PasswordEncryptionType.GRADIDO_ID) {
    // ⛔ The SCHEME on the row first, the hash second, and in that order. The salt is
    // not a parameter of encryptPassword -- getUserCryptographicSalt reads the scheme
    // off the row it is handed -- so encrypting before this line derives the hash from
    // the e-mail address and then stores it as GRADIDO_ID. That row cannot be signed in
    // to again, by anybody, ever: the next login derives from the gradido id and
    // compares it against a hash of an address. Written by the very sign-in that was
    // meant to bring the account up to date, and silent -- the login it happens on
    // succeeds.
    user.passwordEncryptionType = PasswordEncryptionType.GRADIDO_ID
    await dbUserUpdatePassword(
      user.id,
      PasswordEncryptionType.GRADIDO_ID,
      await encryptPassword(user, password, PasswordHashPriority.HIGH),
    )
  }
  logger.debug('validation of login credentials successful...')

  const liteToken = keepSignedIn ? await startLiteSession(user.id) : undefined
  const token = encode(user.gradidoId)
  await dbInsertEvent({
    type: EventType.USER_LOGIN,
    affectedUserId: user.id,
    actingUserId: user.id,
  })
  const projectBrandingSpaceId = await projectBrandingSpaceIdPromise
  logger.debug('project branding: ', projectBrandingSpaceId)
  // load humhub state
  let humhubAllowed = user.humhubAllowed
  if (humhubUserPromise) {
    try {
      const result = await humhubUserPromise
      humhubAllowed = result?.result?.account.status === 1
      if (humhubAllowed && result?.result?.account?.username) {
        await syncHumhub(null, user, result.result.account.username, projectBrandingSpaceId)
      }
    } catch (e) {
      logger.error("couldn't reach out to humhub, disable for now", e)
      humhubAllowed = false
    }
  }
  const klickTipp = await klicktippStatePromise
  logger.info('successful Login')
  return ok({ user, token, liteToken, humhubAllowed, klickTipp })
}

// The member as the wallet takes them: the GraphQL `User`, with what its field resolvers add for
// the member themselves. The schema leaves out all the wallet does not ask for.
async function memberResultOf(
  user: DbLoginUser,
  state: { klickTipp: KlickTipp; humhubAllowed: boolean },
): Promise<MemberResult> {
  const [aliases, eventMatchingArrival, firstCreationEligible] = await Promise.all([
    dbFindAliasesByUser(user.id),
    readEventMatchingArrival(user.id),
    // a copy: it writes HAS_CREATED onto the member, and the answer carries the status as read
    isEligible({ ...user }),
  ])
  return v.parse(memberResultSchema, {
    ...new User(user),
    ...state,
    email: user.emailContact.email,
    gmsPublishLocation: GmsPublishLocationType[user.gmsPublishLocation],
    aliasSettled: holdsSettledAlias(aliases, user.alias),
    eventMatchingArrival,
    firstCreationEligible,
  })
}

/** POST /api/login: the member signed in, and the session token for the `token` header. */
export async function login(
  body: LoginBody,
): Promise<Result<{ token: string; member: LoginResult }>> {
  const signedIn = await signIn(body)
  if (!signedIn.success) {
    return signedIn
  }
  const { user, token, liteToken, ...state } = signedIn.value
  return ok({
    token,
    member: { ...(await memberResultOf(user, state)), liteToken: liteToken ?? null },
  })
}

/** POST /api/verify-login: the member the token is of. */
export async function verifyLogin({
  id,
  gradidoId,
}: {
  id: number
  gradidoId: Uuid
}): Promise<MemberResult> {
  const [user, avatar] = await Promise.all([
    usersRepro().findFullUserByGradidoId(gradidoId),
    dbFindUserAvatarSmall(id),
  ])
  if (!user) {
    throw new Error(`no member ${id}`)
  }
  return memberResultOf(
    { ...user, avatar: avatar.success ? avatar.value : null },
    {
      klickTipp: await getKlicktippState(user.emailContact.email),
      humhubAllowed: user.humhubAllowed,
    },
  )
}

/**
 * Ends the device's long-lived sign-in ("Angemeldet bleiben") where its `liteToken` is given, also
 * where the request comes with the session of the hour, and notes the sign-out: what
 * POST /api/logout and the GraphQL mutation `logout` do.
 */
export async function logout({ id }: { id: number }, { liteToken }: LogoutBody): Promise<void> {
  if (liteToken) {
    await dbEndLiteSession(id, liteTokenHash(liteToken))
  }
  await dbInsertEvent({ type: EventType.USER_LOGOUT, affectedUserId: id, actingUserId: id })
}
