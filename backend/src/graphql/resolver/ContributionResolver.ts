import { AdminCreateContributionArgs } from '@arg/AdminCreateContributionArgs'
import { AdminUpdateContributionArgs } from '@arg/AdminUpdateContributionArgs'
import { ContributionArgs } from '@arg/ContributionArgs'
import { ContributionFilterArgs } from '@arg/ContributionFilterArgs'
import { Paginated } from '@arg/Paginated'
import { SearchContributionsFilterArgs } from '@arg/SearchContributionsFilterArgs'
import { ContributionMessageType } from '@enum/ContributionMessageType'
import { ContributionStatus } from '@enum/ContributionStatus'
import { ContributionType } from '@enum/ContributionType'
import { ChatImageInput } from '@input/ChatImageInput'
import { AdminUpdateContribution } from '@model/AdminUpdateContribution'
import {
  CommunityContributionListResult,
  Contribution,
  ContributionListResult,
} from '@model/Contribution'
import { OpenCreation } from '@model/OpenCreation'
import { UnconfirmedContribution } from '@model/UnconfirmedContribution'
import {
  databaseErrorCode,
  sendContributionChangedByModeratorEmail,
  sendContributionDeletedEmail,
  sendContributionDeniedEmail,
} from 'core'
import {
  AppDatabase,
  contributionsRepro,
  Contribution as DbContribution,
  dbCountContributionsInProgressByUserId,
  dbDeleteContributionImage,
  dbFindMemberAvatarTimestamps,
  dbFindUserByIdLegacy,
  dbFindUserContactWithUserByEmail,
  dbFindUserWithContactById,
  dbInsertEvent,
  EventType,
  findUserNamesByIds,
} from 'database'
import { GraphQLResolveInfo } from 'graphql'
import { getLogger } from 'log4js'
import { GradidoUnit } from 'shared'
import { Arg, Args, Authorized, Ctx, Info, Int, Mutation, Query, Resolver } from 'type-graphql'
import { IsNull } from 'typeorm'
import { RIGHTS } from '@/auth/RIGHTS'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { colleagueNoteOnQuestion } from '@/data/ContributionConversation.logic'
import { CREATION_NOT_ALLOWED } from '@/data/ProjectAccount.logic'
import { UpdateUnconfirmedContributionContext } from '@/interactions/updateUnconfirmedContribution/UpdateUnconfirmedContribution.context'
import { Context, getClientTimezoneOffset, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'
import { attachContributionAttachments } from './util/attachContributionAttachments'
import { attachContributionCreationGroups } from './util/attachContributionCreationGroups'
import { attachMessageAvatarDates } from './util/attachMessageAvatarDates'
import { confirmContributionAs } from './util/confirmContributionAs'
import {
  replaceContributionCreationGroups,
  setContributionCreationGroups,
} from './util/contributionCreationGroups'
import {
  COMMUNITY_WINDOW_MONTHS,
  contributionFrontendLink,
  loadAllContributions,
  loadUserContributions,
} from './util/contributions'
import { createUserContribution } from './util/createUserContribution'
import { getOpenCreations, validateContribution } from './util/creations'
import { extractGraphQLFieldPaths, extractGraphQLFields } from './util/extractGraphQLFields'
import { findContributions, HANDLED_FILTER } from './util/findContributions'
import { receivedPicture } from './util/messagePicture'
import {
  assertContributionInModeratorScope,
  handledCreationGroupsOfRole,
  moderatorScopeOfRole,
} from './util/moderatorCreationGroupScope'
import { storeContributionPicture } from './util/storeContributionPicture'

const db = AppDatabase.getInstance()
const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ContributionResolver`)

// Group functions: the group stays editable while a contribution is still being
// worked on. Confirmed, denied and deleted ones are closed — their group is part of the
// record. The admin uses the same list to decide whether to offer the dropdown.
export const CREATION_GROUPS_EDITABLE_STATUS: string[] = [
  ContributionStatus.PENDING,
  ContributionStatus.IN_PROGRESS,
]

/**
 * A page of the member's own contributions, those a moderator asked back first, with their
 * threads without the moderators' notes: the GraphQL query `listContributions` and
 * GET /api/contributions/own answer with it.
 */
export async function ownContributionsPage(
  userId: number,
  pagination: Paginated,
  filter?: ContributionFilterArgs | null,
): Promise<ContributionListResult> {
  const [dbContributions, count] = await loadUserContributions(userId, pagination, filter)

  // show contributions in progress first
  const inProgressContributions = dbContributions.filter(
    (contribution) => contribution.contributionStatus === ContributionStatus.IN_PROGRESS,
  )
  const notInProgressContributions = dbContributions.filter(
    (contribution) => contribution.contributionStatus !== ContributionStatus.IN_PROGRESS,
  )

  const result = new ContributionListResult(
    count,
    [...inProgressContributions, ...notInProgressContributions].map((contribution) => {
      // filter out moderator messages for this call
      contribution.messages = contribution.messages?.filter(
        (message) =>
          (message.type as ContributionMessageType) !== ContributionMessageType.MODERATOR,
      )
      return contribution
    }),
  )
  await attachContributionCreationGroups(result.contributionList)
  // ⛔ HERE, and not only in listContributionMessages: this list is what the wallet's
  // contribution page really reads -- the thread arrives embedded in the contribution, and
  // the other one is called by nothing. A picture date put only there would have been
  // written, tested and shipped without a single screen ever reading it.
  const messages = result.contributionList.flatMap((item) => item.messages ?? [])
  await Promise.all([
    attachMessageAvatarDates(messages),
    attachContributionAttachments(result.contributionList),
  ])
  return result
}

/**
 * A page of the community's contributions of the months it shows, never with a name: the GraphQL
 * query `listAllContributions` and GET /api/contributions/community answer with it.
 */
export async function communityContributionsPage(
  pagination: Paginated,
  filter?: ContributionFilterArgs | null,
): Promise<CommunityContributionListResult> {
  const [dbContributions, count] = await loadAllContributions(pagination, filter)
  const result = new CommunityContributionListResult(
    count,
    dbContributions,
    COMMUNITY_WINDOW_MONTHS,
  )
  await attachContributionCreationGroups(result.contributionList)
  return result
}

@Resolver(() => Contribution)
export class ContributionResolver {
  @Authorized([RIGHTS.ADMIN_LIST_CONTRIBUTIONS])
  @Query(() => Contribution)
  async contribution(
    @Arg('id', () => Int) id: number,
    @Ctx() context: Context,
  ): Promise<Contribution> {
    // Reading one contribution by id is a way past the list, so it carries the same group
    // scope as the list and as every action taken by id.
    await assertContributionInModeratorScope(id, getUser(context).role)
    // The member comes along, with the address in force: the admin replaces a list row with
    // this answer, and without the relation the row came back with `user: null`. Deleted
    // members stay out, as they do in the list - its joins are built before its
    // `withDeleted()`, so they keep their `deleted_at IS NULL`.
    const dbContribution = await DbContribution.findOne({
      where: { id },
      relations: { user: { emailContact: true } },
    })
    if (!dbContribution) {
      throw new LogError('Contribution not found', id)
    }
    const contribution = new Contribution(dbContribution)
    // The admin replaces a whole row with this answer, so it has to carry the group and what is
    // attached too - otherwise the reloaded row claims the contribution has none.
    await Promise.all([
      attachContributionCreationGroups([contribution]),
      attachContributionAttachments([contribution]),
    ])
    return contribution
  }

  @Authorized([RIGHTS.CREATE_CONTRIBUTION])
  @Mutation(() => UnconfirmedContribution)
  async createContribution(
    @Args() contributionArgs: ContributionArgs,
    // beside the arguments and not among them: nothing that logs those gets a picture
    @Arg('image', () => ChatImageInput, { nullable: true, defaultValue: null })
    image: ChatImageInput | null,
    @Ctx() context: Context,
  ): Promise<UnconfirmedContribution> {
    const contribution = await createUserContribution(
      getUserLegacy(context),
      contributionArgs,
      getClientTimezoneOffset(context),
      false,
      await receivedPicture(image, context),
    )
    return new UnconfirmedContribution(contribution)
  }

  // Group functions: a moderator (re)assigns the structured creation groups of an
  // existing contribution (contribution-level healing; user-list healing lives elsewhere).
  @Authorized([RIGHTS.ADMIN_UPDATE_CONTRIBUTION])
  @Mutation(() => Boolean)
  async assignContributionCreationGroups(
    @Arg('contributionId', () => Int) contributionId: number,
    @Arg('creationGroupIds', () => [Int]) creationGroupIds: number[],
    @Ctx() context: Context,
  ): Promise<boolean> {
    await assertContributionInModeratorScope(contributionId, getUser(context).role)
    const contribution = await DbContribution.findOne({ where: { id: contributionId } })
    if (!contribution) {
      throw new LogError('Contribution not found', contributionId)
    }
    // Only while the contribution is still being worked on. Once it is confirmed, denied or
    // deleted it is closed, and its group is part of the record — moving it afterwards would
    // reshuffle what has already been decided and reported on.
    if (!CREATION_GROUPS_EDITABLE_STATUS.includes(contribution.contributionStatus)) {
      throw new LogError(
        'Cannot change the group of a closed contribution',
        contribution.contributionStatus,
      )
    }
    // strict: a moderator moving a contribution onto a group that does not exist would
    // otherwise empty its group and still report success.
    await setContributionCreationGroups(contribution.id, creationGroupIds, { strict: true })
    return true
  }

  @Authorized([RIGHTS.DELETE_CONTRIBUTION])
  @Mutation(() => Boolean)
  async deleteContribution(
    @Arg('id', () => Int) id: number,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const user = getUser(context)
    const contribution = await DbContribution.findOne({ where: { id } })
    if (!contribution) {
      throw new LogError('Contribution not found', id)
    }
    if (contribution.userId !== user.id) {
      throw new LogError('Can not delete contribution of another user', id, user.id)
    }
    if (contribution.confirmedAt) {
      throw new LogError('A confirmed contribution can not be deleted', id)
    }

    contribution.contributionStatus = ContributionStatus.DELETED
    contribution.deletedBy = user.id
    contribution.deletedAt = new Date()
    await contribution.save()
    await dbInsertEvent({
      type: EventType.CONTRIBUTION_DELETE,
      affectedUserId: user.id,
      actingUserId: user.id,
      involvedContributionId: contribution.id,
      amountGdd4: contribution.amount,
    })

    const res = await contribution.softRemove()
    return !!res
  }
  @Authorized([RIGHTS.LIST_CONTRIBUTIONS])
  @Query(() => ContributionListResult)
  async listContributions(
    @Ctx() context: Context,
    @Arg('pagination') pagination: Paginated,
    @Arg('filter', () => ContributionFilterArgs, { nullable: true })
    filter?: ContributionFilterArgs | null,
  ): Promise<ContributionListResult> {
    return ownContributionsPage(getUser(context).id, pagination, filter)
  }

  /**
   * How many of the member's contributions wait for their answer: a moderator asked back
   * (IN_PROGRESS). The contribution page asks it to open on "Meine Beiträge"; the chat's beat asks
   * it for the mark at "Schöpfen", and the admin for the number at the moderator's face.
   *
   * ⛔ Nullable, and its body caught, as supportTicketsMenu: it rides in the document of the
   * chat's beat, and a non-null root field that fails takes the chat's answer with it. Where the
   * count fails it answers null and logs the code; for a signed-in member it never throws.
   */
  @Authorized([RIGHTS.LIST_CONTRIBUTIONS])
  @Query(() => Int, { nullable: true })
  async countContributionsInProgress(@Ctx() context: Context): Promise<number | null> {
    try {
      return await dbCountContributionsInProgressByUserId(getUser(context).id)
    } catch (error) {
      createLogger().error(`contributions in progress not counted (${databaseErrorCode(error)})`)
      return null
    }
  }

  @Authorized([RIGHTS.LIST_ALL_CONTRIBUTIONS])
  @Query(() => CommunityContributionListResult)
  async listAllContributions(
    @Arg('pagination') pagination: Paginated,
    @Arg('filter', () => ContributionFilterArgs, { nullable: true })
    filter?: ContributionFilterArgs | null,
  ): Promise<CommunityContributionListResult> {
    return communityContributionsPage(pagination, filter)
  }

  @Authorized([RIGHTS.UPDATE_CONTRIBUTION])
  @Mutation(() => UnconfirmedContribution)
  async updateContribution(
    @Arg('contributionId', () => Int)
    contributionId: number,
    @Args() contributionArgs: ContributionArgs,
    // not sent: the picture stays; null takes it away
    @Arg('image', () => ChatImageInput, { nullable: true })
    image: ChatImageInput | null | undefined,
    @Ctx() context: Context,
  ): Promise<UnconfirmedContribution> {
    const imageChanges = image !== undefined
    const picture = await receivedPicture(image ?? null, context)
    const updateUnconfirmedContributionContext = new UpdateUnconfirmedContributionContext(
      contributionId,
      contributionArgs,
      context,
      imageChanges,
    )
    const contribution = await db
      .getDataSource()
      .transaction(async (transactionalEntityManager) => {
        const { contribution, contributionMessage, creationGroups } =
          await updateUnconfirmedContributionContext.run(transactionalEntityManager)
        await transactionalEntityManager.save(contribution)
        if (contributionMessage) {
          await transactionalEntityManager.save(contributionMessage)
        }
        if (creationGroups) {
          await replaceContributionCreationGroups(
            contribution.id,
            creationGroups,
            transactionalEntityManager,
          )
        }
        if (imageChanges) {
          await dbDeleteContributionImage(contributionId, transactionalEntityManager)
        }
        if (picture) {
          await storeContributionPicture(picture, { contributionId }, transactionalEntityManager)
        }
        return contribution
      })
    const user = getUser(context)
    await dbInsertEvent({
      type: EventType.CONTRIBUTION_UPDATE,
      affectedUserId: user.id,
      actingUserId: user.id,
      involvedContributionId: contribution.id,
      amountGdd4: contributionArgs.amount,
    })

    return new UnconfirmedContribution(contribution)
  }

  @Authorized([RIGHTS.ADMIN_CREATE_CONTRIBUTION])
  @Mutation(() => [GradidoUnit])
  async adminCreateContribution(
    @Args() { email, amount, memo, creationDate }: AdminCreateContributionArgs,
    @Ctx() context: Context,
  ): Promise<GradidoUnit[]> {
    const logger = createLogger()
    logger.addContext('admin', context.user?.id)
    logger.info(
      `adminCreateContribution(email=${email}, amount=${amount.toString(0)}, memo=${memo}, creationDate=${creationDate})`,
    )
    const clientTimezoneOffset = getClientTimezoneOffset(context)
    // withDeleted: a deleted member is told apart from an unknown address below.
    const emailContact = await dbFindUserContactWithUserByEmail(email, true)
    if (!emailContact?.user) {
      throw new LogError('Could not find user', email)
    }
    if (emailContact.deletedAt || emailContact.user.deletedAt) {
      throw new LogError('Cannot create contribution since the user was deleted', emailContact)
    }
    if (!emailContact.emailChecked) {
      throw new LogError(
        'Cannot create contribution since the users email is not activated',
        emailContact,
      )
    }
    // ES-021: a project account does not create — not through the back door of a moderator
    // filing for it either. The deny-list in isAuthorized only knows the CALLER; this is the
    // one creation path where the account that creates is somebody else, so it asks here.
    if (!emailContact.user.creationAllowed) {
      throw new LogError(CREATION_NOT_ALLOWED, emailContact.userId)
    }

    const moderator = getUser(context)
    logger.trace('moderator: ', moderator.id)
    const creations = await contributionsRepro().openCreationSums(
      emailContact.userId,
      clientTimezoneOffset,
    )
    logger.trace('creations:', creations)
    const creationDateObj = new Date(creationDate)
    logger.trace('creationDateObj:', creationDateObj)
    validateContribution(creations, amount, creationDateObj, clientTimezoneOffset)
    const contribution = DbContribution.create()
    contribution.userId = emailContact.userId
    contribution.amount = amount
    contribution.createdAt = new Date()
    contribution.contributionDate = creationDateObj
    contribution.memo = memo
    contribution.moderatorId = moderator.id
    contribution.contributionType = ContributionType.ADMIN
    contribution.contributionStatus = ContributionStatus.PENDING
    // Group functions: this text was written by a moderator, not by the member, and there is
    // no group field on this form. Stamping it as "no group" keeps a "#word" in that text
    // from pulling the contribution into a group nobody chose — and into that group's
    // moderator scope. The group can still be set afterwards; the contribution is open.
    // Stamped on the entity rather than through setContributionCreationGroups: there are no tags
    // to write, so it folds into the insert instead of costing two more statements.
    contribution.creationGroupsSetAt = new Date()
    logger.trace('contribution to save', contribution)
    await DbContribution.save(contribution)
    await dbInsertEvent({
      type: EventType.ADMIN_CONTRIBUTION_CREATE,
      affectedUserId: emailContact.user.id,
      actingUserId: moderator.id,
      involvedContributionId: contribution.id,
      amountGdd4: amount,
    })

    return contributionsRepro().openCreationSums(emailContact.userId, clientTimezoneOffset)
  }

  @Authorized([RIGHTS.ADMIN_UPDATE_CONTRIBUTION])
  @Mutation(() => AdminUpdateContribution)
  async adminUpdateContribution(
    @Args() adminUpdateContributionArgs: AdminUpdateContributionArgs,
    @Ctx() context: Context,
  ): Promise<AdminUpdateContribution> {
    await assertContributionInModeratorScope(adminUpdateContributionArgs.id, getUser(context).role)
    const logger = createLogger()
    logger.addContext('contribution', adminUpdateContributionArgs.id)
    const updateUnconfirmedContributionContext = new UpdateUnconfirmedContributionContext(
      adminUpdateContributionArgs.id,
      adminUpdateContributionArgs,
      context,
    )
    const { contribution, createdByUserChangedByModerator } = await db
      .getDataSource()
      .transaction(async (transactionalEntityManager) => {
        const changed = await updateUnconfirmedContributionContext.run(transactionalEntityManager)
        const { contribution, contributionMessage } = changed
        await transactionalEntityManager.save(contribution)
        // TODO: move into specialized view or formatting for logging class
        logger.debug('saved changed contribution', {
          amount: contribution.amount.toString(),
          memo: contribution.memo,
          contributionDate: contribution.contributionDate.toString(),
          resubmissionAt: contribution.resubmissionAt?.toString(),
          status: contribution.contributionStatus.toString(),
        })
        if (contributionMessage) {
          await transactionalEntityManager.save(contributionMessage)
          // TODO: move into specialized view or formatting for logging class
          logger.debug('save new contributionMessage', {
            type: contributionMessage.type,
            message: contributionMessage.message,
            isModerator: contributionMessage.isModerator,
          })
        }
        return changed
      })
    const moderator = getUser(context)

    const result = new AdminUpdateContribution()
    result.amount = contribution.amount
    result.memo = contribution.memo
    result.date = contribution.contributionDate

    await dbInsertEvent({
      type: EventType.ADMIN_CONTRIBUTION_UPDATE,
      affectedUserId: contribution.userId,
      actingUserId: moderator.id,
      involvedContributionId: contribution.id,
      amountGdd4: contribution.amount,
    })
    if (createdByUserChangedByModerator && adminUpdateContributionArgs.memo) {
      // Not joined with the contribution above: for a deleted member the relation is null, and
      // saving the contribution would then write that null into user_id.
      const user = await dbFindUserWithContactById(contribution.userId)

      if (user?.emailContact) {
        await sendContributionChangedByModeratorEmail({
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          email: user.emailContact.email,
          language: user.language,
          senderAlias: moderator.alias,
          contributionMemo: updateUnconfirmedContributionContext.getOldMemo(),
          contributionMemoUpdated: contribution.memo,
          contributionFrontendLink: await contributionFrontendLink(
            contribution.id,
            contribution.createdAt,
          ),
        })
      }
    }

    return result
  }

  @Authorized([RIGHTS.ADMIN_LIST_CONTRIBUTIONS])
  @Query(() => ContributionListResult)
  async adminListContributions(
    @Arg('filter', () => SearchContributionsFilterArgs, {
      defaultValue: new SearchContributionsFilterArgs(),
    })
    filter: SearchContributionsFilterArgs,
    @Arg('paginated', () => Paginated, { defaultValue: new Paginated() }) paginated: Paginated,
    @Info() info: GraphQLResolveInfo,
    @Ctx() context: Context,
  ): Promise<ContributionListResult> {
    // Check if only count was requested (without contributionList)
    const fields = Object.keys(extractGraphQLFields(info))
    const countOnly: boolean = fields.includes('contributionCount') && fields.length === 1
    // The relations below are asked for one level down, inside contributionList - the list
    // of the first level alone never contains them. It used to be read for them anyway, so
    // the address was never joined and the `emailContact` field resolver ran once per row.
    const fieldPaths = extractGraphQLFieldPaths(info)
    // check if related user was requested
    const userRequested =
      fieldPaths.has('contributionList.user') ||
      filter.userId !== undefined ||
      filter.query !== undefined
    // check if related emailContact was requested
    const emailContactRequested =
      fieldPaths.has('contributionList.user.emailContact') || filter.query !== undefined
    // check if related messages were requested
    const messagesRequested = [
      'messagesCount',
      'messages',
      'lastMessageType',
      'lastMessageByModerator',
      'colleagueNoteOnQuestion',
    ].some((field) => fieldPaths.has(`contributionList.${field}`))
    // Group functions: a group moderator only sees the contributions of their tags. This
    // covers BOTH moderator kinds — a MODERATOR_AI is a moderator who may additionally use
    // Crea, so the same visibility scope applies (see isScopedModeratorRole).
    // Admins (and other roles) are unrestricted -> scope null.
    const activeRole = getUser(context).role
    const moderatorScope = moderatorScopeOfRole(activeRole)
    // "Meine Gruppen" (MG1), from the role row loaded with the request: no query of its own.
    const handled =
      filter.creationGroup === HANDLED_FILTER ? handledCreationGroupsOfRole(activeRole) : null
    const [dbContributions, count] = await findContributions(
      paginated,
      filter,
      true,
      {
        user: userRequested
          ? {
              emailContact: emailContactRequested,
            }
          : false,
        messages: messagesRequested,
      },
      countOnly,
      moderatorScope,
      handled,
    )
    const result = new ContributionListResult(count, dbContributions)
    await attachContributionCreationGroups(result.contributionList)

    // Whether a colleague's note is the newest word on the open question (Bernd, 06.11.2026), from
    // the threads the list loaded with their notes and authors. Here and nowhere else: it tells that
    // a note exists, and the member's own list never may (listContributions drops the notes before
    // it builds a row, and leaves this field null).
    if (messagesRequested) {
      const threads = new Map(dbContributions.map((c) => [c.id, c.messages ?? []]))
      for (const contribution of result.contributionList) {
        contribution.colleagueNoteOnQuestion = colleagueNoteOnQuestion(
          threads.get(contribution.id) ?? [],
        )
      }
    }

    const uniqueUserIds = new Set<number>()
    const addIfExist = (userId?: number | null) => (userId ? uniqueUserIds.add(userId) : null)

    for (const contribution of result.contributionList) {
      addIfExist(contribution.updatedBy)
      addIfExist(contribution.moderatorId)
      addIfExist(contribution.closedBy)
    }
    const users = await findUserNamesByIds(Array.from(uniqueUserIds))
    const getNameById = (userId?: number | null) => (userId ? (users.get(userId) ?? null) : null)

    for (const contribution of result.contributionList) {
      contribution.updatedByUserName = getNameById(contribution.updatedBy)
      contribution.moderatorUserName = getNameById(contribution.moderatorId)
      contribution.closedByUserName = getNameById(contribution.closedBy)
    }

    // When the member whose contribution this is last changed the picture other members may
    // see -- one query for the page, the way the booking list and the contact list fill the
    // same field. The moderation sees a face where the member shows one, and initials where
    // they do not; `dbFindMemberAvatarTimestamps` decides that, not this loop.
    //
    // ⚠️ Only where the list was asked for its members at all: without `user` in the
    // selection the rows carry none, and asking the database about an empty set of ids is a
    // round trip for nothing.
    const contributionUsers = result.contributionList
      .map((contribution) => contribution.user)
      .filter((user): user is NonNullable<typeof user> => user !== null && user !== undefined)
    const avatarDates = await dbFindMemberAvatarTimestamps(contributionUsers.map((user) => user.id))
    for (const user of contributionUsers) {
      user.avatarUpdatedAt = avatarDates.get(user.id) ?? null
    }

    // The threads of the page, where they were asked for: their authors carry the same date,
    // filled the same way (attachMessageAvatarDates). What is attached to the contributions and to
    // their messages, where the list asks for any of it.
    const messages = result.contributionList.flatMap((contribution) => contribution.messages ?? [])
    await Promise.all([
      attachMessageAvatarDates(messages),
      ['image', 'fileLink', 'messages'].some((field) => fieldPaths.has(`contributionList.${field}`))
        ? attachContributionAttachments(result.contributionList)
        : undefined,
    ])
    return result
  }

  @Authorized([RIGHTS.ADMIN_DELETE_CONTRIBUTION])
  @Mutation(() => Boolean)
  async adminDeleteContribution(
    @Arg('id', () => Int) id: number,
    @Ctx() context: Context,
  ): Promise<boolean> {
    await assertContributionInModeratorScope(id, getUser(context).role)
    const contribution = await DbContribution.findOne({
      where: { id },
      relations: { user: { emailContact: true } },
    })
    if (!contribution) {
      throw new LogError('Contribution not found', id)
    }
    if (contribution.confirmedAt) {
      throw new LogError('A confirmed contribution can not be deleted')
    }
    const moderator = getUser(context)
    if (
      (contribution.contributionType as ContributionType) === ContributionType.USER &&
      contribution.userId === moderator.id
    ) {
      throw new LogError('Own contribution can not be deleted as admin')
    }
    // null where the member's account is deleted: the relation leaves those out
    const user = contribution.user
    if (!user) {
      throw new LogError('User of contribution not found', contribution.userId)
    }
    contribution.contributionStatus = ContributionStatus.DELETED
    contribution.deletedBy = moderator.id
    await contribution.save()
    const res = await contribution.softRemove()
    await dbInsertEvent({
      type: EventType.ADMIN_CONTRIBUTION_DELETE,
      affectedUserId: contribution.userId,
      actingUserId: moderator.id,
      involvedContributionId: contribution.id,
      amountGdd4: contribution.amount,
    })
    await sendContributionDeletedEmail({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.emailContact.email,
      language: user.language,
      senderAlias: moderator.alias,
      contributionMemo: contribution.memo,
      contributionFrontendLink: await contributionFrontendLink(
        contribution.id,
        contribution.createdAt,
      ),
    })

    return !!res
  }

  @Authorized([RIGHTS.CONFIRM_CONTRIBUTION])
  @Mutation(() => Boolean)
  async confirmContribution(
    @Arg('id', () => Int) id: number,
    @Ctx() context: Context,
  ): Promise<boolean> {
    await assertContributionInModeratorScope(id, getUser(context).role)
    const moderatorUser = getUserLegacy(context)
    const clientTimezoneOffset = getClientTimezoneOffset(context)
    await confirmContributionAs(id, moderatorUser, clientTimezoneOffset)
    return true
  }

  @Authorized([RIGHTS.OPEN_CREATIONS])
  @Query(() => [OpenCreation])
  async openCreations(@Ctx() context: Context): Promise<OpenCreation[]> {
    return getOpenCreations(getUser(context).id, getClientTimezoneOffset(context))
  }

  @Authorized([RIGHTS.ADMIN_OPEN_CREATIONS])
  @Query(() => [OpenCreation])
  async adminOpenCreations(
    @Arg('userId', () => Int) userId: number,
    @Ctx() context: Context,
  ): Promise<OpenCreation[]> {
    return getOpenCreations(userId, getClientTimezoneOffset(context))
  }

  @Authorized([RIGHTS.DENY_CONTRIBUTION])
  @Mutation(() => Boolean)
  async denyContribution(
    @Arg('id', () => Int) id: number,
    @Ctx() context: Context,
  ): Promise<boolean> {
    await assertContributionInModeratorScope(id, getUser(context).role)
    const contributionToUpdate = await DbContribution.findOne({
      where: {
        id,
        confirmedAt: IsNull(),
        deniedBy: IsNull(),
      },
    })
    if (!contributionToUpdate) {
      throw new LogError('Contribution not found', id)
    }
    if (
      (contributionToUpdate.contributionStatus as ContributionStatus) !==
        ContributionStatus.IN_PROGRESS &&
      (contributionToUpdate.contributionStatus as ContributionStatus) !== ContributionStatus.PENDING
    ) {
      throw new LogError(
        'Status of the contribution is not allowed',
        contributionToUpdate.contributionStatus,
      )
    }
    const moderator = getUser(context)
    const user = await dbFindUserByIdLegacy(contributionToUpdate.userId, {
      withEmailContact: true,
    })
    if (!user) {
      throw new LogError('Could not find User of the Contribution', contributionToUpdate.userId)
    }

    contributionToUpdate.contributionStatus = ContributionStatus.DENIED
    contributionToUpdate.deniedBy = moderator.id
    contributionToUpdate.deniedAt = new Date()
    const res = await contributionToUpdate.save()
    await dbInsertEvent({
      type: EventType.ADMIN_CONTRIBUTION_DENY,
      affectedUserId: user.id,
      actingUserId: moderator.id,
      involvedContributionId: contributionToUpdate.id,
      amountGdd4: contributionToUpdate.amount,
    })

    await sendContributionDeniedEmail({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.emailContact.email,
      language: user.language,
      senderAlias: moderator.alias,
      contributionMemo: contributionToUpdate.memo,
      contributionFrontendLink: await contributionFrontendLink(
        contributionToUpdate.id,
        contributionToUpdate.createdAt,
      ),
    })

    return !!res
  }
}
