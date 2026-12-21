import { PasswordEncryptionType } from '@enum/PasswordEncryptionType'
import { AdminEmailStatus } from '@model/AdminEmailStatus'
import { PendingEmailChange } from '@model/PendingEmailChange'
import {
  sendAccountActivationEmail,
  sendEmailChangeConfirmEmail,
  sendEmailChangeDoneEmail,
  sendEmailChangeNoticeEmail,
  sendEmailChangeSupportEmail,
} from 'core'
import {
  AccountState,
  DBDuplicateEntryError,
  DrizzleTransaction,
  dbEmailTaken,
  dbFindEmailChangeState,
  dbFindOldestUserContact,
  dbFindPendingEmailChangeByCode,
  dbFindPendingEmailChangeByVetoCode,
  dbFindUserContactByUserAndOptInType,
  dbFindUserWithContactById,
  dbInsertEvent,
  dbInsertUserContact,
  dbLockUserRowDrizzle,
  dbPurgeExpiredEmailChanges,
  dbRemoveUserContact,
  dbUserContactUpdate,
  dbUserUpdateFields,
  dbUserUpdatePassword,
  drizzleDb,
  EventType,
  issuedAt,
  UserContactSelect,
  UserSelect,
} from 'database'
import { getLogger } from 'log4js'
import random from 'random-bigint'
import { emailSchema, OptInType, UserContactType, uint64StringSchema } from 'shared'
import { Arg, Authorized, Ctx, Int, Mutation, Query, Resolver } from 'type-graphql'
import * as v from 'valibot'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import {
  canEmailResend,
  emailChangeExpiryCutoff,
  emailVerificationCodeValidUntil,
  isEmailVerificationCodeValid,
} from '@/data/EmailVerificationCode.logic'
import { encryptPassword, verifyPassword } from '@/password/PasswordEncryptor'
import { Context, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'
import { getTimeDurationObject, printDateTime, printTimeDuration } from '@/util/time'
import { makeEventMatchingEntry } from './util/makeEventMatchingEntry'

/**
 * Changing the e-mail address of one's own account.
 *
 * The old address stays in force until the new one is confirmed. The new address gets a
 * second contact row and a confirmation mail; the old address gets a notice with a veto
 * link. Nothing about the old row changes - it stays for good, because the oldest row is
 * what the GDT server knows the member by, and because the Elopage webhook would open a
 * second account for an address it cannot find.
 *
 * Two things that look like details are the security model:
 *  - The current password is asked for. A session on an unlocked phone is not enough.
 *  - The veto is a notice, not a precondition. Whoever still reads the old mailbox can
 *    stop the change; whoever lost it is not locked out of changing - that is the most
 *    common reason to change an address in the first place.
 *
 * A pending change is the member's one contact row of type EMAIL_OPT_IN_CHANGE: either a
 * fresh row (`emailChecked = false`) or a take-back, one of their own confirmed earlier
 * addresses borrowed for the change.
 */

const createLogger = (method: string) =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.EmailChangeResolver.${method}`)

const CODE_INVALID = 'Invalid or expired code'

type PendingRow = Pick<
  UserContactSelect,
  'id' | 'email' | 'emailVerificationCode' | 'changeVetoCode' | 'createdAt' | 'updatedAt'
>

const freshCodes = () => ({
  emailVerificationCode: random(64),
  changeVetoCode: random(64),
})

/** A code we never issued reads like an unknown one. */
const parseCode = (code: string): bigint => {
  const parsed = v.safeParse(uint64StringSchema, code)
  if (!parsed.success) {
    throw new LogError(CODE_INVALID)
  }
  return BigInt(parsed.output)
}

/**
 * Everything that moves a pending change runs under the member's row lock, and re-reads the
 * row inside it: two paths that read before they write would otherwise undo each other.
 */
const underMemberLock = <T>(userId: number, work: (tx: DrizzleTransaction) => Promise<T>) =>
  drizzleDb().transaction(
    async (tx) => {
      await dbLockUserRowDrizzle(userId, tx)
      return work(tx)
    },
    { isolationLevel: 'repeatable read' },
  )

/**
 * Ends a change without carrying it out. A fresh row goes; a take-back is restored, with a
 * fresh code, because as a REGISTER row the mailed one would set a password.
 */
async function releasePending(contact: UserContactSelect, tx: DrizzleTransaction) {
  if (!contact.emailChecked) {
    await dbRemoveUserContact(contact.id, tx)
  } else {
    await dbUserContactUpdate(
      contact.id,
      {
        emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
        emailVerificationCode: random(64),
        changeVetoCode: null,
        updatedAt: new Date(),
      },
      tx,
    )
  }
}

// TODO: Maybe move into e-mails or email change domain
/**
 * The confirmation mail to the new address and the notice with the veto link to the one in
 * force - only if that one is confirmed: an address that never proved possession may belong
 * to a stranger, who must not be able to stop a typo correction.
 */
async function sendEmailChangeMails(
  user: UserSelect,
  pending: PendingRow,
  currentContact: UserContactSelect,
) {
  if (!pending.emailVerificationCode || !pending.changeVetoCode) {
    throw new LogError(`Pending user contact ${pending.id} is missing a code`)
  }
  // The deadline the change already has, not a fresh duration: a resend does not extend it.
  const validUntil = printDateTime(
    emailVerificationCodeValidUntil(issuedAt(pending)),
    user.language,
  )
  await sendEmailChangeConfirmEmail({
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    email: pending.email,
    language: user.language,
    confirmLink: `${CONFIG.EMAIL_LINK_EMAIL_CHANGE}${pending.emailVerificationCode}`,
    validUntil,
  })
  if (currentContact.emailChecked) {
    await sendEmailChangeNoticeEmail({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: currentContact.email,
      language: user.language,
      newEmail: pending.email,
      revokeLink: `${CONFIG.EMAIL_LINK_EMAIL_CHANGE}revoke/${pending.changeVetoCode}`,
      validUntil,
    })
  }
}

const emailAlreadySentError = () =>
  new Error(`Email already sent less than ${printTimeDuration(CONFIG.EMAIL_CODE_REQUEST_TIME)} ago`)

/** The change under way, as `pendingEmailChange` and GET /api/account-settings answer it. */
export function pendingEmailChangeOf(userId: number): Promise<PendingEmailChange | null> {
  return underMemberLock(userId, async (tx) => {
    const emailChangeState = await dbFindEmailChangeState(userId, null, tx)
    const pendingEmailChange = emailChangeState?.pending
    if (!pendingEmailChange) {
      return null
    }
    if (!isEmailVerificationCodeValid(issuedAt(pendingEmailChange))) {
      await releasePending(pendingEmailChange, tx)
      return null
    }
    return new PendingEmailChange(pendingEmailChange, emailChangeState.lastRequestAt)
  })
}

@Resolver()
export class EmailChangeResolver {
  @Authorized([RIGHTS.MANAGE_OWN_EMAIL])
  @Query(() => PendingEmailChange, { nullable: true })
  async pendingEmailChange(@Ctx() context: Context): Promise<PendingEmailChange | null> {
    return pendingEmailChangeOf(getUser(context).id)
  }

  // TODO: Move all password changes into one function/interaction
  @Authorized([RIGHTS.MANAGE_OWN_EMAIL])
  @Mutation(() => PendingEmailChange)
  async requestEmailChange(
    @Arg('email') rawEmail: string,
    @Arg('password') password: string,
    @Ctx() context: Context,
  ): Promise<PendingEmailChange> {
    const logger = createLogger('requestEmailChange')
    const user = getUser(context)
    logger.addContext('user', user.id)
    logger.info('requestEmailChange...')

    if (!(await verifyPassword(user, password))) {
      logger.warn(`already logged in user typed in wrong password`)
      throw new Error('Password is invalid')
    }

    // Under the legacy encryption type the address salts the password: moving the marker to
    // a new address would lock the member out. This is the one place that holds the plain
    // password AND is about to change the address.
    if (user.passwordEncryptionType !== PasswordEncryptionType.GRADIDO_ID) {
      const passwordEncryptionType = PasswordEncryptionType.GRADIDO_ID
      const passwordHash = await encryptPassword(
        { passwordEncryptionType, gradidoId: user.gradidoId },
        password,
      )
      await dbUserUpdatePassword(user.id, passwordEncryptionType, passwordHash)
      logger.info('re-keyed the password from the address to the gradido id')
    }

    const email = rawEmail.trim().toLowerCase()
    if (!v.safeParse(emailSchema, email).success) {
      throw new Error('Invalid email address')
    }

    // Under the lock from the rate-limit read to the event insert: two racing requests can
    // neither both insert nor both slip through the window. The rate limit lives on the
    // event, because the pending row can be cancelled and recreated at will.
    const { pending, currentContact } = await underMemberLock(user.id, async (tx) => {
      // A change somebody else started for this address and never finished must not block it.
      await dbPurgeExpiredEmailChanges(emailChangeExpiryCutoff(), email, tx)
      // Read under the lock, not taken from the request's user: a confirm in another tab may
      // have moved the address in force since.
      const state = await dbFindEmailChangeState(user.id, email, tx)
      if (!state) {
        logger.error(`dbFindEmailChangeState failed for logged in user`)
        throw new Error('Error requesting the email change')
      }
      const { currentContact, pending: previous, byEmail: existing, lastRequestAt } = state
      if (email === currentContact.email.toLowerCase()) {
        throw new Error('This is already the email address of this account')
      }
      if (lastRequestAt && !canEmailResend(lastRequestAt)) {
        logger.warn('email change requested again inside the resend window')
        throw emailAlreadySentError()
      }
      // Going back to an address of one's own is allowed; a deleted row of one's own is
      // still refused, as it always was.
      if (existing && (existing.userId !== user.id || existing.deletedAt !== null)) {
        logger.warn(`user tried to change their email to one already existing`)
        throw new Error('Email address already in use')
      }
      const own = existing

      // One change at a time: a new request replaces the previous one - unless that IS the
      // row about to be borrowed.
      if (previous && previous.id !== own?.id) {
        await releasePending(previous, tx)
      }
      // A repeat inside the window leaves the row as it is: rewriting it would move
      // `updatedAt` and buy another full window, and new codes would kill the links already
      // mailed.
      let pending: PendingRow
      if (own?.emailChecked) {
        // Take-back: the member's own proven address, borrowed for the change.
        if (previous?.id === own.id && isEmailVerificationCodeValid(issuedAt(own))) {
          pending = own
        } else {
          const changes = {
            emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE,
            ...freshCodes(),
            updatedAt: new Date(),
          }
          await dbUserContactUpdate(own.id, changes, tx)
          pending = { ...own, ...changes }
        }
      } else if (own) {
        // The member's own fresh change on this address, still running: a repeat.
        pending = own
      } else {
        const values = { userId: user.id, email, ...freshCodes(), createdAt: new Date() }
        const inserted = await dbInsertUserContact(
          {
            ...values,
            type: UserContactType.USER_CONTACT_EMAIL,
            emailChecked: false,
            emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE,
          },
          tx,
        )
        if (!inserted.success) {
          if (inserted.error instanceof DBDuplicateEntryError) {
            // Lost a race for the same address.
            logger.warn(
              `insert new user contact failed, even with duplication check before, someone tried it at the same time?`,
            )
            throw new Error('Email address already in use')
          }
          logger.error(`error on insert user contact: ${inserted.error.message}`)
          throw new Error(`Unexpected Server Error, please try again`)
        }
        pending = { ...values, id: inserted.value, updatedAt: null }
      }

      await dbInsertEvent(
        {
          type: EventType.EMAIL_CHANGE_REQUEST,
          affectedUserId: user.id,
          actingUserId: user.id,
        },
        tx,
      )
      return { pending, currentContact }
    })

    await sendEmailChangeMails(user, pending, currentContact)
    logger.info('requestEmailChange... mails sent')
    return new PendingEmailChange(pending, new Date())
  }

  /**
   * Sends the two mails of a pending change once more - the same codes, so the link from
   * the first mail keeps working. No password here: nothing about the change is altered at
   * all, and the rate limit on the request event applies just as to a new request.
   */
  @Authorized([RIGHTS.MANAGE_OWN_EMAIL])
  @Mutation(() => PendingEmailChange)
  async resendEmailChange(@Ctx() context: Context): Promise<PendingEmailChange> {
    const logger = createLogger('resendEmailChange')
    const user = getUser(context)
    logger.addContext('user', user.id)
    // "Nothing pending" is returned, not thrown: the release of a run-out row has to be
    // committed, a throw would roll it back.
    const resent = await underMemberLock(user.id, async (tx) => {
      const state = await dbFindEmailChangeState(user.id, null, tx)
      if (!state) {
        logger.error(`dbFindEmailChangeState failed for logged in user`)
        throw new Error('Error resending the email change')
      }
      const { pending, currentContact, lastRequestAt } = state
      if (!pending) {
        return null
      }
      if (!isEmailVerificationCodeValid(issuedAt(pending))) {
        await releasePending(pending, tx)
        return null
      }
      if (lastRequestAt && !canEmailResend(lastRequestAt)) {
        throw emailAlreadySentError()
      }
      // The Event marks the timepoint where the last email was sent
      await dbInsertEvent(
        {
          type: EventType.EMAIL_CHANGE_REQUEST,
          affectedUserId: user.id,
          actingUserId: user.id,
        },
        tx,
      )
      return { pending, currentContact }
    })
    if (!resent) {
      throw new Error('No email change is pending')
    }
    await sendEmailChangeMails(user, resent.pending, resent.currentContact)
    logger.info('resendEmailChange... mails sent again')
    return new PendingEmailChange(resent.pending, new Date())
  }

  /** Returns the address that is now in force, so a wallet that is open can show it at once. */
  @Authorized([RIGHTS.CONFIRM_EMAIL_CHANGE])
  @Mutation(() => String)
  async confirmEmailChange(@Arg('code') code: string): Promise<string> {
    const logger = createLogger('confirmEmailChange')
    logger.info('confirmEmailChange...')
    const emailVerificationCode = parseCode(code)
    const found = await dbFindPendingEmailChangeByCode(emailVerificationCode)
    if (!found) {
      throw new Error(CODE_INVALID)
    }
    logger.addContext('user', found.userId)

    // Decided again under the lock: a veto or cancel may have released the row since.
    // Refusals are returned, so the release of a run-out row is committed. The `.catch` keeps
    // internal errors off the public confirmation page: the caller is anonymous.
    const settled = await underMemberLock(found.userId, async (tx) => {
      const state = await dbFindEmailChangeState(found.userId, null, tx)
      if (!state || !state.pending) {
        logger.warn('the change this code belonged to was already gone')
        return null
      }
      const pending = state.pending
      if (pending.id !== found.id || pending.emailVerificationCode !== emailVerificationCode) {
        logger.warn('the change this code belonged to was replaced')
        return null
      }
      if (!isEmailVerificationCodeValid(issuedAt(pending))) {
        await releasePending(pending, tx)
        logger.warn('code ran past its window')
        return null
      }
      const oldContact = state.currentContact

      const confirmed = await dbUserContactUpdate(
        pending.id,
        {
          emailChecked: true,
          changeVetoCode: null,
          // Settled, no longer in flight.
          emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
          // One-time code: the link is dead from now on.
          emailVerificationCode: random(64),
        },
        tx,
      )
      // A registration on the same address deletes the row without the member's lock.
      if (confirmed === 0) {
        logger.warn('the change this code belonged to was deleted meanwhile')
        return null
      }
      await dbUserUpdateFields(
        state.user.id,
        { emailId: pending.id, accountState: AccountState.ACTIVATED },
        tx,
      )
      // A never-confirmed address was never anybody's key: gone, so the real address becomes
      // the oldest row, the one the GDT server is asked with.
      if (!oldContact.emailChecked && oldContact.id !== pending.id) {
        await dbRemoveUserContact(oldContact.id, tx)
      }
      await dbInsertEvent(
        {
          type: EventType.EMAIL_CHANGE_CONFIRMED,
          affectedUserId: state.user.id,
          actingUserId: state.user.id,
        },
        tx,
      )
      // An already confirmed row is a change back: nothing to merge on the GDT server.
      return {
        user: state.user,
        newEmail: pending.email,
        oldContact,
        takeBack: pending.emailChecked,
      }
    }).catch((e) => {
      logger.error('Error confirming the email change', e)
      throw new Error('Error confirming the email change')
    })
    if (!settled) {
      throw new Error(CODE_INVALID)
    }
    const { user, newEmail, oldContact, takeBack } = settled
    logger.info('confirmEmailChange... marker moved')

    // An account a member vouched for may be confirmed by this very change: the entry an
    // event link noted at its registration is made now.
    await makeEventMatchingEntry(user.id)

    const firstName = user.firstName ?? ''
    const lastName = user.lastName ?? ''
    const common = {
      firstName,
      lastName,
      language: user.language,
      oldEmail: oldContact.email,
      newEmail,
    }
    await sendEmailChangeDoneEmail({ ...common, email: newEmail })
    // A never-confirmed old address may be a stranger's or a typo: not told.
    if (oldContact.emailChecked) {
      await sendEmailChangeDoneEmail({ ...common, email: oldContact.email })
    }

    // The support brings the GDT server and the newsletter up to date by hand, merging into
    // the oldest address.
    const oldest = await dbFindOldestUserContact(user.id)
    await sendEmailChangeSupportEmail({
      firstName,
      lastName,
      email: CONFIG.COMMUNITY_SUPPORT_MAIL,
      // A fixed mailbox, not a member: English, as everything else not addressed to a member.
      language: 'en',
      alias: user.alias ?? '',
      oldEmail: oldContact.email,
      newEmail,
      gdtEmail: oldest?.email ?? oldContact.email,
      takeBack,
      typoCorrection: !oldContact.emailChecked,
    })
    logger.info('confirmEmailChange... mails sent')
    return newEmail
  }

  @Authorized([RIGHTS.REVOKE_EMAIL_CHANGE])
  @Mutation(() => Boolean)
  async revokeEmailChange(@Arg('vetoCode') vetoCode: string): Promise<boolean> {
    const logger = createLogger('revokeEmailChange')
    logger.info('revokeEmailChange...')
    const changeVetoCode = parseCode(vetoCode)
    const pending = await dbFindPendingEmailChangeByVetoCode(changeVetoCode)
    if (!pending) {
      throw new Error(CODE_INVALID)
    }
    logger.addContext('user', pending.userId)
    // Decided again under the lock, refusals returned - as in `confirmEmailChange`.
    const released = await underMemberLock(pending.userId, async (tx) => {
      const locked = await dbFindPendingEmailChangeByVetoCode(changeVetoCode, tx)
      if (!locked) {
        logger.warn('the change this veto code belonged to was already gone')
        return false
      }
      // Read before the release, which moves `updatedAt`. A run-out change lapsed on its
      // own, so the click is refused even though the row is released.
      const stillValid = isEmailVerificationCodeValid(issuedAt(locked))
      if (!stillValid) {
        logger.warn('the change this veto code belonged to had already run out')
      }
      await releasePending(locked, tx)
      return stillValid
    }).catch((e) => {
      logger.error('Error revoking the email change', e)
      throw new Error('Error revoking the email change')
    })
    if (!released) {
      throw new Error(CODE_INVALID)
    }
    logger.info('revokeEmailChange... pending change dropped')
    return true
  }

  @Authorized([RIGHTS.MANAGE_OWN_EMAIL])
  @Mutation(() => Boolean)
  async cancelEmailChange(@Ctx() context: Context): Promise<boolean> {
    const logger = createLogger('cancelEmailChange')
    const user = getUser(context)
    logger.addContext('user', user.id)
    const dropped = await underMemberLock(user.id, async (tx) => {
      const pending = await dbFindUserContactByUserAndOptInType(
        user.id,
        OptInType.EMAIL_OPT_IN_CHANGE,
        tx,
      )
      if (!pending) {
        return false
      }
      await releasePending(pending, tx)
      return true
    })
    if (dropped) {
      logger.info('cancelEmailChange... pending change dropped')
    }
    return true
  }

  /**
   * For the e-mail tab of the admin's member search: the address the GDT server is asked
   * with, a change under way, and whether the current address may be corrected.
   */
  @Authorized([RIGHTS.VIEW_USER_EMAIL_STATUS])
  @Query(() => AdminEmailStatus)
  async adminEmailStatus(@Arg('userId', () => Int) userId: number): Promise<AdminEmailStatus> {
    const state = await dbFindEmailChangeState(userId, null)
    if (!state) {
      throw new LogError(`member ${userId} not found`)
    }
    const oldest = await dbFindOldestUserContact(userId)
    return new AdminEmailStatus({
      gdtEmail: oldest?.email ?? state.currentContact.email,
      currentConfirmed: state.currentContact.emailChecked,
      pendingEmail: state.pending?.email ?? null,
      pendingSince: state.pending ? issuedAt(state.pending) : null,
    })
  }

  /**
   * A typo at registration: the member cannot reach the account, the confirmation mail
   * goes nowhere. Only while the address was NEVER confirmed may an admin correct it - in
   * place, not as a second row, because a mistyped address was never anybody's key and
   * must not become the one the GDT server is asked with. A confirmed address is the
   * member's own to change, from their settings, with their password.
   */
  @Authorized([RIGHTS.ADMIN_REPLACE_UNCONFIRMED_EMAIL])
  @Mutation(() => String)
  async adminReplaceUnconfirmedEmail(
    @Arg('userId', () => Int) userId: number,
    @Arg('email') rawEmail: string,
    @Ctx() context: Context,
  ): Promise<string> {
    const logger = createLogger('adminReplaceUnconfirmedEmail')
    const moderator = getUser(context)
    const user = await dbFindUserWithContactById(userId)
    if (!user) {
      throw new LogError(`member ${userId} not found`)
    }
    logger.addContext('user', user.id)
    logger.info('adminReplaceUnconfirmedEmail...')

    if (user.emailContact.emailChecked) {
      throw new Error('The address is confirmed - only the member can change it')
    }
    const email = rawEmail.trim().toLowerCase()
    if (!v.safeParse(emailSchema, email).success) {
      throw new Error('Invalid email address')
    }
    await dbPurgeExpiredEmailChanges(emailChangeExpiryCutoff(), email)
    if (await dbEmailTaken(email)) {
      throw new Error('Email address already in use')
    }

    const emailVerificationCode: bigint = random(64)
    const updatedAt = new Date()
    const emailOptInTypeId = OptInType.EMAIL_OPT_IN_REGISTER
    await dbUserContactUpdate(user.emailContact.id, {
      email,
      emailVerificationCode,
      emailOptInTypeId,
      updatedAt,
    })

    await sendAccountActivationEmail({
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email,
      language: user.language,
      activationLink: `${CONFIG.EMAIL_LINK_SETPASSWORD}${emailVerificationCode}`,
      timeDurationObject: getTimeDurationObject(CONFIG.EMAIL_CODE_VALID_TIME),
    })
    await dbInsertEvent({
      type: EventType.EMAIL_ADMIN_CONFIRMATION,
      affectedUserId: user.id,
      actingUserId: moderator.id,
    })
    logger.info('adminReplaceUnconfirmedEmail... corrected and activation mail sent')
    return email
  }
}
