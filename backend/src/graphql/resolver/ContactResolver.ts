// AI-GENERATED — not an architecture reference
import { Paginated } from '@arg/Paginated'
import { MemberAvatarRefInput, memberRefOf } from '@input/MemberAvatarRefInput'
import { Contact } from '@model/Contact'
import { ContactList } from '@model/ContactList'
import { MemberRef } from '@model/MemberRef'
import { User } from '@model/User'
import {
  ContactRow,
  dbDeleteFavorite,
  dbFindMemberAvatarTimestamps,
  dbFindUsersByIds,
  dbInsertFavorite,
  dbSelectContactsByUserId,
  dbSelectFavoritesByUserId,
  getHomeCommunityDrizzle,
  UnreadReceivedTransfers,
} from 'database'
import { GraphQLResolveInfo } from 'graphql'
import { getLogger } from 'log4js'
import { Uuid } from 'shared'
import { Arg, Args, Authorized, Ctx, Info, Mutation, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { transferPersonKey } from '@/data/ChatTransfers.logic'
import { isSameCommunity } from '@/data/Community.logic'
import { Context, getUser, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'
import { contactChatPreviews } from './util/chatPreviews'
import { resolveCommunityUuid } from './util/communities'
import {
  bookingCounterparty,
  CounterpartyLookups,
  fillForeignMemberAvatarDates,
  prefetchedLookups,
  remoteUserFromBooking,
} from './util/counterparty'
import { extractGraphQLFieldPaths } from './util/extractGraphQLFields'
import { unreadTransfersOfUser } from './util/unreadTransfers'

const createLogger = () =>
  getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ContactResolver`)

/** The stored form of a favourite: community uuid and gradido id, as one key. */
const favoriteKey = (communityUuid: Uuid, gradidoID: Uuid): string =>
  communityUuid.key + gradidoID.key

@Resolver()
export class ContactResolver {
  /**
   * Everyone the caller shares an event with -- a view on their own bookings, the referral
   * trace and their own conversations, each person once, newest first. Not a table: see
   * dbSelectContactsByUserId. Ordered there, by the latest event; nothing here orders again.
   *
   * Every user in the answer is the same `User` model the booking row carries, so the
   * wallet reads the list by the fields it already knows. And by the same rule: nothing
   * here sets firstName or lastName for anybody but through the guarded path the booking
   * list uses (NU-019).
   *
   * ⚠️ The page arguments are the house `Paginated`, so the SCHEMA defaults are the ones
   * that class carries -- page 1, size 3, newest first -- not the wallet's 25. Every
   * caller states its own size; the seed and wallet documents declare theirs.
   *
   * With `ref` it answers about one person instead of a page -- see the argument.
   */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Query(() => ContactList)
  async contactList(
    @Args() { currentPage, pageSize, order }: Paginated,
    @Arg('search', () => String, { nullable: true }) search: string | null,
    /**
     * ONE contact instead of a page: the person a booking row names, asked for by the pair
     * that row carries. What the contact window needs when it is opened from the booking
     * list or from the column beside it, where the three figures it states -- since when,
     * how many, how recently -- exist nowhere but in this grouping.
     *
     * ⛔ Resolved through `bookingCounterparty`, the same helper `transactionList` uses,
     * and matched by the same two branches. The window states a count and links to the
     * booking list narrowed by that very rule; two rules would put a number over a list of
     * a different length. Absent: the page, as before.
     */
    @Arg('ref', () => MemberAvatarRefInput, { nullable: true })
    ref: MemberAvatarRefInput | null | undefined,
    @Ctx() context: Context,
    @Info() info: GraphQLResolveInfo,
  ): Promise<ContactList> {
    const user = getUserLegacy(context)
    const logger = createLogger()
    logger.addContext('user', user.id)

    // The pair the wallet asks about, before anything else can use it. Only where one was
    // given -- without a `ref` nothing waits and the rounds below are what they were.
    const counterparty = ref ? await bookingCounterparty(memberRefOf(ref)) : undefined

    // The same person as `user.id`, as a conversation member: the chat bundle is asked with
    // the pair, never with users.id -- and so are the lines under the names (E-083).
    const member = { communityUuid: user.communityUuid, gradidoId: user.gradidoID }

    // Two rounds, not six: the page, the home community and the caller's hearts depend on
    // nothing; everything below depends only on the page.
    const [page, home, favoriteRows] = await Promise.all([
      dbSelectContactsByUserId(user.id, {
        member,
        search: search ?? undefined,
        counterparty,
        limit: pageSize,
        offset: (currentPage - 1) * pageSize,
        order,
      }),
      getHomeCommunityDrizzle(),
      dbSelectFavoritesByUserId(user.id),
    ])
    const favorites = new Set(
      favoriteRows.map((row) => favoriteKey(row.favoriteCommunityUuid, row.favoriteGradidoId)),
    )

    // Members of this community come from their users row -- deleted ones included, the
    // booking is the caller's own record and keeps naming them (AS-009 leaves them the
    // name and takes the picture) -- with the date of their picture in one batch, the way
    // the booking list does it. The members of other communities are looked up for the
    // whole page at once; one query per person would be one round trip per person.
    const localIds = page.contacts
      .map((row) => row.linkedUserId)
      .filter((id): id is number => id !== null)
    const [localRows, avatarDates, lookups] = await Promise.all([
      dbFindUsersByIds(localIds, { withDeleted: true }),
      dbFindMemberAvatarTimestamps(localIds),
      prefetchedLookups(page.contacts.filter((row) => row.linkedUserId === null)),
    ])

    const localUsers = new Map<number, User>()
    /** Contacts joined from a `users` row that belongs to another community. */
    const foreignLocals: User[] = []
    for (const row of localRows) {
      const model = new User(row)
      model.avatarUpdatedAt = avatarDates.get(row.id) ?? null

      // ⛔ The row's OWN `foreign` column decides, and it decides BEFORE anything is stood
      // in for. A set `linked_user_id` is not proof of belonging here -- the federation
      // stores foreign members as `users` rows too, and the contact query joins on that id
      // without asking. Deciding after the stand-in below would call every such member
      // ours, which is the wrong answer this whole field exists to avoid.
      if (row.foreign) {
        // Their community's real name, not ours and not nothing. The lookup memoises per
        // request, and these rows are rare -- a federated member with a stored row.
        foreignLocals.push(model)
      } else {
        // The booking list leaves communityName empty for a member of this community (it
        // loads no community relation). The contact row shows the community, as the
        // mockup does, in a line of its own -- so the name is set here, and the row keeps
        // it out of the name link (ContactRow.vue).
        model.communityName = home.name
      }
      localUsers.set(row.id, model)
    }
    await Promise.all(
      foreignLocals.map(async (model) => {
        model.communityName = model.communityUuid
          ? await lookups.communityName(model.communityUuid)
          : null
      }),
    )

    const people: { row: ContactRow; model: User }[] = []
    /** Contacts known only from their bookings: members of another community. */
    const remoteUsers: User[] = []
    for (const row of page.contacts) {
      const model = await this.userForContact(row, localUsers, lookups, logger)
      if (!model) {
        continue
      }
      if (!model.communityUuid) {
        // Should be unreachable: a member with a `users` row carries a uuid (NOT NULL since
        // migration 0134), and a booking with another community always records theirs -- a
        // community without one is unverified and cannot send or receive. Kept as a guard
        // because `User.communityUuid` is non-null: one broken row would otherwise null the
        // WHOLE answer, and one unnameable contact must not cost the member their list.
        logger.warn(`contact ${row.gradidoId} has no community uuid, left out of the list`)
        continue
      }
      if (row.linkedUserId === null) {
        remoteUsers.push(model)
      }
      people.push({ row, model })
    }

    // The members of other communities on this page, with the date their community last
    // reported for their picture (AS-019) -- one query for the page, as the booking list does.
    // ⚠️ After the local dates above, which leave a stored foreign row at null.
    //
    // The line under each name (E-083) in the same wave, and only where it is asked for: two
    // queries for the page then -- the latest messages and the latest bookings --, none for a
    // document that does not ask. The bookings only where the member lets transfers stand in
    // their conversations (`transfersInChat`).
    //
    // The transfers the member received and has not seen (Chat E-086), in the same wave and only
    // where the document asks what is unread: one query, by the member's own bookings above the
    // start of the counting.
    const asked = extractGraphQLFieldPaths(info)
    const [, previews, transfers] = await Promise.all([
      fillForeignMemberAvatarDates([...foreignLocals, ...remoteUsers]),
      asked.has('contacts.chatPreview')
        ? contactChatPreviews(
            user.id,
            member,
            people.map(({ row }) => row),
            user.transfersInChat !== false,
          )
        : Promise.resolve(people.map(() => null)),
      asked.has('contacts.unreadChatMessages') || asked.has('contacts.chatPreview')
        ? unreadTransfersOfUser(user)
        : Promise.resolve(new Map<string, UnreadReceivedTransfers>()),
    ])

    const contacts = people.map(({ row, model }, index) => {
      const transfersUnread = transfers.get(
        transferPersonKey({ communityUuid: model.communityUuid, gradidoId: model.gradidoID }),
      )
      const preview = previews[index]
      if (preview) {
        // Whether the line shows what waits: a message of theirs while one waits -- the latest
        // message of theirs is then above the pointer --, or their transfer, the latest booking
        // with them, while it is one not seen.
        preview.unread =
          !preview.mine &&
          (preview.amount === null
            ? row.unreadChatMessages > 0
            : transfersUnread !== undefined && transfersUnread.latestId === row.lastBookingId)
      }
      return new Contact(
        model,
        row.firstAt,
        row.lastAt,
        row.bookings,
        favorites.has(favoriteKey(model.communityUuid, model.gradidoID)),
        isSameCommunity(model.communityUuid, home.communityUuid),
        row.origin,
        // Their messages and their transfers the member has not seen, as one count: the dot at
        // the person says that something of theirs waits (Chat E-086).
        row.unreadChatMessages + (transfersUnread?.count ?? 0),
        row.lastChatMessageAt,
        preview,
      )
    })
    return new ContactList(contacts, page.count)
  }

  private async userForContact(
    row: ContactRow,
    localUsers: Map<number, User>,
    lookups: CounterpartyLookups,
    logger: ReturnType<typeof createLogger>,
  ): Promise<User | null> {
    if (row.linkedUserId !== null) {
      const model = localUsers.get(row.linkedUserId)
      if (!model) {
        // A users row that the join found a moment ago cannot be gone; log, skip, carry on.
        logger.warn(`contact with linked user ${row.linkedUserId} vanished between two reads`)
        return null
      }
      return model
    }
    return remoteUserFromBooking(
      {
        linkedUserCommunityUuid: row.communityUuid,
        linkedUserGradidoID: row.gradidoId,
        // Already null when the stored name cannot be an alias (dbSelectContactsByUserId);
        // the helper's own guard is the second lock.
        linkedUserName: row.alias,
      },
      logger,
      `contact ${row.communityUuid}/${row.gradidoId}`,
      lookups,
    )
  }

  /**
   * Everybody the caller is in contact with, as pairs and nothing else -- for whoever has to
   * tell of MANY members at once which of them is a contact. That is the admin interface: a
   * moderator who is in contact with a member finds, behind their name in a list of members,
   * the way into the conversation with them (MemberWalletLink).
   *
   * `contactList` cannot answer that in one go. It answers about one member (`ref`) or builds
   * whole contacts for a page -- users, pictures, community names --, and a list of
   * twenty-five members would ask it twenty-five times. The view behind it is read whole
   * either way (dbSelectContactsByUserId groups everything and narrows in memory), so this
   * reads it once and hands out what it is asked for here: who.
   *
   * ⛔ The SAME view, so the same people: who is named here is who `contactList` answers
   * about when it is asked by the pair -- and that is the question the wallet puts before it
   * opens a conversation from an address (`/contacts?with=…`). A second rule here would draw
   * a way into a conversation the wallet then does not open.
   *
   * The caller's own contacts, under the right their contact list has. A row without a
   * community uuid is left out: half a pair names nobody, and `contactList` asked by a pair
   * finds no such row either.
   */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Query(() => [MemberRef])
  async contactRefs(@Ctx() context: Context): Promise<MemberRef[]> {
    const user = getUserLegacy(context)
    const { contacts } = await dbSelectContactsByUserId(user.id, {
      member: { communityUuid: user.communityUuid, gradidoId: user.gradidoID },
      // Everybody: the view pages in memory, and this asks for no page.
      limit: Number.MAX_SAFE_INTEGER,
      offset: 0,
    })
    return contacts.flatMap((row) =>
      row.communityUuid ? [new MemberRef(row.communityUuid, row.gradidoId)] : [],
    )
  }

  /**
   * The caller's hearts, as pairs -- small enough to be fetched once per session and held
   * beside the booking list, which is why `transactionList` needs no field for it.
   */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Query(() => [MemberRef])
  async favoriteList(@Ctx() context: Context): Promise<MemberRef[]> {
    const user = getUser(context)
    const rows = await dbSelectFavoritesByUserId(user.id)
    return rows.map((row) => new MemberRef(row.favoriteCommunityUuid, row.favoriteGradidoId))
  }

  /**
   * Gives the heart. Twice is the same heart, not an error (a double tap on a phone).
   *
   * Not checked against the contact list on purpose. A heart on somebody who is not on it
   * is a row nobody ever sees: the list is a view over the bookings and the referral trace,
   * and the favourites in it are the contacts that carry a heart. Private and silent either
   * way; the person marked is never told.
   *
   * ⚠️ This used to say "no booking" and "built from bookings", which stopped being true
   * when the trace became the second source (KF-012): a member with no booking at all can
   * now be on the list and be given a heart that shows. The rule here did not change, the
   * reason for it did -- and a sentence that names a condition the code no longer has is
   * worse than none, because the next reader stops looking.
   */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Mutation(() => Boolean)
  async addFavorite(
    @Arg('ref', () => MemberAvatarRefInput) ref: MemberAvatarRefInput,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const user = getUserLegacy(context)
    const member = memberRefOf(ref)
    const communityUuid = await resolveCommunityUuid(member.communityUuid)
    if (member.gradidoID.equals(user.gradidoID)) {
      throw new LogError('A member cannot be their own favorite', user.id)
    }
    await dbInsertFavorite({
      userId: user.id,
      favoriteCommunityUuid: communityUuid,
      favoriteGradidoId: member.gradidoID,
    })
    return true
  }

  /** Takes the heart away. `false` when there was none -- two taps, one row, no error. */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Mutation(() => Boolean)
  async removeFavorite(
    @Arg('ref', () => MemberAvatarRefInput) ref: MemberAvatarRefInput,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const user = getUser(context)
    const member = memberRefOf(ref)
    const result = await dbDeleteFavorite(user.id, {
      communityUuid: await resolveCommunityUuid(member.communityUuid),
      gradidoId: member.gradidoID,
    })
    return result.success
  }
}
