import { Paginated } from '@arg/Paginated'
import { TransactionSendArgs } from '@arg/TransactionSendArgs'
import { Order } from '@enum/Order'
import { MemberAvatarRefInput, memberRefOf } from '@input/MemberAvatarRefInput'
import { Balance } from '@model/Balance'
import { Decay } from '@model/Decay'
import { ThankYouGreeting } from '@model/ThankYouGreeting'
import { Transaction } from '@model/Transaction'
import { TransactionList } from '@model/TransactionList'
import { TransactionPicture } from '@model/TransactionPicture'
import { User } from '@model/User'
import {
  processXComCompleteTransaction,
  redeemDeferredTransferTransaction,
  sendTransactionLinkRedeemedEmail,
  sendTransactionReceivedEmail,
  TransactionTypeId,
  transferTransaction,
} from 'core'
import {
  AppDatabase,
  ChatMessageNotify,
  countOpenPendingTransactions,
  DltTransaction as DbDltTransaction,
  dbDeleteTransactionPictureWithoutBooking,
  dbFindAuthenticatedForeignCommunityByIdentifier,
  dbHasRegisterRedeemEvent,
  dbInsertEvent,
  dbInsertTransactionPassOn,
  dbInsertTransactionPicture,
  dbSelectTransactionPictureImageForMember,
  Transaction as dbTransaction,
  TransactionLink as dbTransactionLink,
  User as dbUser,
  driverCodeOfFailedQuery,
  EventType,
  findUserByIdentifier,
  typeOrmUserToDbUserCommunity,
  UserLoggingView,
} from 'database'
import { getLogger, Logger } from 'log4js'
import { Mutex } from 'redis-semaphore'
import {
  communityIdentifierSchema,
  DecayCalculationType,
  GradidoUnit,
  PendingTransactionState,
  parseOrThrowFirstIssue,
  RECIPIENT_NOT_FOUND,
  TransactionView,
  Uuid,
} from 'shared'
import { Arg, Args, Authorized, Ctx, Int, Mutation, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { TRANSACTION_PICTURES_MAX_PER_REQUEST } from '@/data/TransactionPicture.logic'
import { transactionPictureSchema } from '@/data/TransactionPicture.schema'
import { readTransactionList } from '@/server/api/transactions'
import { Context, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'
import { communityUser } from '@/util/communityUser'
import { calculateBalance } from '@/util/validate'
import { virtualDecayTransaction, virtualLinkTransaction } from '@/util/virtualTransactions'
import { SendEmailArgs } from '../arg/SendEmailArgs'
import { GdtResolver } from './GdtResolver'
import {
  deliverChatMessageAcrossBorder,
  deliverChatMessageLocally,
} from './util/chatMessageDelivery'
import { acceptedPicture } from './util/chatRequest'
import { getCommunityName, isHomeCommunity } from './util/communities'
import { acceptedPassOnOrigin } from './util/transactionPassOn'

const db = AppDatabase.getInstance()
const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.TransactionResolver`)

/**
 * Takes the picture of a transfer back out that was filed and then not booked, and never
 * throws: it runs where a transfer has failed, and that failure is the one to report.
 *
 * ⛔ Only a picture no booking carries -- the query asks, in the statement that deletes
 * (dbDeleteTransactionPictureWithoutBooking). A throw of executeTransaction does not prove that
 * nothing was booked: after its commit two events, the DLT row, the release of the connection,
 * the mail and the mutex can still throw. A booked picture stays.
 */
const removeUnbookedTransactionPicture = async (
  transactionPictureId: number,
  senderUserId: number,
): Promise<void> => {
  try {
    await dbDeleteTransactionPictureWithoutBooking(transactionPictureId, senderUserId)
  } catch (error) {
    createLogger().error(
      'picture of a transfer that was not booked could not be removed',
      transactionPictureId,
      driverCodeOfFailedQuery(error),
    )
  }
}

export const executeTransaction = async (
  amount: GradidoUnit,
  memo: string,
  sender: dbUser,
  recipient: dbUser,
  logger: Logger,
  transactionLink?: dbTransactionLink | null,
  /**
   * The thank you card this payment was made with, if it was one.
   *
   * ⚠️ Written onto BOTH rows: the payer's SEND row and the till's RECEIVE row. Which of
   * the two a reader is looking at is what decides how much of it they get to see -- the
   * card's name only ever reaches its own owner. See `Transaction`.
   */
  thankYouCardId?: number | null,
  /**
   * The picture the sender added to this transfer (`transaction_pictures`), if there is one:
   * the id sendCoins was given when it filed the picture, in the same call. Written onto BOTH
   * rows, as the card is -- each of the two members gets the picture through their own row.
   */
  transactionPictureId?: number | null,
  /**
   * The received thank-you this transfer passes on (`transaction_pass_ons`), if it passes one
   * on: the sender's own RECEIVE booking, as sendCoins read it (acceptedPassOnOrigin). Noted
   * for the sender's SEND row only, after the commit -- the trail of the thank-you, which
   * nobody is shown.
   */
  passOnOf?: number | null,
): Promise<boolean> => {
  // Temporary, a step of the TypeORM refactoring: the DLT connector takes Drizzle rows, the
  // members here are still entities. Also read with the DLT off, which costs little: the home
  // community comes from the cache, only a member of another community costs a read. Before
  // the lock on purpose, so that a community that cannot be found leaves no lock behind.
  const dltSender = transactionLink ? null : await typeOrmUserToDbUserCommunity(sender)
  const dltRecipient = await typeOrmUserToDbUserCommunity(recipient)

  // acquire lock
  // const releaseLock = await TRANSACTIONS_LOCK.acquire()
  const mutex = new Mutex(db.getRedisClient(), 'TRANSACTIONS_LOCK')
  await mutex.acquire()

  // ⛔ Only after the lock: bookings are dated in the order the lock lets them in. A date taken
  // while waiting is older than the booking let in before it, and the decay between the two
  // would run backwards.
  const receivedCallDate = new Date()
  const dltTransactionPromise: Promise<DbDltTransaction | null> = transactionLink
    ? redeemDeferredTransferTransaction(
        transactionLink,
        amount.toString(),
        receivedCallDate,
        dltRecipient,
      )
    : transferTransaction(dltSender!, dltRecipient, amount.toString(), memo, receivedCallDate)

  try {
    // Through the log views, as other log lines name a member: not the two rows as they were
    // loaded, and of the message only its length.
    logger.info(
      'executeTransaction',
      amount,
      { memoLength: memo.length },
      new UserLoggingView(sender),
      new UserLoggingView(recipient),
    )

    if (
      (await countOpenPendingTransactions(
        [sender.gradidoID, recipient.gradidoID],
        PendingTransactionState.NEW,
      )) > 0
    ) {
      throw new LogError(
        `There exist still ongoing 'Pending-Transactions' for the involved users on sender-side!`,
      )
    }

    if (sender.id === recipient.id) {
      throw new LogError('Sender and Recipient are the same', sender.id)
    }
    const negativeAmount = amount.negated()
    // validate amount
    const sendBalance = await calculateBalance(
      sender.id,
      negativeAmount,
      receivedCallDate,
      transactionLink,
    )
    logger.debug(`calculated Balance=${sendBalance}`)
    if (!sendBalance) {
      throw new LogError('User has not enough GDD or amount is < 0', sendBalance)
    }

    const queryRunner = db.getDataSource().createQueryRunner()
    await queryRunner.connect()
    await queryRunner.startTransaction('REPEATABLE READ')
    logger.debug(`open Transaction to write...`)
    try {
      // transaction
      const transactionSend = new dbTransaction()
      transactionSend.typeId = TransactionTypeId.SEND
      transactionSend.memo = memo
      transactionSend.userId = sender.id
      transactionSend.userGradidoID = sender.gradidoID
      transactionSend.userName = sender.alias
      transactionSend.userCommunityUuid = sender.communityUuid
      transactionSend.linkedUserId = recipient.id
      transactionSend.linkedUserGradidoID = recipient.gradidoID
      transactionSend.linkedUserName = recipient.alias
      transactionSend.linkedUserCommunityUuid = recipient.communityUuid
      transactionSend.amount = negativeAmount
      transactionSend.balance = sendBalance.balance
      transactionSend.balanceDate = receivedCallDate
      transactionSend.decay = sendBalance.decay.decay
      transactionSend.decayStart = sendBalance.decay.start
      transactionSend.decayCalculationType = DecayCalculationType.NATIVE_C_FIXED_FACTOR_INTEGER
      transactionSend.previous = sendBalance.lastTransactionId
      transactionSend.transactionLinkId = transactionLink ? transactionLink.id : null
      transactionSend.thankYouCardId = thankYouCardId ?? null
      transactionSend.transactionPictureId = transactionPictureId ?? null
      await queryRunner.manager.insert(dbTransaction, transactionSend)

      logger.debug(`sendTransaction inserted: ${dbTransaction}`)

      const transactionReceive = new dbTransaction()
      transactionReceive.typeId = TransactionTypeId.RECEIVE
      transactionReceive.memo = memo
      transactionReceive.userId = recipient.id
      transactionReceive.userGradidoID = recipient.gradidoID
      transactionReceive.userName = recipient.alias
      transactionReceive.userCommunityUuid = recipient.communityUuid
      transactionReceive.linkedUserId = sender.id
      transactionReceive.linkedUserGradidoID = sender.gradidoID
      transactionReceive.linkedUserName = sender.alias
      transactionReceive.linkedUserCommunityUuid = sender.communityUuid
      transactionReceive.amount = amount
      const receiveBalance = await calculateBalance(recipient.id, amount, receivedCallDate)
      transactionReceive.balance = receiveBalance ? receiveBalance.balance : amount
      transactionReceive.balanceDate = receivedCallDate
      transactionReceive.decay = receiveBalance ? receiveBalance.decay.decay : new GradidoUnit(0n)
      transactionReceive.decayStart = receiveBalance ? receiveBalance.decay.start : null
      transactionReceive.decayCalculationType = DecayCalculationType.NATIVE_C_FIXED_FACTOR_INTEGER
      transactionReceive.previous = receiveBalance ? receiveBalance.lastTransactionId : null
      transactionReceive.linkedTransactionId = transactionSend.id
      transactionReceive.transactionLinkId = transactionLink ? transactionLink.id : null
      transactionReceive.thankYouCardId = thankYouCardId ?? null
      transactionReceive.transactionPictureId = transactionPictureId ?? null
      transactionReceive.seen = recipient.transfersInChat === false
      await queryRunner.manager.insert(dbTransaction, transactionReceive)
      logger.debug(`receive Transaction inserted: ${dbTransaction}`)

      // Save linked transaction id for send
      transactionSend.linkedTransactionId = transactionReceive.id
      await queryRunner.manager.update(dbTransaction, { id: transactionSend.id }, transactionSend)
      logger.debug('send Transaction updated', transactionSend)

      if (transactionLink) {
        // Which link it is, not its row: the row holds its code and its text.
        logger.info('transactionLink', { id: transactionLink.id, userId: transactionLink.userId })
        transactionLink.redeemedAt = receivedCallDate
        transactionLink.redeemedBy = recipient.id
        await queryRunner.manager.update(
          dbTransactionLink,
          { id: transactionLink.id },
          transactionLink,
        )
      }

      await queryRunner.commitTransaction()
      logger.info(`commit Transaction successful...`)

      await dbInsertEvent({
        type: EventType.TRANSACTION_SEND,
        affectedUserId: sender.id,
        actingUserId: sender.id,
        involvedUserId: recipient.id,
        involvedTransactionId: transactionSend.id,
        amountGdd4: transactionSend.amount,
      })

      await dbInsertEvent({
        type: EventType.TRANSACTION_RECEIVE,
        affectedUserId: recipient.id,
        actingUserId: sender.id,
        involvedUserId: sender.id,
        involvedTransactionId: transactionReceive.id,
        amountGdd4: transactionReceive.amount,
      })
      // The trail of a thank-you passed on, noted for the SEND row (migration 0166). ⛔ In a catch
      // of its own: the booking is committed above, and the catch below would tell the wallet of
      // a failed transfer for one that went out. A trail that cannot be written is missing, and
      // the log says so.
      if (passOnOf) {
        try {
          await dbInsertTransactionPassOn(transactionSend.id, passOnOf)
        } catch (error) {
          // The driver's code, never the error: the message of a failed Drizzle query carries
          // the statement and its parameters.
          logger.error('pass-on not traced', transactionSend.id, driverCodeOfFailedQuery(error))
        }
      }
      // update dltTransaction with transactionId
      const startTime = new Date()
      const dltTransaction = await dltTransactionPromise
      const endTime = new Date()
      logger.debug(
        `dlt-connector transaction finished in ${endTime.getTime() - startTime.getTime()} ms`,
      )
      if (dltTransaction) {
        dltTransaction.transactionId = transactionSend.id
        await dltTransaction.save()
      }
    } catch (e) {
      await queryRunner.rollbackTransaction()
      throw new LogError('Transaction was not successful', e)
    } finally {
      await queryRunner.release()
    }
    // The recipient's own switch (Einstellungen › Nachrichten, "Überweisungen im Chat und per
    // E-Mail", on by default): switched off, no mail about a transfer received. Only a stored
    // no holds it back.
    if (recipient.transfersInChat !== false) {
      await sendTransactionReceivedEmail({
        firstName: recipient.firstName,
        lastName: recipient.lastName,
        email: recipient.emailContact.email,
        language: recipient.language,
        memo,
        senderAlias: sender.alias,
        // The reply button in the mail opens the conversation with the sender, so the mail
        // carries these instead of the sender's e-mail address.
        senderUuid: sender.gradidoID,
        senderCommunityUuid: sender.communityUuid,
        transactionAmount: amount,
      })
    }
    if (transactionLink) {
      const recipientCom = await getCommunityName(recipient.communityUuid)
      // Whether this account came into being by redeeming THIS link -- asked of the
      // registration event, not of `recipient.referrerId`: that column stays set for every
      // later link between the same two people, so it would call somebody new for years.
      const newMember = await dbHasRegisterRedeemEvent(recipient.id, transactionLink.id)
      await sendTransactionLinkRedeemedEmail({
        firstName: sender.firstName,
        lastName: sender.lastName,
        email: sender.emailContact.email,
        language: sender.language,
        senderAlias: recipient.alias,
        // The community, not an address. The field used to be called `senderEmail`
        // while both live callers passed a community name, with the real address
        // commented out beside it -- a name that invited the next person to put the
        // leak back, in the one mail that names a third party.
        senderCommunity: recipientCom,
        // The button in the mail opens the conversation with whoever accepted, so the mail
        // carries their pair -- as the mail above carries the sender's.
        senderUuid: recipient.gradidoID,
        senderCommunityUuid: recipient.communityUuid,
        transactionAmount: amount,
        transactionMemo: memo,
        newMember,
      })
    }
    logger.info(`finished executeTransaction successfully`)
  } finally {
    // releaseLock()
    await mutex.release()
  }
  return true
}

@Resolver()
export class TransactionResolver {
  @Authorized([RIGHTS.TRANSACTION_LIST])
  @Query(() => TransactionList)
  async transactionList(
    @Args()
    { currentPage = 1, pageSize = 25, order = Order.DESC }: Paginated,
    /**
     * Only the bookings shared with this one member -- what the contact window links to
     * ("51 bookings, last on 24.08."). The house's member reference, the pair the window
     * holds, so a booking filter and a heart name a person the same way. Absent: the
     * whole account, as before.
     */
    @Arg('counterparty', () => MemberAvatarRefInput, { nullable: true })
    counterparty: MemberAvatarRefInput | null | undefined,
    @Ctx() context: Context,
  ): Promise<TransactionList> {
    const user = getUserLegacy(context)
    const logger = createLogger()
    logger.addContext('user', user.id)
    logger.info(`transactionList`)
    // the list is read the newest first alone (readTransactionList); no client asks otherwise
    if (order !== Order.DESC) {
      throw new LogError('transactionList is read the newest first only', order)
    }

    const counterpartyRef = counterparty && memberRefOf(counterparty)
    const [list, balanceGDT] = await Promise.all([
      readTransactionList(user.id, {
        currentPage,
        pageSize,
        counterpartyGradidoId: counterpartyRef?.gradidoID,
        counterpartyCommunityUuid: counterpartyRef?.communityUuid ?? undefined,
      }),
      CONFIG.GDT_ACTIVE && context.role?.hasRight(RIGHTS.GDT_BALANCE)
        ? new GdtResolver().gdtBalance(context)
        : null,
    ])

    const self = new User(user)
    const transactions: Transaction[] = []
    // decay & link rows: about the whole account, so not while the list is narrowed to one member
    if (list.wholeAccountFirstPage) {
      const last = list.views[0]
      transactions.push(
        virtualDecayTransaction(last.balance, last.balanceDate, list.now, self, list.linkHold),
      )
      if (list.openLinksAmount) {
        const links = virtualLinkTransaction(list.openLinksAmount, self)
        // the legacy rounding readTransactionList gives the bookings, as this row always had it
        links.decay.decay = links.balance.subtract(links.amount).subtract(links.previousBalance)
        transactions.push(links)
      }
    }
    for (const view of list.views) {
      transactions.push(transactionOfView(view, self))
    }

    return new TransactionList(
      new Balance({
        balance: list.balance,
        balanceGDT,
        count: list.count,
        linkCount: list.linkCount,
        openLinkCount: list.openLinkCount,
      }),
      transactions,
    )
  }

  /**
   * The photo a member sent with a transfer, as base64, for the two the booking is between:
   * the sender asks with the id of their SEND row, the recipient with the id of their RECEIVE
   * row -- the ids their own booking lists carry. Null for everything else -- somebody else's
   * row, a booking without a picture, a picture that is a motif, no such id --, with nothing
   * that tells these apart.
   *
   * Who gets it is decided in the one query that reads the bytes
   * (dbSelectTransactionPictureImageForMember): the row has to be the caller's own.
   *
   * The way a chat message's picture and a greeting's come (chatMessageImage,
   * thankYouGreetingPicture): GraphQL, base64, one picture a call, and counted in the HTTP
   * request's budget. There is no address for it without somebody signed in.
   *
   * Nothing of the photo is written to the log; the request log leaves the answer out
   * (plugins.ts).
   */
  @Authorized([RIGHTS.TRANSACTION_PICTURE])
  @Query(() => String, { nullable: true })
  async transactionPicture(
    @Arg('transactionId', () => Int) transactionId: number,
    @Ctx() context: Context,
  ): Promise<string | null> {
    // ⛔ Counted in the HTTP request's budget before anything is read: a document may repeat
    // this field under any number of aliases, up to 35 KB a photo (RequestBudget). The count is
    // also what keeps the answer out of the request log.
    context.requestBudget.transactionPicturesServed += 1
    const served = context.requestBudget.transactionPicturesServed
    if (served > TRANSACTION_PICTURES_MAX_PER_REQUEST) {
      throw new LogError('Too many transaction pictures requested at once', served)
    }
    const user = getUser(context)
    const image = await dbSelectTransactionPictureImageForMember(transactionId, user.id).catch(
      (e) => {
        // The driver's code, never the error: the message of a failed Drizzle query carries the
        // statement and its parameters.
        throw new LogError('Unable to read transaction picture', driverCodeOfFailedQuery(e))
      },
    )
    return image.success ? image.value.toString('base64') : null
  }

  @Authorized([RIGHTS.SEND_COINS])
  @Mutation(() => Boolean)
  async sendCoins(
    @Args()
    {
      recipientCommunityIdentifier,
      recipientIdentifier,
      amount,
      memo,
      motif,
      picture: photoInput,
      passOnOf,
    }: TransactionSendArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const logger = createLogger()
    logger.addContext('from', context.user?.id)
    logger.addContext('amount', amount.toString())
    // A picture with the transfer: a motif or a photo of the member's own, at most one of the
    // two. Checked before anything is read or written. The photo is a chat picture in every
    // bound and is taken in as one (CHAT_IMAGE_NOT_ACCEPTED with the reason): checked, then
    // decoded and encoded again, once in an HTTP request.
    const withPicture = parseOrThrowFirstIssue(transactionPictureSchema, {
      motif,
      picture: photoInput,
    })
    const picture = withPicture.motif
      ? { motif: withPicture.motif }
      : withPicture.picture
        ? { photo: await acceptedPicture(withPicture.picture, context) }
        : null
    // Of the picture the log gets that there is one, and of which kind.
    const pictureKind = picture ? ('motif' in picture ? 'motif' : 'photo') : 'none'
    logger.debug(
      `sendCoins(recipientCommunityIdentifier=${recipientCommunityIdentifier}, recipientIdentifier=${recipientIdentifier}, amount=${amount}, memo=${memo}, picture=${pictureKind}, passOnOf=${passOnOf ?? 'none'})`,
    )
    const communityIdentifier =
      recipientCommunityIdentifier &&
      parseOrThrowFirstIssue(communityIdentifierSchema, recipientCommunityIdentifier)
    const senderUser = getUserLegacy(context)
    if (!communityIdentifier || (await isHomeCommunity(communityIdentifier))) {
      // processing sendCoins within sender and recipient are both in home community
      const recipientUser = await findUserByIdentifier(recipientIdentifier, communityIdentifier)
      if (!recipientUser) {
        const errmsg = `${RECIPIENT_NOT_FOUND}: ${recipientIdentifier}`
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      logger.addContext('to', recipientUser?.id)
      if (recipientUser.foreign) {
        const errmsg = 'Found foreign recipient user for a local transaction: ' + recipientUser
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      // The received thank-you this transfer passes on, where the wallet names one: read as the
      // sender's own before the booking, and dropped where it is not -- never a refusal.
      const passOnOrigin = await acceptedPassOnOrigin(passOnOf, senderUser.id, logger)

      if (!picture) {
        await executeTransaction(
          amount,
          memo,
          senderUser,
          recipientUser,
          logger,
          null,
          null,
          null,
          passOnOrigin,
        )
      } else {
        // ⛔ The picture goes first. It is filed through Drizzle, the booking is written through
        // TypeORM -- two connection pools, no shared transaction --, so the order decides what a
        // failure leaves behind. This way round there is never a booking whose picture is
        // missing, and never money on its way while the picture is quietly lost: where the
        // picture cannot be filed, nothing is booked and the DLT has heard nothing; where the
        // booking is not made after it, the picture is taken back out.
        //
        // TODO: revert, picture goes last, because it is expensive! And a invalid picture shouldn't stop a
        //
        // The two cheap refusals come before the filing, so that such an attempt does not cost
        // a filing and a removal. executeTransaction asks both again, and decides.
        if (senderUser.id === recipientUser.id) {
          throw new LogError('Sender and Recipient are the same', senderUser.id)
        }
        if (!(await calculateBalance(senderUser.id, amount.negated(), new Date()))) {
          throw new LogError('User has not enough GDD or amount is < 0', senderUser.id)
        }
        const filed = await dbInsertTransactionPicture(picture)
        if (!filed.success) {
          // Which row was refused and the driver's code -- the query hands on nothing else of
          // a failure, and no byte of the picture.
          throw new LogError('Unable to save the picture of the transfer', filed.error.row)
        }
        try {
          await executeTransaction(
            amount,
            memo,
            senderUser,
            recipientUser,
            logger,
            null,
            null,
            filed.value,
            passOnOrigin,
          )
        } catch (error) {
          await removeUnbookedTransactionPicture(filed.value, senderUser.id)
          throw error
        }
      }
      logger.info('successful executeTransaction')
    } else {
      // Across the border a picture does not travel yet: refused before anything is filed and
      // before the other community hears of the transfer.
      if (picture) {
        throw new LogError('A picture can only be sent to a member of the own community')
      }
      // Nor does the trail of a thank-you passed on: the other community books the transfer on
      // a way of its own (processXComCompleteTransaction). What the wallet named is dropped, and
      // the transfer goes out as any other.
      if (passOnOf) {
        logger.warn('passOnOf dropped: ACROSS_THE_BORDER', passOnOf)
      }
      await processXComCompleteTransaction(
        getUser(context),
        communityIdentifier,
        recipientIdentifier,
        amount,
        memo,
      )
    }
    return true
  }

  @Authorized([RIGHTS.SEND_COINS])
  @Mutation(() => Boolean)
  async sendEmail(
    @Args()
    { recipientCommunityIdentifier, recipientIdentifier, subject, memo }: SendEmailArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const logger = createLogger()
    logger.addContext('from', context.user?.id)
    logger.debug(
      `sendEmail(recipientCommunityIdentifier=${recipientCommunityIdentifier}, recipientIdentifier=${recipientIdentifier}, subject=${subject}, memo=${memo})`,
    )
    const communityIdentifier =
      recipientCommunityIdentifier &&
      parseOrThrowFirstIssue(communityIdentifierSchema, recipientCommunityIdentifier)
    const senderUser = getUserLegacy(context)
    if (!communityIdentifier || (await isHomeCommunity(communityIdentifier))) {
      // processing sendEmail within sender and recipient are both in home community
      const recipientUser = await findUserByIdentifier(recipientIdentifier, communityIdentifier)
      if (!recipientUser) {
        const errmsg = `${RECIPIENT_NOT_FOUND}: ${recipientIdentifier}`
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      if (senderUser.id === recipientUser.id) {
        const errmsg = 'You cannot send an email to yourself'
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      logger.addContext('to', recipientUser?.id)
      if (recipientUser.foreign) {
        const errmsg = 'Found foreign recipient user for a local action: ' + recipientUser
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      if (!recipientUser.emailContact) {
        const errmsg = 'Recipient user has no email contact: ' + recipientUser
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      // The chat keeps the message as well: one row, which both members read. Filed before
      // the mail goes out, and never instead of it -- the form's mail goes out whether the row
      // could be filed or not. The form writes a letter: it is mailed whatever the recipient's
      // quiet, which is about chat messages (E-034, A3).
      await deliverChatMessageLocally({
        senderUser,
        recipientUser,
        subject: subject || null,
        body: memo,
        notify: ChatMessageNotify.EMAIL,
        requireStored: false,
        letter: true,
      })
    } else {
      // sendEmail for foreign communities
      const receiverCom = await dbFindAuthenticatedForeignCommunityByIdentifier(communityIdentifier)
      if (!receiverCom) {
        const errmsg = 'The recipient community was not found' + recipientCommunityIdentifier
        logger.error(errmsg)
        throw new Error(errmsg)
      }
      // The own copy is filed as not yet delivered right before the request goes out, and
      // marked with the answer; the recipient's server sends the mail, for a letter whatever
      // the quiet (E-034).
      // a member of another community is named by their gradido id; anything else is NIL,
      // which the delivery refuses as it refuses every id that is no version 4
      const recipientGradidoId = Uuid.fromString(recipientIdentifier) ?? Uuid.NIL
      const { error } = await deliverChatMessageAcrossBorder({
        senderUser,
        receiverCom,
        recipientGradidoId,
        subject: subject || null,
        body: memo,
        notify: ChatMessageNotify.EMAIL,
        requireStored: false,
        letter: true,
      })
      if (error !== null) {
        logger.error('Failed to send the message to the federated community with error: ' + error)
        throw new Error(error)
      }
    }
    return true
  }
}

/** The GraphQL model of a row of the booking list. */
function transactionOfView(view: TransactionView, self: User): Transaction {
  const decay = new Decay()
  decay.balance = view.balance
  decay.decay = view.decay.decay
  decay.start = view.decay.start ?? null
  decay.end = view.decay.end ?? null
  decay.duration = view.decay.duration ?? null
  return {
    id: view.id,
    user: self,
    previous: null,
    typeId: view.typeId,
    amount: view.amount,
    balance: view.balance,
    balanceDate: view.balanceDate,
    previousBalance: view.previousBalance ?? new GradidoUnit(0n),
    decay,
    memo: view.memo,
    creationDate: null,
    linkedUser:
      (view.typeId as TransactionTypeId) === TransactionTypeId.CREATION
        ? communityUser
        : view.linkedUser && memberOfView(view.linkedUser),
    linkedTransactionId: null,
    linkId: view.linkId ?? null,
    viaThankYouCard: view.viaThankYouCard ?? false,
    thankYouCardLabel: view.thankYouCardLabel ?? null,
    greeting: view.greeting
      ? new ThankYouGreeting({
          motif: view.greeting.motif ?? null,
          line: view.greeting.line ?? null,
          recipientName: null,
        })
      : null,
    picture: view.picture ? new TransactionPicture({ motif: view.picture.motif ?? null }) : null,
    reaction: view.reaction ?? null,
    canReact: view.canReact ?? false,
  }
}

/** The counterparty of a row as the GraphQL User: what the list knows of them, no real names. */
function memberOfView(member: NonNullable<TransactionView['linkedUser']>): User {
  return Object.assign(new User(null), {
    foreign: member.foreign,
    communityUuid: member.communityUuid,
    gradidoID: member.gradidoID,
    alias: member.alias,
    publicName: member.alias,
    firstName: null,
    lastName: null,
    avatarColorIndex: member.avatarColorIndex,
    avatarUpdatedAt: member.avatarUpdatedAt ?? null,
  })
}
