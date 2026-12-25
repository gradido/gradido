import { UserArgs } from '@arg//UserArgs'
import { CreateUserArgs } from '@arg/CreateUserArgs'
import { MemberAvatarsArgs } from '@arg/MemberAvatarsArgs'
import { Paginated } from '@arg/Paginated'
import { SearchUsersFilters } from '@arg/SearchUsersFilters'
import { SetUserRoleArgs } from '@arg/SetUserRoleArgs'
import { UnsecureLoginArgs } from '@arg/UnsecureLoginArgs'
import { UpdateUserInfosArgs } from '@arg/UpdateUserInfosArgs'
import { GmsPublishLocationType } from '@enum/GmsPublishLocationType'
import { Order } from '@enum/Order'
import { PasswordEncryptionType } from '@enum/PasswordEncryptionType'
import { PublishNameType } from '@enum/PublishNameType'
import { MemberAvatarRefInput, memberRefOf } from '@input/MemberAvatarRefInput'
import { AdminUser, SearchAdminUsersResult } from '@model/AdminUser'
import { AliasStatus } from '@model/AliasStatus'
import { SearchForeignUsersResult } from '@model/ForeignUser'
import { GmsUserAuthenticationResult } from '@model/GmsUserAuthenticationResult'
import { Location } from '@model/Location'
import { MemberAvatar } from '@model/MemberAvatar'
import { User } from '@model/User'
import { SearchUsersCounts, SearchUsersResult, UserAdmin } from '@model/UserAdmin'
import { UserContact } from '@model/UserContact'
import { UserLocationResult } from '@model/UserLocationResult'
import {
  ensureUrlEndsWithSlash,
  sendAccountActivationEmail,
  sendResetPasswordEmail,
  validateAlias,
  xcomMemberAvatarFull,
  xcomMemberAvatarsSmall,
} from 'core'
import {
  AccountState,
  ASSIGNABLE_ROLE_NAMES,
  aliasOriginIsSettled,
  CommunitiesSelect,
  contributionsRepro,
  DBNotFoundError,
  DbLoginUser,
  User as DbUserLegacy,
  DrizzleTransaction,
  dbCountChosenAliasesSince,
  dbCountSearchedUsers,
  dbDeleteUserAvatar,
  dbEmailTaken,
  dbEndLiteSession,
  dbEndLiteSessionsOf,
  dbFindAdminUsersPage,
  dbFindAliasesByUser,
  dbFindAuthenticatedForeignCommunityByIdentifier,
  dbFindEmailContactByUserId,
  dbFindMemberAvatarFull,
  dbFindMemberAvatarsSmall,
  dbFindOldestChosenAliasSince,
  dbFindOwnAlias,
  dbFindProjectBrandingByAlias,
  dbFindProjectSpaceId,
  dbFindUserAvatarFull,
  dbFindUserAvatarSmall,
  dbFindUserByIdLegacy,
  dbFindUserContactByCodeAndTypes,
  dbFindUserLoginByEmail,
  dbFindUsers,
  dbFindUserWithContactByEmail,
  dbInsertEvent,
  dbInsertUserAlias,
  dbLockUserRowDrizzle,
  dbMarkAliasAdopted,
  dbRecoverUser,
  dbReleaseUnconfirmedEmailChangeFor,
  dbSaveUser,
  dbSelectForeignUsersPage,
  dbSelectUserRole,
  dbSoftRemoveUser,
  dbUpsertUserAvatar,
  dbUserContactUpdate,
  dbUserContactUpdateField,
  dbUserUpdateField,
  dbUserUpdatePassword,
  drizzleDb,
  EventType,
  findUserByIdentifier,
  getHomeCommunityDrizzle,
  UserLoggingView,
} from 'database'
import { getLogger, Logger } from 'log4js'
import random from 'random-bigint'
import {
  ALIAS_QUOTA_PER_WINDOW,
  ALIAS_QUOTA_WINDOW_MS,
  communityIdentifierSchema,
  FirstCreationStatus,
  isUsableLocation,
  languageSchema,
  MEMBER_AVATARS_MAX_REFS,
  OptInType,
  PasswordHashPriority,
  parseOrThrowFirstIssue,
  passwordSchema,
  Result,
  USER_NOT_FOUND,
  Uuid,
  uint64StringSchema,
  updateAllDefinedAndChanged,
  VoidResult,
  XComRequestError,
} from 'shared'
import {
  Arg,
  Args,
  Authorized,
  Ctx,
  FieldResolver,
  Int,
  Mutation,
  Query,
  Resolver,
  Root,
} from 'type-graphql'
import { IRestResponse } from 'typed-rest-client'
import { EntityNotFoundError, Point } from 'typeorm'
import * as v from 'valibot'
import { matchingKeyingRun } from '@/apis/anthropic/matching/keyingRun'
import { mapMemberCount } from '@/apis/gms/mapMemberCount'
import { HumHubClient } from '@/apis/humhub/HumHubClient'
import { Account as HumhubAccount } from '@/apis/humhub/model/Account'
import { GetUser } from '@/apis/humhub/model/GetUser'
import { PostUser } from '@/apis/humhub/model/PostUser'
import { subscribe } from '@/apis/KlicktippController'
import { encode } from '@/auth/JWT'
import { liteTokenHash, PASSWORD_CONFIRMATION_REQUIRED } from '@/auth/LiteSession'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { accountStateFromFields } from '@/data/AccountState.logic'
import { canEmailResend, isEmailVerificationCodeValid } from '@/data/EmailVerificationCode.logic'
import {
  MEMBER_AVATARS_FULL_MAX_PER_REQUEST,
  MEMBER_AVATARS_RELAYS_MAX_PER_REQUEST,
  splitMemberRefsByCommunity,
  USER_AVATARS_ACCEPTED_MAX_PER_REQUEST,
} from '@/data/MemberAvatars.logic'
import { PublishNameLogic } from '@/data/PublishName.logic'
import { isEligible } from '@/interactions/firstCreation/FirstCreation.context'
import { createUserSchema } from '@/interactions/registerUser'
import { registerUser } from '@/interactions/registerUser/registerUser.context'
import { encryptPassword, fakeVerifyPassword, verifyPassword } from '@/password/PasswordEncryptor'
import { Context, getClientTimezoneOffset, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'
import { durationInMinutesFromDates, getTimeDurationObject, printTimeDuration } from '@/util/time'
import { startLiteSession } from './LiteSessionResolver'
import { acceptAvatarRenditions } from './util/acceptAvatarRenditions'
import { authenticateGmsUserPlayground } from './util/authenticateGmsUserPlayground'
import { communityNameOf, resolveCommunityUuid } from './util/communities'
import { compareGmsRelevantUserSettings } from './util/compareGmsRelevantUserSettings'
import { mayKnowFindable } from './util/findableOnMap'
import { getKlicktippState } from './util/getKlicktippState'
import { Location2Point, Point2Location } from './util/Location2Point'
import { makeEventMatchingEntry } from './util/makeEventMatchingEntry'
import { maySeeRealName } from './util/maySeeRealName'
import { describeModeratorCreationGroups } from './util/moderatorCreationGroupScope'
import { deleteUserRole, setUserRole } from './util/modifyUserRole'
import { readEventMatchingArrival } from './util/readEventMatchingArrival'
import { sendUsersToGms } from './util/sendUserToGms'
import { syncHumhub } from './util/syncHumhub'
import {
  removeDeletedUserFromGms,
  removeUserFromGms,
  returnRestoredAccountToGms,
} from './util/syncMatchingEntryToGms'

const createLogger = (method: string) =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.UserResolver.${method}`)

// The account-creation flow lives in the registerUser interaction
// (backend/src/interactions/registerUser).

export const activationLink = (verificationCode: string, logger: Logger): string => {
  logger.debug(`activationLink(${verificationCode})...`)
  return CONFIG.EMAIL_LINK_SETPASSWORD + verificationCode.toString()
}

/**
 * What another community answers about the pictures of its members, asked by `ask`. This
 * server stores none of them (AS-004), and the other side decides with its own rule who may be
 * shown (core memberAvatars answeringSide, mayBeShownToMembers).
 *
 * ★ Nothing the other community does becomes an error here: an unknown community, one the
 * handshake has not completed with, no answer in time, a refusal, an answer that does not hold
 * up -- null, the member gets no faces from there this time, and the rest of their request is
 * untouched.
 */
const relayMemberAvatars = async <T>(
  communityUuid: Uuid,
  ask: (community: CommunitiesSelect) => Promise<Result<T, XComRequestError>>,
): Promise<T | null> => {
  // the other side refuses a community that has not completed the handshake with it
  const community = await dbFindAuthenticatedForeignCommunityByIdentifier(communityUuid)
  if (!community) {
    return null
  }
  const answer = await ask(community)
  if (!answer.success) {
    createLogger('relayMemberAvatars').warn(
      'no member pictures from another community',
      answer.error.message,
    )
    return null
  }
  return answer.value
}

/**
 * Whether the member's current name is one of their own, not one the system built. Compared
 * without regard to case, because the column is utf8mb4_unicode_ci and so is every lookup that
 * writes it. A member who only changes the capitalisation of their own name keeps the very same
 * row - a `===` here would stop finding it and put them back in front of the first-login window
 * with no way out: keeping the name reports "already settled" without changing anything, so the
 * window would return on every sign-in until they spent one of their four picks.
 */
const holdsSettledAlias = (
  owned: { alias: string; origin: Parameters<typeof aliasOriginIsSettled>[0] }[],
  alias: string | null | undefined,
) => {
  const current = alias?.toLowerCase()
  return owned.some(
    (row) => row.alias.toLowerCase() === current && aliasOriginIsSettled(row.origin),
  )
}

/** What `aliasStatus` and GET /api/account-settings answer (AliasStatus). */
export async function aliasStatusOf(user: {
  id: number
  alias?: string | null
}): Promise<AliasStatus> {
  const since = new Date(Date.now() - ALIAS_QUOTA_WINDOW_MS)
  const picked = await dbCountChosenAliasesSince(user.id, since)
  const owned = await dbFindAliasesByUser(user.id)

  const status = new AliasStatus()
  status.changesLeft = Math.max(0, ALIAS_QUOTA_PER_WINDOW - picked)
  status.ownAliases = owned.map((row) => row.alias)
  status.aliasSettled = holdsSettledAlias(owned, user.alias)
  status.nextChangeAt = null
  if (status.changesLeft === 0) {
    // The window rolls, so it is the oldest pick still inside it that frees the next
    // slot - a year after it was made, not a year from today.
    const oldest = await dbFindOldestChosenAliasSince(user.id, since)
    if (oldest) {
      status.nextChangeAt = new Date(oldest.createdAt.getTime() + ALIAS_QUOTA_WINDOW_MS)
    }
  }
  return status
}

/**
 * Whether the code of a mailed link still sets a password: refused with the text that goes out to
 * whoever asks. The GraphQL query `queryOptIn` and GET /api/opt-in/:code ask it.
 */
export async function checkOptInCode(optIn: string): Promise<VoidResult> {
  const logger = createLogger('queryOptIn')
  logger.addContext('optIn', optIn.substring(0, 4))
  logger.info(`queryOptIn...`)
  // ⛔ The refusals below have to be ONE answer, and this message goes out to the
  // caller - whoever asks must not learn which of them they hit, the way `setPassword`
  // funnels its own cases into one sentence. The wording is the one TypeORM's lookup
  // used to throw.
  const unknownCode = () => ({
    success: false as const,
    error: new EntityNotFoundError('UserContact', { where: { emailVerificationCode: optIn } }),
  })
  // validate code - before BigInt(), which would throw on it
  const validCode = v.safeParse(uint64StringSchema, optIn)
  if (!validCode.success) {
    return unknownCode()
  }
  // The same types `setPassword` takes: a change code answers nothing here - and it
  // answers it exactly the way an unknown code does. Neither does a code `setPassword`
  // would refuse anyway, or the form would appear only for the submit to fail.
  const userContact = await dbFindUserContactByCodeAndTypes(BigInt(validCode.output), [
    OptInType.EMAIL_OPT_IN_REGISTER,
    OptInType.EMAIL_OPT_IN_RESET_PASSWORD,
  ])
  // ⛔ And the third place that has to ask the same thing. `userContact.user` is joined
  // over `users.email_id`, so it is empty for a row that is no longer the member's
  // address - and such a row keeps its verification code when the account moves on. Two
  // paths already refuse it (`setPassword`, `AssistedRegistrationResolver.confirmEmail`);
  // this one said "valid", the form appeared, and the submit button then refused. A dead
  // end at the END of the road is worse than a refusal at its start, so it refuses here
  // too - and exactly the way an unknown code is refused.
  if (!userContact) {
    return unknownCode()
  }
  if (!userContact.user) {
    logger.warn('optIn belongs to an address the member has left behind')
    return unknownCode()
  }
  logger.addContext('user', userContact.userId)
  logger.debug('found optInCode', userContact.id)
  // Code is only valid for `CONFIG.EMAIL_CODE_VALID_TIME` minutes
  if (!isEmailVerificationCodeValid(userContact.updatedAt || userContact.createdAt)) {
    return {
      success: false,
      error: new LogError(
        `Email was sent more than ${printTimeDuration(CONFIG.EMAIL_CODE_VALID_TIME)} ago`,
      ),
    }
  }
  logger.info(`queryOptIn successful...`)
  return { success: true }
}

@Resolver(() => User)
export class UserResolver {
  @Authorized([RIGHTS.VERIFY_LOGIN])
  @Query(() => User)
  async verifyLogin(@Ctx() context: Context): Promise<User> {
    const logger = createLogger('verifyLogin')
    logger.info('verifyLogin...')
    // TODO refactor and do not have duplicate code with login(see below)
    const userEntity = getUserLegacy(context)
    logger.addContext('user', userEntity.id)
    const user = new User(userEntity)
    // Group functions: hand the admin interface the moderator's visibility scope
    // so its group filter can offer only the groups they may work in. Loaded from the role
    // directly (like loadModeratorScope), so it does not depend on how the context happened
    // to load the user's role. Same derivation as the community info page.
    const role = await dbSelectUserRole(userEntity.id)
    const moderatorCreationGroups = describeModeratorCreationGroups(role)
    user.visibleCreationGroups = moderatorCreationGroups.tags
    user.seesAllCreationGroups = moderatorCreationGroups.seesAllCreationGroups
    user.seesUntagged = moderatorCreationGroups.seesUntagged
    // Support-Anfragen K6: whether they handle support requests, as isAuthorized decided it for
    // this very request (roleOfHolder) -- the admin shows "Support" by it.
    user.handlesSupportTickets = context.role?.hasRight(RIGHTS.MANAGE_SUPPORT_TICKETS) ?? false
    // The member's own profile picture. The login gets it joined onto the user row
    // (dbFindUserLoginByEmail); here the row comes off the context, which is the TypeORM
    // entity and cannot carry it, so it is read on its own.
    //
    // ⛔ Not optional, and MORE load-bearing than before: the wallet's `/authenticate`
    // handoff (routes/guards.js) feeds this answer straight into the login store action,
    // and that action now commits `data.avatar ?? null`. So a verifyLogin that leaves the
    // field null no longer merely fails to fill the store -- it CLEARS a picture that was
    // there, and the member arrives from the token link with initials. The two other
    // callers of that query document (the session-renewal modal, the matching page) ask
    // for the field because they share the document and ignore what comes back.
    const avatar = await dbFindUserAvatarSmall(userEntity.id)
    user.avatar = avatar.success ? avatar.value.toString('base64') : null

    logger.debug(`verifyLogin... successful`)
    user.klickTipp = await getKlicktippState(userEntity.emailContact.email)
    return user
  }

  @Authorized([RIGHTS.LOGIN])
  @Mutation(() => User)
  async login(
    @Args() { email, password, project, keepSignedIn }: UnsecureLoginArgs,
    @Ctx() context: Context,
  ): Promise<User> {
    const logger = createLogger('login')
    logger.info(`login with ${email.substring(0, 3)}..., project=${project} ...`)
    email = email.trim().toLowerCase()
    // Everything about the member in one read -- row, role, address and picture. The
    // four separate reads this replaces are described at dbFindUserLoginByEmail.
    let loginUserResult: Result<DbLoginUser, DBNotFoundError>
    try {
      loginUserResult = await dbFindUserLoginByEmail(email)
    } catch (e) {
      // Not "no such address": the read itself went wrong (a broken row, the database
      // away). Logged as the error it is, and answered like an unknown address, because
      // an error message is not something an unauthenticated caller gets to see.
      await fakeVerifyPassword()
      logger.error(`login failed, reading the account raised: ${e}`)
      throw new Error('No user with this credentials')
    }
    if (!loginUserResult.success) {
      await fakeVerifyPassword()
      // don't log email any longer because of CWE-532
      logger.warn(`login failed, user not found`)
      throw new Error('No user with this credentials')
    }
    const dbUser: DbLoginUser = loginUserResult.value
    // add technical user identifier in logger-context for layout-pattern X{user} to print it in each logging message
    logger.addContext('user', dbUser.id)

    if (dbUser.deletedAt) {
      await fakeVerifyPassword()
      logger.warn('login failed, user was deleted')
      // the same answer as for an unknown address, against CWE-203
      throw new Error('No user with this credentials')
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
      throw new Error('The Users email is not validate yet')
    }
    if (dbUser.passwordEncryptionType === PasswordEncryptionType.NO_PASSWORD) {
      // TODO we want to catch this on the frontend and ask the user to check his emails or resend code
      logger.warn('login failed, user has not set a password yet')
      throw new Error('The User has not set a password yet')
    }
    if (!(await verifyPassword(dbUser, password, PasswordHashPriority.HIGH))) {
      logger.warn('login failed, wrong password')
      throw new Error('No user with this credentials')
    }

    // request to humhub and klicktipp run in parallel
    let humhubUserPromise: Promise<IRestResponse<GetUser>> | undefined
    let projectBrandingSpaceIdPromise: Promise<number | null | undefined> | undefined
    const klicktippStatePromise = getKlicktippState(dbUser.emailContact.email)
    if (CONFIG.HUMHUB_ACTIVE && dbUser.humhubAllowed) {
      const getHumhubUser = new PostUser(dbUser)
      humhubUserPromise = HumHubClient.getInstance()?.userByUsernameAsync(
        getHumhubUser.account.username,
      )
    }
    if (project) {
      projectBrandingSpaceIdPromise = dbFindProjectSpaceId(project)
    }

    if (
      (dbUser.passwordEncryptionType as PasswordEncryptionType) !==
      PasswordEncryptionType.GRADIDO_ID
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

    // Login runs on an inalienable right, so no authenticated caller exists while this
    // answer is serialised -- but the member HAS just proven who they are, and from here
    // on everything below is entitled to know it. Without this line the
    // firstName/lastName field resolvers would read the owner exception as "not you" and
    // the wallet's own store would fill with null names. Same for the own-view-only
    // fields: the picture and its visibility switch travel with the login answer because
    // this line is what lets their guards recognise the owner.
    context.user = dbUser

    const user = new User(dbUser, keepSignedIn ? await startLiteSession(context) : undefined)

    context.setHeaders.push({
      key: 'token',
      value: encode(dbUser.gradidoId),
    })

    await dbInsertEvent({
      type: EventType.USER_LOGIN,
      affectedUserId: dbUser.id,
      actingUserId: dbUser.id,
    })
    const projectBrandingSpaceId = await projectBrandingSpaceIdPromise
    logger.debug('project branding: ', projectBrandingSpaceId)
    // load humhub state
    if (humhubUserPromise) {
      try {
        const result = await humhubUserPromise
        user.humhubAllowed = result?.result?.account.status === 1
        if (user.humhubAllowed && result?.result?.account?.username) {
          await syncHumhub(null, dbUser, result.result.account.username, projectBrandingSpaceId)
        }
      } catch (e) {
        logger.error("couldn't reach out to humhub, disable for now", e)
        user.humhubAllowed = false
      }
    }
    user.klickTipp = await klicktippStatePromise
    logger.info('successful Login')
    return user
  }

  /**
   * `liteToken`: the device's long-lived sign-in ("Angemeldet bleiben"), which ends with it. The
   * wallet hands it over also where the request comes with the session of the hour.
   */
  @Authorized([RIGHTS.LOGOUT])
  @Mutation(() => Boolean)
  async logout(
    @Ctx() context: Context,
    @Arg('liteToken', () => String, { nullable: true }) liteToken?: string | null,
  ): Promise<boolean> {
    if (liteToken) {
      await dbEndLiteSession(getUser(context).id, liteTokenHash(liteToken))
    }
    await dbInsertEvent({
      type: EventType.USER_LOGOUT,
      affectedUserId: getUser(context).id,
      actingUserId: getUser(context).id,
    })
    return true
  }

  @Authorized([RIGHTS.CREATE_USER])
  @Mutation(() => Boolean)
  async createUser(
    @Args()
    args: CreateUserArgs,
  ): Promise<boolean> {
    const logger = createLogger('createUser')
    const shortEmail = args.email.substring(0, 3)
    logger.addContext('email', shortEmail)

    const infos = []
    infos.push(`language=${args.language}`)
    if (args.redeemCode) {
      infos.push(`redeemCode=${args.redeemCode?.substring(0, 6)}`)
    }
    if (args.project) {
      infos.push(`project=${args.project}`)
    }
    // That a guarantor code came along, never the code itself: for ten minutes it vouches for an
    // account in a member's name. The request log writes no variables.
    if (args.guarantorCode) {
      infos.push('guarantorCode')
    }
    // That an event link's entry came along, never its words: an interest named beside an
    // address says something about the person. The request log writes no variables.
    if (args.eventMatchingEntry) {
      infos.push('eventMatchingEntry')
    }
    logger.info(`createUser(${infos.join(', ')})`)

    return (await registerUser(parseOrThrowFirstIssue(createUserSchema, args), logger)) !== 0
  }

  @Authorized([RIGHTS.SEND_RESET_PASSWORD_EMAIL])
  @Mutation(() => Boolean)
  async forgotPassword(@Arg('email') email: string): Promise<boolean> {
    const logger = createLogger('forgotPassword')
    const shortEmail = email.substring(0, 3)
    logger.addContext('email', shortEmail)
    logger.info('forgotPassword...')
    email = email.trim().toLowerCase()
    // withDeleted: a deleted member is answered like an unknown one, but logged.
    const user = await dbFindUserWithContactByEmail(email, true)
    if (!user || user.deletedAt || user.emailContact.deletedAt) {
      if (!user) {
        logger.debug(`fail on find UserContact`)
      } else {
        logger.warn(`user ${user.id} or user contact ${user.emailId} was deleted`)
      }
      return true
    }
    logger.removeContext('email')
    logger.addContext('user', user.id)

    if (!canEmailResend(user.emailContact.updatedAt || user.emailContact.createdAt)) {
      const diff = durationInMinutesFromDates(
        user.emailContact.updatedAt || user.emailContact.createdAt,
        new Date(),
      )
      logger.warn(
        `email already sent ${printTimeDuration(diff)} ago, min wait time: ${printTimeDuration(CONFIG.EMAIL_CODE_REQUEST_TIME)}`,
      )
      throw new LogError(
        `Email already sent less than ${printTimeDuration(CONFIG.EMAIL_CODE_REQUEST_TIME)} ago`,
      )
    }
    const emailVerificationCode = random(64)
    const affectedRows = await dbUserContactUpdate(user.emailContact.id, {
      updatedAt: new Date(),
      emailResendCount: user.emailContact.emailResendCount + 1,
      emailVerificationCode,
      emailOptInTypeId: OptInType.EMAIL_OPT_IN_RESET_PASSWORD,
    })
    if (affectedRows !== 1) {
      throw new LogError('Unable to save email verification code', user.emailContact.id)
    }

    // ⛔ To the stored address, never to the one typed in. The lookup compares under
    // utf8mb4_unicode_ci, which ignores accents: "admin@gradidó.net" finds the account of
    // "admin@gradido.net", and a mail sent to the input would hand that account's reset
    // link to whoever owns the look-alike domain. Not fixed by validating the input with
    // emailSchema: the stored address is the salt of PasswordEncryptionType.EMAIL and
    // must stay findable as it is.
    await sendResetPasswordEmail({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.emailContact.email,
      language: user.language,
      resetLink: activationLink(emailVerificationCode.toString(), logger),
      timeDurationObject: getTimeDurationObject(CONFIG.EMAIL_CODE_VALID_TIME),
    })

    logger.info(`forgotPassword successful...`)
    await dbInsertEvent({
      type: EventType.EMAIL_FORGOT_PASSWORD,
      affectedUserId: user.id,
      actingUserId: 0,
    })

    return true
  }

  @Authorized([RIGHTS.SET_PASSWORD])
  @Mutation(() => Boolean)
  async setPassword(
    @Arg('code') code: string,
    @Arg('password') password: string,
  ): Promise<boolean> {
    const logger = createLogger('setPassword')
    // Validate Password
    const validPassword = v.safeParse(passwordSchema, password)
    if (!validPassword.success) {
      throw new LogError(validPassword.issues[0].message)
    }
    // validate code - before BigInt(), which would throw on it
    const validCode = v.safeParse(uint64StringSchema, code)
    if (!validCode.success) {
      await fakeVerifyPassword()
      throw new Error('Could not login with emailVerificationCode')
    }
    // load code
    // A pending e-mail change carries a code of the same kind, but that code confirms an
    // address - it must not log anybody in. Its row is excluded here by its opt-in type.
    const userContact = await dbFindUserContactByCodeAndTypes(BigInt(validCode.output), [
      OptInType.EMAIL_OPT_IN_REGISTER,
      OptInType.EMAIL_OPT_IN_RESET_PASSWORD,
    ])
    // `userContact.user` is joined over `users.email_id` and is empty for every row that
    // is not the member's current address. A row keeps its verification code when the
    // account moves on to another address, so an old "set your password" link can land here
    // pointing at an address the member gave up. It must not set a password - and it has to
    // read from outside exactly like a code we never had. The check stands BEFORE the window
    // check, which would otherwise be reached with a null user.
    if (!userContact || !userContact.user) {
      // code wasn't in db, so we can write it into log without hesitation
      if (!userContact) {
        logger.debug(`invalid emailVerificationCode=${code}`)
      } else {
        logger.warn(`emailVerificationCode belongs to a former address, contact=${userContact.id}`)
      }
      // make code oracle harder
      await fakeVerifyPassword()
      throw new Error('Could not login with emailVerificationCode')
    }

    logger.addContext('user', userContact.user.id)
    // Code is only valid for `CONFIG.EMAIL_CODE_VALID_TIME` minutes
    if (!isEmailVerificationCodeValid(userContact.updatedAt || userContact.createdAt)) {
      throw new LogError(
        `Email was sent more than ${printTimeDuration(CONFIG.EMAIL_CODE_VALID_TIME)} ago`,
      )
    }

    const user = userContact.user

    // Update Password
    const passwordEncryptionType = PasswordEncryptionType.GRADIDO_ID
    const accountState = AccountState.ACTIVATED
    const passwordHash = await encryptPassword(
      { passwordEncryptionType, gradidoId: user.gradidoId },
      password,
    )
    if (
      passwordHash === user.password &&
      user.passwordEncryptionType === passwordEncryptionType &&
      user.accountState === accountState &&
      userContact.emailChecked
    ) {
      logger.debug(
        `user ${user.id} set same passwort again on activated account and activated contact`,
      )
      return false
    }
    await drizzleDb().transaction(
      async (tx) => {
        if (
          passwordHash !== user.password ||
          user.passwordEncryptionType !== passwordEncryptionType ||
          user.accountState !== accountState
        ) {
          const affectedRows = await dbUserUpdatePassword(
            user.id,
            passwordEncryptionType,
            passwordHash,
            accountState,
            tx,
          )
          if (affectedRows !== 1) {
            logger.error(`error updating password for user: ${user.id}`)
            throw new Error('Error on updating')
          }
        }
        // Activate EMail
        if (!userContact.emailChecked) {
          const affectedRows = await dbUserContactUpdateField(
            userContact.id,
            'emailChecked',
            true,
            tx,
          )
          if (affectedRows !== 1) {
            logger.error(`error updating user contact ${userContact.id} to emailChecked = true`)
            throw new Error('Error on updating')
          }
        }
        // A new password ends every long-lived sign-in of the member ("Angemeldet bleiben"):
        // whoever asked for it may have lost a device. In the password's own transaction: a
        // password that is set has ended them.
        await dbEndLiteSessionsOf(user.id, tx)
      },
      { isolationLevel: 'repeatable read' },
    )
    logger.info('Password changed, account and contact is active')

    // After the commit: an entry an event link noted at the registration must not be made
    // for a confirmation that then fell through, and a failing entry must not take the
    // confirmation back. It does not throw, and makes the entry once.
    // TODO do we always signUp the user to Klicktipp? How to handle things with old users?
    if (userContact.emailOptInTypeId === OptInType.EMAIL_OPT_IN_REGISTER) {
      await makeEventMatchingEntry(user.id)
      try {
        await subscribe(
          userContact.email,
          user.language,
          user.firstName ?? undefined,
          user.lastName ?? undefined,
        )
        logger.debug('Success subscribe to klicktipp')
      } catch (e) {
        logger.error('Error subscribing to klicktipp', e)
      }
    }
    if (user.accountState !== accountState) {
      await dbInsertEvent({
        type: EventType.USER_ACTIVATE_ACCOUNT,
        affectedUserId: user.id,
        actingUserId: user.id,
      })
    }

    return true
  }

  @Authorized([RIGHTS.QUERY_OPT_IN])
  @Query(() => Boolean)
  async queryOptIn(@Arg('optIn') optIn: string): Promise<boolean> {
    const checked = await checkOptInCode(optIn)
    if (!checked.success) {
      throw checked.error
    }
    return true
  }

  @Authorized([RIGHTS.CHECK_USERNAME])
  @Query(() => Boolean)
  async checkUsername(
    @Arg('username') username: string,
    @Ctx() context: Context,
  ): Promise<boolean> {
    try {
      const user = getUser(context)
      await validateAlias(username, user?.id)
      return true
    } catch {
      return false
    }
  }

  @Authorized([RIGHTS.UPDATE_USER_INFOS])
  @Mutation(() => Boolean)
  async updateUserInfos(
    @Args() updateUserInfosArgs: UpdateUserInfosArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const {
      firstName,
      lastName,
      alias,
      language,
      password,
      passwordNew,
      hideAmountGDD,
      hideAmountGDT,
      humhubAllowed,
      gmsAllowed,
      avatarVisibleToMembers,
      transfersInChat,
      gmsPublishName,
      humhubPublishName,
      gmsLocation,
      gmsPublishLocation,
      aboutMe,
    } = updateUserInfosArgs
    let user = getUserLegacy(context)
    const logger = createLogger('updateUserInfos')
    logger.addContext('user', user.id)
    // log only if a value is set
    logger.info(`updateUserInfos...`, {
      firstName: firstName !== undefined,
      lastName: lastName !== undefined,
      alias: alias !== undefined,
      language: language !== undefined,
      password: password !== undefined,
      passwordNew: passwordNew !== undefined,
      hideAmountGDD: hideAmountGDD !== undefined,
      hideAmountGDT: hideAmountGDT !== undefined,
      humhubAllowed: humhubAllowed !== undefined,
      gmsAllowed: gmsAllowed !== undefined,
      avatarVisibleToMembers: avatarVisibleToMembers !== undefined,
      transfersInChat: transfersInChat !== undefined,
      gmsPublishName: gmsPublishName !== undefined,
      humhubPublishName: humhubPublishName !== undefined,
      gmsLocation: gmsLocation !== undefined,
      gmsPublishLocation: gmsPublishLocation !== undefined,
      aboutMe: aboutMe !== undefined,
    })

    // Switching findable (`gmsAllowed`) on needs a place - the one stored, or one sent along
    // in the same save. Findable hands the member to the GMS, and the GMS cannot hold a member
    // it cannot place: `GmsUser` refuses to build one without a location ("Missing Location"),
    // and migration 0140 switched every member without one off for that reason. This is the
    // same rule on the way in, so a save cannot bring that state back.
    //
    // Only the switch from off to on is asked. Switching off, not sending the setting, or
    // sending it on while it already is, needs no place: a member left findable without one,
    // before this rule, is not made any worse by a save that keeps it, and can still save the
    // rest.
    //
    // Refused before anything is written, and as a code - the wallet says it in the member's
    // words.
    if (
      gmsAllowed === true &&
      !user.gmsAllowed &&
      !isUsableLocation(Point2Location(user.location as Point)) &&
      !isUsableLocation(gmsLocation)
    ) {
      logger.warn('refused to switch findable on without a location')
      throw new LogError('GMS_LOCATION_REQUIRED')
    }

    const updateUserInGMS = compareGmsRelevantUserSettings(user, updateUserInfosArgs)
    // Read before the update overwrites it: gmsAllowed going true -> false is the
    // member leaving the GMS. compareGmsRelevantUserSettings only reports the way
    // in (it checks `updateUserInfosArgs.gmsAllowed &&`), which is precisely why
    // leaving never reached the GMS. Kept next to the gmsRegistered check below
    // rather than replaced by it: a member whose publish failed on the way in is
    // not marked as registered, and their copy may still have landed over there.
    const gmsConsentWithdrawn = user.gmsAllowed && updateUserInfosArgs.gmsAllowed === false
    // And the way in, read before the update as well: the member starts taking part with this
    // save, and the words of their entries are worked out from now on (below).
    const joinsGms = !user.gmsAllowed && updateUserInfosArgs.gmsAllowed === true
    const publishNameLogic = new PublishNameLogic(user)
    const oldHumhubUsername = publishNameLogic.getUserIdentifier(
      user.humhubPublishName as PublishNameType,
    )
    let updated = updateAllDefinedAndChanged(user, {
      firstName,
      lastName,
      hideAmountGDD,
      hideAmountGDT,
      humhubAllowed,
      gmsAllowed,
      avatarVisibleToMembers,
      transfersInChat,
      gmsPublishName: gmsPublishName?.valueOf(),
      humhubPublishName: humhubPublishName?.valueOf(),
      gmsPublishLocation: gmsPublishLocation?.valueOf(),
      aboutMe,
    })

    if (language) {
      if (!v.safeParse(languageSchema, language).success) {
        logger.warn('try to set unsupported language', language)
        throw new LogError('Given language is not a valid language or not supported')
      }
      user.language = language
      updated = true
    }

    let newPasswordHash: bigint | undefined
    if (password && passwordNew) {
      // Not on the device's long-lived sign-in (LITE_RIGHTS): the wallet asks for the password and
      // sends the change again with a session of the usual kind.
      if (context.liteSession) {
        throw new LogError(PASSWORD_CONFIRMATION_REQUIRED)
      }
      // Validate Password
      const validPassword = v.safeParse(passwordSchema, passwordNew)
      if (!validPassword.success) {
        // TODO: log which rule(s) wasn't met
        logger.warn('try to set invalid password')
        throw new Error(validPassword.issues[0].message)
      }

      if (!(await verifyPassword(user, password))) {
        logger.debug('old password is invalid')
        throw new LogError(`Old password is invalid`)
      }

      // The scheme first: encryptPassword reads the salt rule off the entity it is handed.
      user.passwordEncryptionType = PasswordEncryptionType.GRADIDO_ID
      newPasswordHash = await encryptPassword(user, passwordNew)
      // Kept on the entity as well: the save below diffs it against the row, which already
      // holds the new hash by then, and would otherwise write the old one back.
      user.password = newPasswordHash
    }

    if (gmsLocation) {
      user.location = Location2Point(gmsLocation)
      updated = true
    }

    // Taking a name inserts a row and moves the marker; reclaiming one the member
    // already owns only moves the marker. Leaving a name writes nothing - its row is
    // already there. That is why the number of picked rows in a year is exactly how
    // often somebody chose, and why coming back to an earlier name is free.
    // The only change that writes two tables, so the only one in a transaction. It comes
    // after every other check: once it has committed, nothing may refuse the request.
    let aliasChanged = false
    if (alias && alias !== user.alias) {
      const userId = user.id
      await drizzleDb().transaction(
        async (tx: DrizzleTransaction) => {
          // Two changes at once would both count the same picks and both insert, past the
          // quota: the second waits here and then counts the first one's row.
          await dbLockUserRowDrizzle(userId, tx)
          await validateAlias(alias, userId, tx)
          const ownAlready = await dbFindOwnAlias(userId, alias, tx)
          if (!ownAlready) {
            const since = new Date(Date.now() - ALIAS_QUOTA_WINDOW_MS)
            const picked = await dbCountChosenAliasesSince(userId, since, tx)
            if (picked >= ALIAS_QUOTA_PER_WINDOW) {
              logger.warn('alias quota exhausted', picked)
              throw new LogError('ALIAS_QUOTA_EXHAUSTED')
            }
            const inserted = await dbInsertUserAlias({ userId, alias, origin: 'chosen' }, tx)
            if (!inserted.success) {
              // taken by somebody else between the check above and this insert
              logger.warn('alias taken while it was being set', inserted.error)
              throw new Error('Given alias is already in use')
            }
            logger.debug('member took a new alias')
          } else {
            logger.debug('member reclaimed an alias they already owned')
          }
          if ((await dbUserUpdateField(userId, 'alias', alias, tx)) !== 1) {
            logger.error(`update alias for user=${userId} failed`)
            throw new Error('Error saving user')
          }
        },
        { isolationLevel: 'repeatable read' },
      )
      user.alias = alias
      aliasChanged = true
    }

    // early exit if no update was made
    if (!updated && !aliasChanged && newPasswordHash === undefined) {
      return true
    }

    // Everything else is one row in one table and needs no transaction -- but the password: every
    // long-lived sign-in of the member ends with it, as with a reset (setPassword), and the two
    // land together or not at all.
    try {
      if (newPasswordHash !== undefined) {
        const passwordHash = newPasswordHash
        await drizzleDb().transaction(async (tx: DrizzleTransaction) => {
          await dbUserUpdatePassword(
            user.id,
            PasswordEncryptionType.GRADIDO_ID,
            passwordHash,
            undefined,
            tx,
          )
          await dbEndLiteSessionsOf(user.id, tx)
        })
      }
      if (updated) {
        user = await dbSaveUser(user)
      }
    } catch (err) {
      const errorMessage = 'Error saving user'
      logger.error(errorMessage, err)
      throw new Error(errorMessage)
    }
    logger.info('updateUserInfos() successfully finished...')
    logger.debug('writing User data successful...', new UserLoggingView(user))
    await dbInsertEvent({
      type: EventType.USER_INFO_UPDATE,
      affectedUserId: user.id,
      actingUserId: user.id,
    })

    // validate if user settings are changed with relevance to update gms-user
    try {
      if (CONFIG.GMS_ACTIVE && !user.gmsAllowed && (gmsConsentWithdrawn || user.gmsRegistered)) {
        // The member does not take part, and the GMS may hold them anyway: they just
        // left, or a copy was made of them that never should have been. Deleting over
        // there is idempotent, so doing it once too often costs one request, while
        // doing it once too rarely leaves them findable by name and on the map.
        logger.debug(`member does not take part in the gms, delete user in gms...`)
        await removeUserFromGms(user)
      } else if (CONFIG.GMS_ACTIVE && updateUserInGMS && user.gmsAllowed) {
        logger.debug(`changed user-settings relevant for gms-user update...`)
        const homeCom = await getHomeCommunityDrizzle()
        if (homeCom.gmsApiKey !== null) {
          logger.debug(`send User to Gms...`)
          // A member the GMS does not hold is built there from scratch, so their live
          // entries have to travel with them - withdrawing consent removes the member
          // and everything of theirs, and this is what brings the entries back when
          // they join again. For a member the GMS already holds, sending the settings
          // alone is enough and leaves their entries untouched.
          const sent = await sendUsersToGms([user], homeCom, !user.gmsRegistered)
          logger.debug(`sendUserToGms successfully.`)
          // The words of a member's entries are worked out only while the member takes part
          // (mayReachTheGms), so a member who joins with this save - registered through an event
          // link, say - has entries the GMS now holds without words, and a search finds nothing
          // with them. The keying run is asked now rather than at its next tick, up to a minute
          // away: the map searches the moment it opens. Only where the send went through, so
          // the words are published to a member the GMS holds; where it did not, the run's tick
          // tries as before. Not on the other saves of a member who takes part already: they
          // leave no entry without words.
          if (sent && joinsGms) {
            matchingKeyingRun.nudge()
          }
        }
      }
    } catch (e) {
      logger.error('error sync user with gms', e)
    }
    try {
      if (CONFIG.HUMHUB_ACTIVE) {
        await syncHumhub(updateUserInfosArgs, user, oldHumhubUsername)
      }
    } catch (e) {
      logger.error('error sync user with humhub', e)
    }

    return true
  }

  /**
   * Sets the member's own profile picture.
   *
   * Deliberately its own mutation rather than another field on updateUserInfos: that one
   * carries fifteen settings and runs compareGmsRelevantUserSettings, which starts a GMS
   * and HumHub sync when something relevant changed. A picture has nothing to say to
   * either system, and every change of it would set both in motion.
   *
   * Both arguments are base64 without a data URI prefix, and both come from the same
   * crop: the browser draws the visible square twice, at 128 and at 512. They arrive
   * together because they belong together — storing one without the other would leave
   * the member with two pictures that disagree depending on where they are looked at.
   *
   * The checks here are the backstop for a client that did neither the cropping nor the
   * step-down; see AVATAR_FULL_MAX_BYTES in `shared` for why the two limits share a
   * budget.
   *
   * ⛔ Neither rendition is stored as it came. The small one goes to every member who sees
   * this one in a list or a chat, and to other communities that ask for it, so both are
   * decoded and encoded again (acceptAvatarRenditions): what is stored was written by this
   * server from pixels alone. Once in an HTTP request, counted before any of that work is done.
   */
  @Authorized([RIGHTS.MANAGE_OWN_AVATAR])
  @Mutation(() => Boolean)
  async setUserAvatar(
    @Arg('avatarSmall') avatarSmall: string,
    @Arg('avatarFull') avatarFull: string,
    @Ctx() context: Context,
  ): Promise<boolean> {
    // ⛔ Counted in the HTTP request's budget before anything else: a document may repeat this
    // mutation under any number of aliases, with both pictures once in its variables.
    context.requestBudget.userAvatarsAccepted += 1
    const accepted = context.requestBudget.userAvatarsAccepted
    if (accepted > USER_AVATARS_ACCEPTED_MAX_PER_REQUEST) {
      throw new LogError('Too many avatar images sent at once', accepted)
    }
    const user = getUser(context)
    const logger = createLogger('setUserAvatar')
    logger.addContext('user', user.id)

    const { small, full } = await acceptAvatarRenditions(avatarSmall, avatarFull)
    logger.info(`setUserAvatar... ${small.length} + ${full.length} bytes`)

    const stored = await dbUpsertUserAvatar({
      userId: user.id,
      avatarSmall: small,
      avatarFull: full,
      mimeType: 'image/jpeg',
    })
    if (!stored.success) {
      throw new LogError('Error storing avatar image')
    }

    logger.debug('setUserAvatar... successful')
    return true
  }

  /**
   * The member's own full-size picture, on demand. Kept out of verifyLogin deliberately:
   * it is roughly ten times the everyday rendition and is wanted at two moments only —
   * printing the member card, and looking at one's own picture — so the common paths
   * should not carry it.
   *
   * ⛔ Own view only, and structurally so: it reads the id from the context and takes no
   * argument, so there is no user to ask about but oneself. That is a stronger guarantee
   * than a guard on a parameter, which the next caller can get wrong.
   */
  @Authorized([RIGHTS.VERIFY_LOGIN])
  @Query(() => String, { nullable: true })
  async avatarFull(@Ctx() context: Context): Promise<string | null> {
    // Its answer stays out of the request log (plugins.ts) -- counted before anything is read.
    context.requestBudget.profilePicturesServed += 1
    const user = getUser(context)
    const avatar = await dbFindUserAvatarFull(user.id)
    return avatar.success ? avatar.value.toString('base64') : null
  }

  /**
   * The pictures of several other members at once, for showing them next to the bookings
   * the caller shares with them.
   *
   * ★ The caller ASKS for these; nothing pushes them. A booking list carries only a date
   * per member (User.avatarUpdatedAt), so the wallet can work out which pictures it does
   * not already hold and ask for exactly those. On a second visit that is usually none.
   *
   * ⛔ The disclosure rule is not here. Whether a member's face may be shown to other
   * members lives in the query (dbFindMemberAvatarsSmall) so that no reader can forget
   * it -- this resolver could not hand out a hidden picture even if it tried.
   *
   * A member who has nothing to show is simply absent from the answer, never an error.
   * See MemberAvatar for why that is the smaller surface.
   *
   * ★ Members of ANOTHER community are asked of that community (relayMemberAvatars) and come
   * back with its uuid. Its own rule decides there; nothing of theirs is stored here (AS-004).
   */
  @Authorized([RIGHTS.VERIFY_LOGIN])
  @Query(() => [MemberAvatar])
  async memberAvatars(
    @Args(() => MemberAvatarsArgs) { refs }: MemberAvatarsArgs,
    @Ctx() context: Context,
  ): Promise<MemberAvatar[]> {
    // A cap, because without one this is a bulk download of every face in the community.
    // Sized as one page of bookings plus room for a list that happens to name a different
    // member in every row; a wallet that needs more asks twice.
    if (refs.length > MEMBER_AVATARS_MAX_REFS) {
      throw new LogError('Too many members requested at once', refs.length)
    }
    // Its answer stays out of the request log (plugins.ts).
    context.requestBudget.profilePicturesServed += 1

    const { home, foreign } = splitMemberRefsByCommunity(
      refs.map(memberRefOf),
      await resolveCommunityUuid(null),
    )

    const rows = await dbFindMemberAvatarsSmall(home)
    const avatars = rows.map((row) => {
      const avatar = new MemberAvatar()
      avatar.gradidoID = row.gradidoId
      avatar.communityUuid = row.communityUuid ?? null
      avatar.avatar = row.avatarSmall.toString('base64')
      avatar.avatarUpdatedAt = row.updatedAt
      return avatar
    })

    // Every other community is asked at the same time, each within the time limit. Expected
    // failures already arrive as an empty list; `allSettled` keeps a throw nobody expected in
    // one of them from taking this community's faces with it.
    const relayed = await Promise.allSettled(
      foreign.map(async ([communityUuid, gradidoIDs]) => {
        // ⛔ Counted in the HTTP request's budget before anything is looked up or sent, like
        // the full pictures below: aliases repeat this field inside one document.
        context.requestBudget.memberAvatarsRelayed += 1
        if (context.requestBudget.memberAvatarsRelayed > MEMBER_AVATARS_RELAYS_MAX_PER_REQUEST) {
          return []
        }
        const members = await relayMemberAvatars(communityUuid, (community) =>
          xcomMemberAvatarsSmall(community, gradidoIDs),
        )
        return (members ?? []).map((member) => {
          const avatar = new MemberAvatar()
          avatar.gradidoID = member.gradidoId
          // ⛔ The community that was asked: the wallet keys a face by the pair it asked about.
          avatar.communityUuid = communityUuid
          avatar.avatar = member.avatar
          avatar.avatarUpdatedAt = member.avatarUpdatedAt
          return avatar
        })
      }),
    )
    for (const answer of relayed) {
      if (answer.status === 'fulfilled') {
        avatars.push(...answer.value)
      }
    }
    return avatars
  }

  /**
   * ONE other member's picture at full size, for the member who tapped their face and
   * wants to see who that actually is (AS-018).
   *
   * ★ A SEPARATE query rather than a second field on memberAvatars: the batched one
   * decorates a list and is asked for on every visit, this one answers a click. Handing
   * the 512 crop back there would put roughly ten times the weight on the common path for
   * a picture almost nobody opens -- and a list of twenty-five would carry well over a
   * megabyte.
   *
   * ⛔ That separation is a SHAPE, not a cost control, and this docblock claimed otherwise
   * until a review took the sentence at its word. Nothing about being one-member-per-call
   * bounds a REQUEST: aliasing repeats the field freely, so 500 of them travel in one
   * document. The cap is the counter below, and it is the only one there is --
   * graphql-query-complexity is still a TODO in createServer.
   *
   * ⛔ The disclosure rule is not here either. dbFindMemberAvatarFull carries
   * mayBeShownToMembers(), the same guard the small rendition goes through, so the switch,
   * the deletion and the community scope answer identically for both renditions. Until
   * AS-018 this column was own-view only; what changed is the SIZE shown to a circle that
   * already sees the face, not who is in the circle (AS-006: one switch per audience, not
   * per screen). A member of another community is asked of that community, where the same
   * rule decides (AS-020, relayMemberAvatars).
   *
   * Null for no picture, switch off, deleted, a community that does not answer, and no such
   * member alike -- see MemberAvatar for why one answer for all of them is the smaller
   * surface.
   */
  @Authorized([RIGHTS.VERIFY_LOGIN])
  @Query(() => String, { nullable: true })
  async memberAvatarFull(
    @Arg('ref', () => MemberAvatarRefInput) ref: MemberAvatarRefInput,
    @Ctx() context: Context,
  ): Promise<string | null> {
    // ⛔ Counted in the HTTP request's budget, not in this call: one document may carry this
    // field under any number of aliases (RequestBudget in server/context.ts).
    context.requestBudget.memberAvatarsFullServed += 1
    const served = context.requestBudget.memberAvatarsFullServed
    if (served > MEMBER_AVATARS_FULL_MAX_PER_REQUEST) {
      throw new LogError('Too many full-size pictures requested at once', served)
    }

    // Both halves of the pair. `users` is unique on (gradido_id, community_uuid), so the
    // id alone does not identify one person -- see the query for why matching only it
    // would hand back whoever the database reached first. The input still admits a ref
    // without a uuid (see MemberAvatarRefInput); it is read as THIS community.
    const { gradidoID, communityUuid: refCommunityUuid } = memberRefOf(ref)
    const communityUuid = await resolveCommunityUuid(refCommunityUuid)

    // Another community's member: that community holds the picture (AS-020). Counted in the
    // budget above before anything is asked, like a picture of this community.
    if (!communityUuid.equals(await resolveCommunityUuid(null))) {
      return relayMemberAvatars(communityUuid, (community) =>
        xcomMemberAvatarFull(community, gradidoID),
      )
    }

    const avatar = await dbFindMemberAvatarFull(gradidoID, communityUuid)
    return avatar ? avatar.toString('base64') : null
  }

  /**
   * Removes the member's own profile picture. Removing one that is not there is not an
   * error worth raising — the member wanted it gone, and it is gone.
   */
  @Authorized([RIGHTS.MANAGE_OWN_AVATAR])
  @Mutation(() => Boolean)
  async removeUserAvatar(@Ctx() context: Context): Promise<boolean> {
    const user = getUser(context)
    const logger = createLogger('removeUserAvatar')
    logger.addContext('user', user.id)
    logger.info('removeUserAvatar...')

    await dbDeleteUserAvatar(user.id)
    return true
  }

  /**
   * Asked before the member types anything, so the page can name a date on a disabled
   * button instead of letting somebody choose a name and then refusing it - and so the
   * confirmation can say what a change will cost before it happens.
   */
  @Authorized([RIGHTS.UPDATE_USER_INFOS])
  @Query(() => AliasStatus)
  async aliasStatus(@Ctx() context: Context): Promise<AliasStatus> {
    return aliasStatusOf(getUser(context))
  }

  /**
   * "Passt so" at first login: the member keeps the name the system built for them, and
   * Nothing about the name changes - only that the question has been answered, which
   * is what stops the window coming back.
   *
   * It costs none of the four. The member did not pick this name, they only let it
   * stand, and charging a quarter of the yearly quota for that would be a price for
   * something that is barely an act (NU-010/011). That is why the row becomes
   * `adopted` and not `chosen`.
   */
  @Authorized([RIGHTS.UPDATE_USER_INFOS])
  @Mutation(() => Boolean)
  async adoptAlias(@Ctx() context: Context): Promise<boolean> {
    const user = getUser(context)
    const logger = createLogger('adoptAlias')
    logger.addContext('user', user.id)

    const row = await dbFindOwnAlias(user.id, user.alias)
    if (!row) {
      logger.warn('no row for the alias the member holds')
      throw new LogError('ALIAS_NOT_FOUND')
    }
    if (aliasOriginIsSettled(row.origin)) {
      // Already answered - saying so twice is not an error, it just does nothing,
      // which keeps a double click from becoming a failure.
      return true
    }
    await dbMarkAliasAdopted(row.id)
    logger.info('member kept the name they were given')
    return true
  }

  @Authorized([RIGHTS.GMS_USER_PLAYGROUND])
  @Query(() => GmsUserAuthenticationResult)
  async authenticateGmsUserSearch(@Ctx() context: Context): Promise<GmsUserAuthenticationResult> {
    const dbUser = getUserLegacy(context)
    const logger = createLogger('authenticateGmsUserSearch')
    logger.addContext('user', dbUser.id)
    logger.info(`authenticateGmsUserSearch()...`)

    let result = new GmsUserAuthenticationResult()
    if (context.token) {
      const homeCom = await getHomeCommunityDrizzle()
      if (!homeCom.gmsApiKey) {
        throw new LogError('authenticateGmsUserSearch missing HomeCommunity GmsApiKey')
      }
      result = await authenticateGmsUserPlayground(homeCom.gmsApiKey, dbUser)
    } else {
      throw new LogError('authenticateGmsUserSearch missing valid user login-token')
    }
    return result
  }

  /**
   * Where this community's GMS dashboard lives - the operator's GMS_DASHBOARD_URL, and nothing
   * else. The wallet takes the address of the GMS API from its origin, for the place search on
   * the home map.
   *
   * ⛔ Deliberately NOT `authenticateGmsUserSearch`, which hands out the same address next to a
   * member token: minting that token sends the member's gradidoID to the GMS, and the GMS
   * answers 400 for a member it does not hold. So a member who has switched "findable" off -
   * or whom the GMS has never been sent - got no address, and the search that would let them
   * set their home stayed empty (Bernd, 18.09.2026). The address is server configuration, the
   * same for everybody here; reading it contacts nobody and sends nothing about the member.
   *
   * `null` where this server has no GMS.
   */
  @Authorized([RIGHTS.GMS_USER_PLAYGROUND])
  @Query(() => String, { nullable: true })
  gmsDashboardUrl(): string | null {
    if (!CONFIG.GMS_ACTIVE) {
      return null
    }
    return ensureUrlEndsWithSlash(CONFIG.GMS_DASHBOARD_URL)
  }

  /**
   * How many members stand on the map, across every community the GMS holds -- what the
   * invitation on the wallet's overview opens with (Bernd, 11.10.2026).
   *
   * ⛔ Reads what the background refresh last learned (apis/gms/mapMemberCount.ts) and nothing
   * else: no request to the GMS, no query. The wallet waits for this answer before it paints
   * its overview for a member it has never asked for before, so it must come back at once.
   *
   * `null` where this server has no GMS, where the GMS does not answer the question (one
   * released before gms_workspace#43), and until the first answer after a start is in. The
   * invitation then stands without the number.
   */
  @Authorized([RIGHTS.GMS_USER_PLAYGROUND])
  @Query(() => Int, { nullable: true })
  mapMemberCount(): number | null {
    return mapMemberCount.known()
  }

  // Named apart from the query it answers: the guard of the field `User.userLocation` below
  // has to carry that name itself -- see there.
  @Authorized([RIGHTS.GMS_USER_PLAYGROUND])
  @Query(() => UserLocationResult, { name: 'userLocation' })
  async userLocationQuery(@Ctx() context: Context): Promise<UserLocationResult> {
    const dbUser = getUser(context)
    const logger = createLogger('userLocation')
    logger.addContext('user', dbUser.id)
    logger.info(`userLocation()...`)

    const result = new UserLocationResult()
    if (context.token) {
      const homeCom = await getHomeCommunityDrizzle()
      // null where the instance never had coordinates set -- reported, not thrown. A
      // missing admin setting must not take this query down: every member of the
      // instance reads it, including those who have a position of their own, and the
      // wallet cannot even offer the page for setting one while it fails.
      result.communityLocation = Point2Location(homeCom.location as Point)
      if (!result.communityLocation) {
        logger.warn('home community has no usable coordinates, communityLocation is null')
      }
      // null where this account has no position yet. A point without coordinates is not a
      // place, and saying so here is what keeps the map from opening on nothing: every
      // reader of this field asks "is there a position?" and used to be told yes by an
      // empty object.
      result.userLocation = Point2Location(dbUser.location as Point)
      // ⛔ Whether there is one, not where it is. This used to log the whole result, so
      // every member's exact coordinates went into the backend log on every opening of the
      // matching page and the map -- including the members who chose "approximate" or
      // "random" precisely so the exact point would never leave the wallet.
      logger.info(
        `userLocation: member=${result.userLocation ? 'set' : 'none'}, community=${result.communityLocation ? 'set' : 'none'}`,
      )
    } else {
      throw new LogError('userLocation missing valid user login-token')
    }
    return result
  }

  @Authorized([RIGHTS.HUMHUB_AUTO_LOGIN])
  @Mutation(() => String)
  async authenticateHumhubAutoLogin(
    @Ctx() context: Context,
    @Arg('project', () => String, { nullable: true }) project?: string | null,
  ): Promise<string> {
    const dbUser = getUser(context)
    const logger = createLogger('authenticateHumhubAutoLogin')
    logger.addContext('user', dbUser.id)
    logger.info(`authenticateHumhubAutoLogin()...`)

    const humhubClient = HumHubClient.getInstance()
    if (!humhubClient) {
      throw new LogError('cannot create humhub client')
    }
    // should rarely happen, so we don't optimize for parallel processing
    if (!dbUser.humhubAllowed && project) {
      if (!(await dbFindProjectBrandingByAlias(project))) {
        throw new LogError(`project branding with alias: ${project} not found`)
      }
      await dbUserUpdateField(dbUser.id, 'humhubAllowed', true)
      dbUser.humhubAllowed = true
    }
    const humhubUserAccount = new HumhubAccount(dbUser)
    const autoLoginUrlPromise = humhubClient.createAutoLoginUrl(humhubUserAccount.username, project)
    const humhubUser = await syncHumhub(null, dbUser, humhubUserAccount.username)
    if (!humhubUser) {
      throw new LogError("user don't exist (any longer) on humhub and couldn't be created")
    }
    if (humhubUser.account.status !== 1) {
      throw new LogError('user status is not 1', humhubUser.account.status)
    }
    const autoLoginUrl = await autoLoginUrlPromise
    return autoLoginUrl
  }

  @Authorized([RIGHTS.SEARCH_ADMIN_USERS])
  @Query(() => SearchAdminUsersResult)
  async searchAdminUsers(
    @Args()
    { currentPage = 1, pageSize = 25, order = Order.DESC }: Paginated,
  ): Promise<SearchAdminUsersResult> {
    const [users, count] = await dbFindAdminUsersPage(currentPage, pageSize, order)
    return {
      userCount: count,
      userList: users.map((user) => new AdminUser(user)),
    }
  }

  @Authorized([RIGHTS.SEARCH_USERS])
  @Query(() => SearchUsersResult)
  async searchUsers(
    @Arg('query', () => String) query: string,
    @Arg('filters', () => SearchUsersFilters, { nullable: true })
    filters: SearchUsersFilters | null | undefined,
    @Args()
    { currentPage = 1, pageSize = 25, order = Order.ASC }: Paginated,
    @Ctx() context: Context,
  ): Promise<SearchUsersResult> {
    const clientTimezoneOffset = getClientTimezoneOffset(context)
    const userFields = [
      'id',
      'firstName',
      'lastName',
      'alias',
      'emailId',
      'emailContact',
      'deletedAt',
      'createdAt',
      // ES-021: the admin's "may create" switch. Listed here or the row comes back without
      // it and every switch would show "off".
      'creationAllowed',
      // The pin behind the username: the pair it addresses the wallet's map by, and the two
      // columns the answer "stands on the map" is read from (isFindableOnMap). Listed here
      // or the row comes back without them and no member would carry a pin.
      'gradidoID',
      'communityUuid',
      'gmsAllowed',
      'location',
    ]
    const [users, count] = await dbFindUsers(
      userFields,
      query,
      filters ?? null,
      currentPage,
      pageSize,
      order,
    )

    if (users.length === 0) {
      return {
        userCount: count,
        userList: [],
      }
    }

    const creations = await contributionsRepro().openCreationSumPerUser(
      users.map((u) => u.id),
      clientTimezoneOffset,
    )

    // the tick "may handle support requests" (K6) goes to who may set it, and to nobody else
    const readsSupportDuty = context.role?.hasRight(RIGHTS.SET_SUPPORT_DUTY) ?? false
    const adminUsers = users.map((user) => {
      let emailConfirmationSend = ''
      if (!user.emailContact?.emailChecked) {
        if (user.emailContact?.updatedAt) {
          emailConfirmationSend = user.emailContact?.updatedAt.toISOString()
        } else {
          emailConfirmationSend = user.emailContact?.createdAt.toISOString()
        }
      }
      return new UserAdmin(
        user,
        // every id asked for is in the answer
        creations.get(user.id)!,
        emailConfirmationSend,
        readsSupportDuty,
      )
    })
    return {
      userCount: count,
      userList: adminUsers,
    }
  }

  @Authorized([RIGHTS.SEARCH_USERS])
  @Query(() => SearchForeignUsersResult)
  async searchForeignUsers(
    @Arg('query', () => String) query: string,
    @Args() { currentPage, pageSize, order }: Paginated,
  ): Promise<SearchForeignUsersResult> {
    const { count, users } = await dbSelectForeignUsersPage(query, currentPage, pageSize, order)
    return { userCount: count, userList: users }
  }

  @Authorized([RIGHTS.SEARCH_USERS])
  @Query(() => SearchUsersCounts)
  async searchUsersCounts(@Arg('query', () => String) query: string): Promise<SearchUsersCounts> {
    return dbCountSearchedUsers(query)
  }

  @Authorized([RIGHTS.SET_USER_ROLE])
  @Mutation(() => String, { nullable: true })
  async setUserRole(
    @Args() { userId, role }: SetUserRoleArgs,
    @Ctx()
    context: Context,
  ): Promise<string | null> {
    const user = await dbFindUserByIdLegacy(userId, { withUserRole: true })
    // user exists ?
    if (!user) {
      throw new LogError('Could not find user with given ID', userId)
    }
    // administrator user changes own role?
    const moderator = getUser(context)
    if (moderator.id === userId) {
      throw new LogError('Administrator can not change his own role')
    }
    // role=null as parameter removes the user's role
    let newRole: string | null = null
    if (role === null) {
      await deleteUserRole(user)
    } else if (role && !ASSIGNABLE_ROLE_NAMES.includes(role)) {
      // USER in particular: a usual member has no row, and removing a role is role=null.
      throw new LogError('Role can not be assigned=', role)
    } else if (role && user.userRole?.role === role) {
      throw new LogError('User already has role=', role)
    } else {
      newRole = await setUserRole(user, role)
    }
    await dbInsertEvent({
      type: EventType.ADMIN_USER_ROLE_SET,
      affectedUserId: user.id,
      actingUserId: moderator.id,
    })
    return newRole
  }

  @Authorized([RIGHTS.DELETE_USER])
  @Mutation(() => Date, { nullable: true })
  async deleteUser(
    @Arg('userId', () => Int) userId: number,
    @Ctx() context: Context,
  ): Promise<Date | null> {
    const user = await dbFindUserByIdLegacy(userId)
    // user exists ?
    if (!user) {
      throw new LogError('Could not find user with given ID', userId)
    }
    // moderator user disabled own account?
    const moderator = getUser(context)
    if (moderator.id === userId) {
      throw new LogError('Moderator can not delete his own account')
    }
    // soft-delete user
    await dbSoftRemoveUser(user)
    // The member leaves the GMS with their account: right after the deletion, ahead of
    // everything else that could still go wrong here, and without an error of its own
    // (removeDeletedUserFromGms).
    await removeDeletedUserFromGms(user)
    await dbInsertEvent({
      type: EventType.ADMIN_USER_DELETE,
      affectedUserId: user.id,
      actingUserId: moderator.id,
    })
    const newUser = await dbFindUserByIdLegacy(userId, { withDeleted: true })
    return newUser ? newUser.deletedAt : null
  }

  @Authorized([RIGHTS.UNDELETE_USER])
  @Mutation(() => Date, { nullable: true })
  async unDeleteUser(
    @Arg('userId', () => Int) userId: number,
    @Ctx() context: Context,
  ): Promise<Date | null> {
    const user = await dbFindUserByIdLegacy(userId, { withDeleted: true, withEmailContact: true })
    if (!user) {
      throw new LogError('Could not find user with given ID', userId)
    }
    if (!user.deletedAt) {
      throw new LogError('User is not deleted')
    }
    await dbRecoverUser(
      user,
      accountStateFromFields(user, user.emailContact?.emailChecked ?? false),
    )
    await dbInsertEvent({
      type: EventType.ADMIN_USER_UNDELETE,
      affectedUserId: user.id,
      actingUserId: getUser(context).id,
    })
    // And back to the GMS, which the deletion asked to take them off. Without an error of its
    // own, like its counterpart above (returnRestoredAccountToGms).
    await returnRestoredAccountToGms(userId)
    return null
  }

  // TODO this is an admin function - needs refactor
  @Authorized([RIGHTS.SEND_ACTIVATION_EMAIL])
  @Mutation(() => Boolean)
  async sendActivationEmail(
    @Arg('email') email: string,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const logger = createLogger('sendActivationEmail')
    email = email.trim().toLowerCase()
    const user = await dbFindUserWithContactByEmail(email, true)
    if (!user || user.deletedAt || user.emailContact.deletedAt) {
      if (!user) {
        logger.warn(`user not found`)
      } else {
        logger.warn(`call for activation of deleted user with id: ${user.id}`)
      }
      throw new Error('No user with this credentials')
    }
    logger.addContext('user', user.id)
    // Before, a missing code went out as the link ".../null"; that mail could not activate anything.
    if (!user.emailContact.emailVerificationCode) {
      throw new LogError('Missing email verification code', user.emailContact.id)
    }
    await dbUserContactUpdateField(
      user.emailContact.id,
      'emailResendCount',
      user.emailContact.emailResendCount + 1,
    )

    // ⛔ To the stored address, for the reason given in forgotPassword: the lookup ignores
    // accents, and the link in this mail sets the account's password.
    await sendAccountActivationEmail({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.emailContact.email,
      language: user.language,
      activationLink: activationLink(user.emailContact.emailVerificationCode.toString(), logger),
      timeDurationObject: getTimeDurationObject(CONFIG.EMAIL_CODE_VALID_TIME),
    })

    await dbInsertEvent({
      type: EventType.EMAIL_ADMIN_CONFIRMATION,
      affectedUserId: user.id,
      actingUserId: getUser(context).id,
    })

    return true
  }

  @Authorized([RIGHTS.USER])
  @Query(() => User)
  async user(
    @Args()
    { identifier, communityIdentifier }: UserArgs,
  ): Promise<User> {
    // check if identifier contain community and user identifier
    if (identifier.includes('/')) {
      const parts = identifier.split('/')
      communityIdentifier = parts[0]
      identifier = parts[1]
    }
    const foundDbUser = await findUserByIdentifier(
      identifier,
      communityIdentifier && parseOrThrowFirstIssue(communityIdentifierSchema, communityIdentifier),
    )
    if (!foundDbUser) {
      createLogger('user').debug('User not found', identifier, communityIdentifier)
      throw new Error(USER_NOT_FOUND)
    }
    return new User(foundDbUser)
  }

  // FIELD RESOLVERS
  @FieldResolver(() => UserContact)
  async emailContact(@Root() user: DbUserLegacy, @Ctx() context: Context): Promise<UserContact> {
    // Check if user has the necessary permissions to view user contact
    // Either they need VIEW_USER_CONTACT right, or they need VIEW_OWN_USER_CONTACT and must be viewing their own contact
    if (!context.role?.hasRight(RIGHTS.VIEW_USER_CONTACT)) {
      if (!context.role?.hasRight(RIGHTS.VIEW_OWN_USER_CONTACT) || context.user?.id !== user.id) {
        throw new LogError('User does not have permission to view this user contact', user.id)
      }
    }
    const userContact = user.emailContact ?? (await dbFindEmailContactByUserId(user.id))
    if (!userContact) {
      throw new LogError('User has no email contact', user.id)
    }
    return new UserContact(userContact)
  }

  /**
   * The salutation is what the moderation noted about a person (E-013), not the person's
   * own data - and this ObjectType is shared with the wallet, which reaches it through
   * `user()`, through `transactionList { linkedUser }` and, with no token at all, through
   * `queryTransactionLink { senderUser }`. So it is guarded here, like emailContact.
   *
   * Returns null instead of throwing: the field is nullable by nature ("none set"), a
   * caller without the right should simply see nothing, and an error here would null the
   * whole enclosing user for a query that merely asked for too much.
   */
  @FieldResolver(() => String, { nullable: true })
  salutation(@Root() user: User, @Ctx() context: Context): string | null {
    if (!context.role?.hasRight(RIGHTS.VIEW_USER_SALUTATION)) {
      return null
    }
    return user.salutation ?? null
  }

  /**
   * The member's real first name -- moderation and the member themselves, everyone else
   * reads null and speaks of the member by alias (NU-019). Guarded here for the same
   * reason as salutation: this ObjectType leaves through `user()` (any signed-in member,
   * any identifier), `transactionList { linkedUser }`, and `queryTransactionLink
   * { senderUser }` with no token at all. Without this resolver every display fix is one
   * query away from being undone.
   *
   * Who counts as those two is `maySeeRealName`, shared with lastName below -- a guard
   * that has to be edited twice is a guard that will one day be edited once.
   *
   * Null instead of throwing, like salutation: an error here would null the whole
   * enclosing user for a query that merely asked for too much.
   */
  @FieldResolver(() => String, { nullable: true })
  firstName(@Root() user: User, @Ctx() context: Context): string | null {
    return maySeeRealName(context, user) ? (user.firstName ?? null) : null
  }

  /** The other half of the name; same guard as firstName above. */
  @FieldResolver(() => String, { nullable: true })
  lastName(@Root() user: User, @Ctx() context: Context): string | null {
    return maySeeRealName(context, user) ? (user.lastName ?? null) : null
  }

  /**
   * A member's own words about themselves. Guarded for the same reason as salutation:
   * this ObjectType is shared, and `user()` hands out any member by alias to anyone
   * logged in, while `queryTransactionLink { senderUser }` needs no token at all.
   *
   * Own text only. Nobody else needs it from here — the wallet reads it through
   * `verifyLogin` to fill the member's own form, and the text of OTHER people arrives
   * with a match, from the GMS, which only holds it for members who allowed it
   * (`gmsAllowed`). Handing it out here would publish the text of members who
   * deliberately did not.
   *
   * Somebody has to be asking, as for the position below (userLocation): compared alone,
   * the two ids read a User without an id as the own view of a caller without a login.
   *
   * Returns null rather than throwing, like salutation: a caller without the right
   * should see nothing, not lose the whole enclosing user.
   */
  @FieldResolver(() => String, { nullable: true })
  aboutMe(@Root() user: User, @Ctx() context: Context): string | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.aboutMe ?? null
  }

  /**
   * The avatar THROUGH THIS FIELD is own-view only, like aboutMe above, and for a stronger
   * reason: showing a face to other members is a disclosure to third parties, and this
   * house gives every such disclosure its own switch. That switch is avatarVisibleToMembers
   * below.
   *
   * ⚠️ The switch IS read now, and the small rendition does reach other members -- through
   * the memberAvatars query, over dbFindMemberAvatarsSmall, which applies
   * mayBeShownToMembers() in the query itself. That path was ADDED beside this guard, and
   * this guard stayed exactly as it was, which is the whole point: it is what keeps rows
   * whose owner could not possibly have set the switch from reading as consent HERE, on a
   * User handed out by name lookups and by link queries that need no token at all.
   *
   * Whoever changes that must ADD the setting to the test below, never replace it. Rows
   * whose owner could not possibly have set it carry the column default, which is
   * "visible": members of a foreign community stored by the federation, the synthetic
   * community user, and anyone deleted before the column existed. The owner test is what
   * keeps those from reading as consent.
   *
   * ⚠️ "Nothing would leak without this guard either" was true while verifyLogin was the
   * only place that filled the field. It is not true any more: the login joins the
   * picture onto the user row it reads (dbFindUserLoginByEmail), so a User with a real
   * avatar on it now exists on a second path -- and that is precisely the case this
   * comment used to predict. The guard is what makes the difference between the two paths
   * a rule rather than an accident of which query happens to load what.
   *
   * Somebody has to be asking, as for aboutMe above: a User without an id is nobody's own view.
   */
  @FieldResolver(() => String, { nullable: true })
  avatar(@Root() user: User, @Ctx() context: Context): string | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    const avatar = user.avatar ?? null
    // An answer that carries it stays out of the request log (plugins.ts).
    if (avatar) {
      context.requestBudget.profilePicturesServed += 1
    }
    return avatar
  }

  /**
   * The switch that belongs to the avatar above, and guarded like it. Whether a member
   * shows their face is a decision about themselves, and what they decided is no more
   * anybody else's business than the face: `user` hands out any member by alias to
   * everyone logged in, and `queryTransactionLink { senderUser }` needs no token at all.
   *
   * Nothing is given up by this. The deliveries that put a face next to a booking read
   * the setting HERE, in the backend, where they decide whether to send the picture at
   * all - no client ever has to be told about somebody else's switch.
   *
   * Somebody has to be asking, as for aboutMe above: a User without an id is nobody's own view.
   */
  @FieldResolver(() => Boolean, { nullable: true })
  avatarVisibleToMembers(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.avatarVisibleToMembers ?? null
  }

  /**
   * Whether the transfers with somebody stand in the conversation, and whether a mail goes out
   * about a transfer received -- the member's own switch, and guarded like the one above: what a
   * member decided about their own messages is nobody else's to read. The deliveries read it in
   * the backend, where they decide whether to mail; no client is told about somebody else's.
   * Somebody has to be asking, as for aboutMe above: a User without an id is nobody's own view.
   */
  @FieldResolver(() => Boolean, { nullable: true })
  transfersInChat(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.transfersInChat ?? null
  }

  /**
   * Where the member's own first creation stands (ES-002), for the window to know whether it
   * has to ask at all. Guarded like the two above: null for everybody but the member, and
   * somebody has to be asking.
   */
  @FieldResolver(() => String, { nullable: true })
  firstCreationStatus(@Root() user: User, @Ctx() context: Context): FirstCreationStatus | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.firstCreationStatus ?? null
  }

  /**
   * Whether the member holds a name of their own, not one the system built: the first-login
   * window that offers it is due where not (`aliasStatus` for the whole). Guarded like the ones
   * above: null for everybody but the member, and somebody has to be asking.
   */
  @FieldResolver(() => Boolean, { nullable: true })
  async aliasSettled(@Root() user: User, @Ctx() context: Context): Promise<boolean | null> {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return holdsSettledAlias(await dbFindAliasesByUser(user.id), user.alias)
  }

  /**
   * The words of the event link the member came by, while the invitation onto the map is due
   * (`readEventMatchingArrival`). Guarded like the ones above.
   */
  @FieldResolver(() => String, { nullable: true })
  async eventMatchingArrival(@Root() user: User, @Ctx() context: Context): Promise<string | null> {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return readEventMatchingArrival(user.id)
  }

  /**
   * Whether the window of the first creation opens (`firstCreationStatus { eligible }` for the
   * whole). Guarded like the ones above; read off the asking member's own row, which the guard
   * makes the same.
   */
  @FieldResolver(() => Boolean, { nullable: true })
  async firstCreationEligible(
    @Root() user: User,
    @Ctx() context: Context,
  ): Promise<boolean | null> {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return isEligible(getUserLegacy(context))
  }

  /**
   * The place a member has pinned for the member search. Theirs alone: no other member, not
   * the moderation, nobody without a login. Guarded for the same reason as aboutMe above --
   * this ObjectType is shared, `user()` finds any member by alias, gradido ID or confirmed
   * address for anyone logged in, and `queryTransactionLink` names the member who made a
   * link (`senderUser`) and the one who took it (`redeemedBy`) to whoever holds its code,
   * with no token at all. Wherever else the type travels -- booking lists, contacts, the
   * members of a chat -- the same holds: the guard decides, not what the query behind it
   * happened to load.
   *
   * ⛔ Somebody has to be asking. Comparing the two ids alone reads a User without an id as
   * the own view of a caller without a login -- undefined on both sides -- and such objects
   * exist: a link from another community names its sender that way. None of them carries a
   * position today; the guard does not rest on that.
   *
   * Neither wallet nor admin asks for it about anybody else. The wallet reads the member's
   * own position off `login` and `verifyLogin`, the map and the settings ask the
   * `userLocation` query above, which takes no argument and answers the caller; the admin
   * interface asks nowhere. The member search does not come through here either: the server
   * sends the position to the GMS itself, for members who take part.
   *
   * ⛔ Named after its field, like the guards around it, and that is what puts it on the
   * field: type-graphql 2 finds the resolver of a field by the name of the METHOD, and takes
   * a `name` option on @FieldResolver without binding anything by it. Under another method
   * name this guard is silently not installed, and the position of every member is handed to
   * whoever asks. The query of the same name is the one that carries a `name` option
   * instead (userLocationQuery).
   *
   * Returns null rather than throwing, like aboutMe: a caller without the right should see
   * nothing, not lose the whole enclosing user.
   */
  @FieldResolver(() => Location, { nullable: true })
  userLocation(@Root() user: User, @Ctx() context: Context): Location | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.userLocation ?? null
  }

  /**
   * Seven settings a member decides about their own account: whether the two balances are
   * hidden, whether they take part in the member search and in HumHub, and how they appear
   * there. Guarded like the two switches above and for the reason given there -- what a
   * member decided about their own account is nobody else's to read, and this type leaves
   * through `user()` to anyone logged in and through `queryTransactionLink` with no token.
   * As for the position: somebody has to be asking, and it has to be the member.
   *
   * Nobody asks for them about anybody else. The wallet reads five of them off `login` and
   * `verifyLogin`, the end-to-end login the two about the balances; `gmsPublishName` and
   * `humhubPublishName` no client asks for at all, and the admin interface asks for none.
   * What the server itself decides by them -- whom to send to the GMS, whom to sync with
   * HumHub -- it reads off the user row, which a field resolver does not touch.
   *
   * Null rather than throwing, like the guards above; the four booleans are nullable in the
   * schema for that alone (see the model).
   */
  @FieldResolver(() => Boolean, { nullable: true })
  hideAmountGDD(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.hideAmountGDD ?? null
  }

  /** Same guard as hideAmountGDD above. */
  @FieldResolver(() => Boolean, { nullable: true })
  hideAmountGDT(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.hideAmountGDT ?? null
  }

  /** Same guard as hideAmountGDD above. */
  @FieldResolver(() => Boolean, { nullable: true })
  gmsAllowed(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.gmsAllowed ?? null
  }

  /**
   * Whether the member stands on the map of the member search -- a yes or no worked out from
   * the row when the object was built (isFindableOnMap), not the place: that is
   * `userLocation` above, and its guard is not touched by this one.
   *
   * The moderation and the member themselves, everybody else reads null (mayKnowFindable).
   * Unlike the settings around it this one IS asked about somebody else: the admin interface
   * shows a pin behind the name of a member who stands on the map, in the member search
   * (`searchUsers` answers there with a type of its own) and under a contribution, where the
   * member travels as this type. The pin opens the wallet's map on that member, with the
   * point the GMS holds -- what the map shows every member who stands on it themselves.
   *
   * ⛔ Named after its field, for the reason given at userLocation: under another method name
   * this guard is silently not installed.
   *
   * Null rather than throwing, like the guards above.
   */
  @FieldResolver(() => Boolean, { nullable: true })
  findableOnMap(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!mayKnowFindable(context, user)) {
      return null
    }
    return user.findableOnMap ?? null
  }

  /** Same guard as hideAmountGDD above. */
  @FieldResolver(() => Boolean, { nullable: true })
  humhubAllowed(@Root() user: User, @Ctx() context: Context): boolean | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.humhubAllowed ?? null
  }

  /** Same guard as hideAmountGDD above. */
  @FieldResolver(() => GmsPublishLocationType, { nullable: true })
  gmsPublishLocation(@Root() user: User, @Ctx() context: Context): GmsPublishLocationType | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.gmsPublishLocation ?? null
  }

  /** Same guard as hideAmountGDD above. */
  @FieldResolver(() => PublishNameType, { nullable: true })
  gmsPublishName(@Root() user: User, @Ctx() context: Context): PublishNameType | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.gmsPublishName ?? null
  }

  /** Same guard as hideAmountGDD above. */
  @FieldResolver(() => PublishNameType, { nullable: true })
  humhubPublishName(@Root() user: User, @Ctx() context: Context): PublishNameType | null {
    if (!context.user || context.user.id !== user.id) {
      return null
    }
    return user.humhubPublishName ?? null
  }

  /**
   * The name of the community this member belongs to.
   *
   * A field resolver rather than something the constructor fills, because the name is not
   * on the user row: it used to come from the `community` RELATION, so it was there only
   * when whoever loaded the user happened to ask for it -- the login did not, and the
   * same member therefore had a community name on one query and null on another. Asked
   * for here instead, on the one query that wants it.
   *
   * A local member is asked about by far the most often, and for them the answer is one
   * community, so it comes from the cached home community rather than from a lookup by
   * their uuid. Only a member cached by the federation is looked up by uuid.
   */
  @FieldResolver(() => String, { nullable: true })
  communityName(@Root() user: User): Promise<string | null> {
    return communityNameOf(user)
  }
}

/**
 * Is this address already somebody's? ⚠️ A question that CHANGES something: it gives up any
 * never-confirmed change holding the address before it answers. The name says only half of
 * that, and it did so before this line was written - the three callers are the doors through
 * which an address becomes an account, and each of them is entitled to clear an unproven
 * claim out of the way. Do not call it to merely look.
 */
export async function checkEmailExists(email: string): Promise<boolean> {
  // A change that only ever TYPED this address in does not keep it from somebody who is
  // registering with it now - not once it has run out of time, and not while it is still
  // running either. Whoever registers will have to answer mail at the address; whoever typed
  // it in has answered nothing, and could hold it for as long as they kept asking again.
  //
  // The two callers are the registration and the Elopage webhook - every door through which
  // an address becomes somebody's account. A confirmed row is untouched, so this never takes
  // an address away from the member it belongs to.
  await dbReleaseUnconfirmedEmailChangeFor(email)
  return dbEmailTaken(email)
}
