import { gql } from 'graphql-tag'

export const verifyLogin = gql`
  query {
    verifyLogin {
      firstName
      lastName
      language
      creationAllowed
      firstCreationStatus
      klickTipp {
        newsletterState
      }
      role
    }
  }
`
export const authenticateGmsUserSearch = gql`
  query {
    authenticateGmsUserSearch {
      url
      token
    }
  }
`

export const gmsDashboardUrl = gql`
  query {
    gmsDashboardUrl
  }
`

export const mapMemberCount = gql`
  query {
    mapMemberCount
  }
`

export const userLocationQuery = gql`
  query {
    userLocation {
      userLocation
      communityLocation
    }
  }
`

export const queryOptIn = gql`
  query ($optIn: String!) {
    queryOptIn(optIn: $optIn)
  }
`

export const pendingEmailChange = gql`
  query {
    pendingEmailChange {
      email
      requestedAt
      resendAllowedAt
    }
  }
`

export const adminEmailStatus = gql`
  query ($userId: Int!) {
    adminEmailStatus(userId: $userId) {
      gdtEmail
      currentConfirmed
      pendingEmail
      pendingSince
    }
  }
`

export const aliasStatus = gql`
  query {
    aliasStatus {
      changesLeft
      nextChangeAt
      ownAliases
      aliasSettled
    }
  }
`

export const checkUsername = gql`
  query ($username: String!) {
    checkUsername(username: $username)
  }
`

// ⚠️ Kept field-for-field in step with the wallet's `transactionFields` fragment
// (frontend/src/graphql/transactions.graphql), and with its arguments. The wallet's own
// document is validated against the schema by documents.test.ts; this one is the copy the
// resolver tests EXECUTE, so a field or argument the wallet sends and this one does not is
// a path those tests never exercise.
export const transactionsQuery = gql`
  query (
    $currentPage: Int = 1
    $pageSize: Int = 25
    $order: Order = DESC
    $counterparty: MemberAvatarRefInput = null
  ) {
    transactionList(
      currentPage: $currentPage
      pageSize: $pageSize
      order: $order
      counterparty: $counterparty
    ) {
      balance {
        balance
        balanceGDT
        count
        linkCount
        openLinkCount
      }
      transactions {
        id
        typeId
        amount
        balance
        previousBalance
        balanceDate
        memo
        linkedUser {
          communityUuid
          communityName
          gradidoID
          alias
          avatarColorIndex
          avatarUpdatedAt
        }
        decay {
          decay
          start
          end
          duration
        }
        linkId
        viaThankYouCard
        thankYouCardLabel
        greeting {
          motif
          line
          hasPicture
        }
        picture {
          motif
          hasPicture
        }
      }
    }
  }
`

export const sendResetPasswordEmail = gql`
  query ($email: String!) {
    sendResetPasswordEmail(email: $email)
  }
`

export const searchUsers = gql`
  query (
    $query: String!
    $filters: SearchUsersFilters
    $currentPage: Int = 1
    $pageSize: Int = 25
    $order: Order = ASC
  ) {
    searchUsers(
      query: $query
      filters: $filters
      currentPage: $currentPage
      pageSize: $pageSize
      order: $order
    ) {
      userCount
      userList {
        userId
        firstName
        lastName
        alias
        email
        creation
        emailChecked
        emailConfirmationSend
        deletedAt
        role
        creationAllowed
        gradidoID
        communityUuid
        findableOnMap
      }
    }
  }
`

export const searchForeignUsers = gql`
  query ($query: String!, $currentPage: Int = 1, $pageSize: Int = 25, $order: Order = DESC) {
    searchForeignUsers(
      query: $query
      currentPage: $currentPage
      pageSize: $pageSize
      order: $order
    ) {
      userCount
      userList {
        userId
        gradidoID
        communityUuid
        communityName
        alias
        firstName
        lastName
        createdAt
        deletedAt
      }
    }
  }
`

export const searchUsersCounts = gql`
  query ($query: String!) {
    searchUsersCounts(query: $query) {
      all
      activated
      unconfirmed
      deleted
      foreign
    }
  }
`

export const listGDTEntriesQuery = gql`
  query ($currentPage: Int!, $pageSize: Int!) {
    listGDTEntries(currentPage: $currentPage, pageSize: $pageSize) {
      count
      gdtEntries {
        id
        amount
        date
        comment
        gdtEntryType
        factor
        gdt
      }
      gdtSum
    }
  }
`

export const reachableCommunities = gql`
  query { 
    reachableCommunities {
      foreign
      uuid
      name
      description
      url
    }
  }
`

export const getHomeCommunityQuery = gql`
  query {
    homeCommunity {
      id
      foreign
      name
      description
      url
      creationDate
      uuid
      authenticatedAt
    }
  }
`

export const allCommunities = gql`
  query ($currentPage: Int, $pageSize: Int) {
    allCommunities(currentPage: $currentPage, pageSize: $pageSize) {
      count
      communities {
        foreign
        url
        publicKey
        uuid
        authenticatedAt
        verifiedAt
        name
        description
        gmsApiKey
        creationDate
        createdAt
        updatedAt
      }
    }
  }
`

export const queryTransactionLink = gql`
  query ($code: String!) {
    queryTransactionLink(code: $code) {
      amount
      memo
      createdAt
      validUntil
      user {
        firstName
      }
    }
  }
`

export const listContributions = gql`
  query ($pagination: Paginated!) {
    listContributions(pagination: $pagination) {
      contributionCount
      contributionList {
        id
        amount
        memo
        contributionDate
        contributionStatus
        messagesCount
        createdAt
        confirmedAt
        confirmedBy
        deniedAt
        deniedBy
        updatedBy
        updatedAt
        deletedAt
        moderatorId
        messages {
          id
          userAlias
          userGradidoID
          userCommunityUuid
          userAvatarUpdatedAt
        }
      }
    }
  }
`

export const listAllContributions = gql`
query ($pagination: Paginated!) {
  listAllContributions(pagination: $pagination) {
  	contributionCount
    contributionList {
      id
      user {
        firstName
        lastName
      }
      amount
      memo
      createdAt
      confirmedAt
      confirmedBy
      contributionDate
      contributionStatus
      messagesCount
      deniedAt
      deniedBy
    }
	}
}
`
// from admin interface

export const contributionById = gql`
  query ($id: Int!) {
    contribution(id: $id) {
      id
      user {
        gradidoID
        emailContact {
          email
        }
      }
    }
  }
`

// The list without any relation: what adminListContributions asks its query for when the
// page wants no member and no messages.
export const adminListContributionIds = gql`
  query {
    adminListContributions {
      contributionCount
      contributionList {
        id
      }
    }
  }
`

export const adminListContributions = gql`
  query ($filter: SearchContributionsFilterArgs, $paginated: Paginated) {
    adminListContributions(filter: $filter, paginated: $paginated) {
      contributionCount
      contributionList {
        id
        user {
          emailContact {
            email
          }
          firstName
          lastName
          gradidoID
          communityUuid
          avatarUpdatedAt
        }
        amount
        memo
        createdAt
        confirmedAt
        confirmedBy
        contributionDate
        contributionStatus
        messagesCount
        deniedAt
        deniedBy
        creationGroups {
          id
          tag
          name
        }
      }
    }
  }
`

// The member of each row as the pin under a contribution reads them: whether they stand on
// the map, with the position next to it -- the admin's own document asks for the first alone.
export const adminListContributionsMemberOnMap = gql`
  query ($paginated: Paginated) {
    adminListContributions(paginated: $paginated) {
      contributionList {
        user {
          gradidoID
          findableOnMap
          userLocation
        }
      }
    }
  }
`

// A thank-you greeting as whoever holds the link reads it, and as its sender finds it again
// in their own list.
export const queryThankYouGreeting = gql`
  query ($code: String!) {
    queryTransactionLink(code: $code) {
      ... on TransactionLink {
        id
        memo
        deletedAt
        greeting {
          motif
          line
          recipientName
        }
        senderAvatar
      }
    }
  }
`

export const listTransactionLinks = gql`
  query ($currentPage: Int = 1, $pageSize: Int = 5) {
    listTransactionLinks(currentPage: $currentPage, pageSize: $pageSize) {
      links {
        id
        code
        memo
        greeting {
          motif
          line
          recipientName
        }
      }
    }
  }
`

export const listTransactionLinksAdmin = gql`
  query (
    $userId: Int!
    $filters: TransactionLinkFilters
    $currentPage: Int = 1
    $pageSize: Int = 5
  ) {
    listTransactionLinksAdmin(
      userId: $userId
      filters: $filters
      currentPage: $currentPage
      pageSize: $pageSize
    ) {
      count
      links {
        id
        amount
        holdAvailableAmount
        memo
        code
        createdAt
        validUntil
        redeemedAt
        deletedAt
      }
    }
  }
`

export const listContributionLinks = gql`
  query ($pageSize: Int = 25, $currentPage: Int = 1, $order: Order) {
    listContributionLinks(pageSize: $pageSize, currentPage: $currentPage, order: $order) {
      links {
        id
        amount
        name
        memo
        code
        link
        createdAt
        validFrom
        validTo
        maxAmountPerMonth
        cycle
        maxPerCycle
      }
      count
    }
  }
`

export const searchAdminUsers = gql`
  query {
    searchAdminUsers {
      userCount
      userList {
        alias
        role
        visibleCreationGroups
        seesAllCreationGroups
        seesUntagged
      }
    }
  }
`

export const listContributionMessages = gql`
  query ($contributionId: Int!, $pageSize: Int = 25, $currentPage: Int = 1, $order: Order = ASC) {
    listContributionMessages(
      contributionId: $contributionId
      pageSize: $pageSize
      currentPage: $currentPage
      order: $order
    ) {
      count
      messages {
        id
        message
        createdAt
        updatedAt
        type
        userAlias
        userAvatarColorIndex
        userId
        userGradidoID
        userCommunityUuid
        userAvatarUpdatedAt
      }
    }
  }
`

export const adminListContributionMessages = gql`
  query ($contributionId: Int!, $pageSize: Int = 25, $currentPage: Int = 1, $order: Order = ASC) {
    adminListContributionMessages(
      contributionId: $contributionId
      pageSize: $pageSize
      currentPage: $currentPage
      order: $order
    ) {
      count
      messages {
        id
        message
        createdAt
        updatedAt
        type
        userAlias
        userAvatarColorIndex
        userId
      }
    }
  }
`

// Written out exactly as frontend/src/graphql/queries.js sends it. The input type name
// and the argument name are produced by type-graphql from class names on this side and
// typed by hand on the other, and nothing links the two -- so a rename here would leave
// the wallet sending a document the schema rejects, at runtime, with nothing red before.
// This document is that link: it goes through the real schema on every backend test run.
export const memberAvatars = gql`
  query ($refs: [MemberAvatarRefInput!]!) {
    memberAvatars(refs: $refs) {
      gradidoID
      communityUuid
      avatar
      avatarUpdatedAt
    }
  }
`

// One member, one click, the 512 crop. Through the real schema for the same reason as the
// batched reader above: the input type name and the argument name come out of type-graphql
// and are typed by hand in the wallet, with nothing linking the two.
export const memberAvatarFull = gql`
  query ($ref: MemberAvatarRefInput!) {
    memberAvatarFull(ref: $ref)
  }
`

export const user = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      firstName
      lastName
      foreign
      communityUuid
      gradidoID
      alias
    }
  }
`

export const listMatchingEntries = gql`
  query {
    listMatchingEntries {
      uuid
      matchingType
      summary
      details
      remote
      active
      exactSentence
    }
  }
`

export const eventMatchingArrival = gql`
  query {
    eventMatchingArrival
  }
`

// Whether each entry has its words, on its own: the list above is asserted on whole elsewhere.
export const listMatchingEntriesKeyed = gql`
  query {
    listMatchingEntries {
      uuid
      keyed
    }
  }
`

// Two narrow queries for the aboutMe field resolver: the shared `user` and
// `verifyLogin` queries are asserted on elsewhere, so this asks for the field on its
// own rather than widening them.
export const verifyLoginAboutMe = gql`
  query {
    verifyLogin {
      gradidoID
      aboutMe
    }
  }
`

// Same reasoning: the avatar rides along on verifyLogin, and asking for it on its own
// leaves the widely asserted queries untouched.
export const verifyLoginAvatar = gql`
  query {
    verifyLogin {
      gradidoID
      avatar
    }
  }
`

// Own view only, and it takes no argument -- there is nobody to ask about but oneself.
export const avatarFull = gql`
  query {
    avatarFull
  }
`

export const userAvatar = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      avatar
    }
  }
`

// Same reasoning for the address: asked for on its own, for the emailContact guard.
export const verifyLoginEmailContact = gql`
  query {
    verifyLogin {
      gradidoID
      emailContact {
        email
      }
    }
  }
`

export const userEmailContact = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      emailContact {
        email
      }
    }
  }
`

export const userAboutMe = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      aboutMe
    }
  }
`

// The switch for the transfers in the conversations, asked for on its own like aboutMe: the
// member's own view, and the `user` query that hands out anybody by alias.
export const verifyLoginTransfersInChat = gql`
  query {
    verifyLogin {
      gradidoID
      transfersInChat
    }
  }
`

// Whether the windows of the first logins are due, as the sign-in carries it: the member's own
// view, and the `user` query that finds anybody, where all three are withheld.
export const verifyLoginFirstLoginWindows = gql`
  query {
    verifyLogin {
      gradidoID
      aliasSettled
      eventMatchingArrival
      firstCreationEligible
    }
  }
`

export const userFirstLoginWindows = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      aliasSettled
      eventMatchingArrival
      firstCreationEligible
    }
  }
`

export const userTransfersInChat = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      transfersInChat
    }
  }
`

// The place a member has pinned for the member search, asked for on its own like aboutMe: the
// member's own view, the `user` query that finds anybody for a member who is logged in -- and
// the link query, which names the member who made a link and the one who took it to whoever
// holds its code.
export const verifyLoginUserLocation = gql`
  query {
    verifyLogin {
      gradidoID
      userLocation
    }
  }
`

export const userUserLocation = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      userLocation
    }
  }
`

export const queryTransactionLinkUserLocation = gql`
  query ($code: String!) {
    queryTransactionLink(code: $code) {
      ... on TransactionLink {
        senderUser {
          gradidoID
          userLocation
        }
        redeemedBy {
          gradidoID
          userLocation
        }
      }
    }
  }
`

// Whether a member stands on the map of the member search, asked for over the same three ways
// as the position above -- and with the position next to it wherever somebody else is asked
// about: the moderation is told the yes or no, never the place.
export const verifyLoginFindableOnMap = gql`
  query {
    verifyLogin {
      gradidoID
      findableOnMap
    }
  }
`

export const userFindableOnMap = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      findableOnMap
      userLocation
    }
  }
`

export const queryTransactionLinkFindableOnMap = gql`
  query ($code: String!) {
    queryTransactionLink(code: $code) {
      ... on TransactionLink {
        senderUser {
          gradidoID
          findableOnMap
        }
        redeemedBy {
          gradidoID
          findableOnMap
        }
      }
    }
  }
`

// Seven settings a member decides about their own account, asked for over the same three
// ways as the position above.
export const verifyLoginOwnSettings = gql`
  query {
    verifyLogin {
      gradidoID
      hideAmountGDD
      hideAmountGDT
      gmsAllowed
      humhubAllowed
      gmsPublishLocation
      gmsPublishName
      humhubPublishName
    }
  }
`

export const userOwnSettings = gql`
  query ($identifier: String!, $communityIdentifier: String!) {
    user(identifier: $identifier, communityIdentifier: $communityIdentifier) {
      gradidoID
      hideAmountGDD
      hideAmountGDT
      gmsAllowed
      humhubAllowed
      gmsPublishLocation
      gmsPublishName
      humhubPublishName
    }
  }
`

export const queryTransactionLinkOwnSettings = gql`
  query ($code: String!) {
    queryTransactionLink(code: $code) {
      ... on TransactionLink {
        senderUser {
          gradidoID
          hideAmountGDD
          hideAmountGDT
          gmsAllowed
          humhubAllowed
          gmsPublishLocation
          gmsPublishName
          humhubPublishName
        }
      }
    }
  }
`

export const thankYouCardPaymentTarget = gql`
  query ($code: String!) {
    thankYouCardPaymentTarget(code: $code) {
      status
      cardLabel
    }
  }
`

export const creaSettings = gql`
  query {
    creaSettings {
      model
      effort
      defaultModel
      fastMode
      matchingKeyingActive
      firstCreationSigner {
        userId
        firstName
        alias
        role
        eligible
        reason
      }
    }
  }
`

export const openCreations = gql`
  query {
    openCreations {
      month
      year
      amount
    }
  }
`

export const firstCreationStatus = gql`
  query {
    firstCreationStatus {
      state
      eligible
      message
      entries {
        memo
        confirmed
        status
      }
      skippedBefore
      referrerAlias
      functionTestsEnabled
      testRunsLeft
      isFirstCreationSigner
    }
  }
`

export const showFriends = gql`
  query {
    showFriends {
      referrerAlias
      latestArrival {
        gradidoID
        alias
        avatarColorIndex
        avatarUpdatedAt
        createdAt
        first
      }
    }
  }
`

export const guarantorCode = gql`
  query {
    guarantorCode {
      code
      alias
      expiresAt
      remainingMs
      unconfirmedGuests {
        firstName
        lastName
        alias
        createdAt
      }
    }
  }
`

export const contactList = gql`
  query (
    $currentPage: Int = 1
    $pageSize: Int = 25
    $search: String
    $ref: MemberAvatarRefInput
  ) {
    contactList(currentPage: $currentPage, pageSize: $pageSize, search: $search, ref: $ref) {
      count
      contacts {
        user {
          gradidoID
          communityUuid
          communityName
          alias
          firstName
          lastName
          avatarUpdatedAt
        }
        firstAt
        lastAt
        bookings
        favorite
        homeCommunity
        origin
        unreadChatMessages
        lastChatMessageAt
        chatPreview {
          mine
          excerpt
          hasImage
          amount
          unread
          senderUser {
            gradidoID
          }
        }
      }
    }
  }
`

export const chatMessagesWithMember = gql`
  query ($ref: MemberAvatarRefInput!, $before: Int, $limit: Int) {
    chatMessagesWithMember(ref: $ref, before: $before, limit: $limit) {
      hasMore
      mutedByMe
      partnerReadUpTo
      messages {
        id
        messageUuid
        conversationId
        sender {
          communityUuid
          gradidoID
        }
        mine
        subject
        body
        createdAt
        deliveryState
        notify
        mailState
        images {
          imageUuid
          width
          height
        }
      }
    }
  }
`

export const newChatMessagesSince = gql`
  query ($afterId: Int, $limit: Int) {
    newChatMessagesSince(afterId: $afterId, limit: $limit) {
      latestId
      unreadConversations
      hasMore
      messages {
        id
        messageUuid
        conversationId
        sender {
          communityUuid
          gradidoID
        }
        mine
        subject
        body
        createdAt
        deliveryState
        notify
        mailState
        images {
          imageUuid
          width
          height
        }
      }
    }
  }
`

/** The beat with how far the members named in `readBy` have read (Chat E-093). */
export const newChatMessagesAndReadSince = gql`
  query ($afterId: Int, $readBy: [MemberAvatarRefInput!]) {
    newChatMessagesSince(afterId: $afterId, readBy: $readBy) {
      latestId
      readUpTo
    }
  }
`

/** The beat with the changed messages beside the new ones (E-060). */
export const newChatMessagesAndEditsSince = gql`
  query ($afterId: Int, $limit: Int, $editedCursor: String) {
    newChatMessagesSince(afterId: $afterId, limit: $limit, editedCursor: $editedCursor) {
      latestId
      messages {
        id
        body
        editedAt
      }
      edited {
        id
        messageUuid
        mine
        body
        editedAt
      }
      editedCursor
    }
  }
`

/** The beat with the messages whose reactions changed beside the new ones (migration 0158). */
export const newChatMessagesAndReactionsSince = gql`
  query ($afterId: Int, $limit: Int, $reactedCursor: String) {
    newChatMessagesSince(afterId: $afterId, limit: $limit, reactedCursor: $reactedCursor) {
      latestId
      unreadConversations
      messages {
        id
        body
        reactedAt
        reactions {
          emoji
          count
          mine
        }
      }
      reacted {
        id
        messageUuid
        mine
        body
        reactedAt
        reactions {
          emoji
          count
          mine
        }
      }
      reactedCursor
    }
  }
`

/** A thread of two with the reactions under its messages (migration 0158). */
export const chatMessagesWithMemberAndReactions = gql`
  query ($ref: MemberAvatarRefInput!) {
    chatMessagesWithMember(ref: $ref) {
      messages {
        messageUuid
        body
        reactedAt
        reactions {
          emoji
          count
          mine
        }
      }
    }
  }
`

/** The fields of a chat group as the wallet reads them (P5). */
const chatGroupFields = `
  groupUuid
  conversationId
  title
  communityName
  createdBy {
    gradidoID
    alias
  }
  createdAt
  role
  joinedAt
  mutedByMe
  countsInMenu
  memberCount
  unreadMessages
  lastMessageAt
  chatPreview {
    mine
    excerpt
    hasImage
    amount
    senderUser {
      gradidoID
      alias
    }
  }
`

export const chatGroups = gql`
  query {
    chatGroups {
      ${chatGroupFields}
    }
  }
`

export const chatGroupMembers = gql`
  query ($groupUuid: String!) {
    chatGroupMembers(groupUuid: $groupUuid) {
      user {
        communityUuid
        gradidoID
        alias
        firstName
        lastName
        communityName
        avatarColorIndex
        avatarUpdatedAt
        deletedAt
      }
      role
      joinedAt
    }
  }
`

export const chatGroupMessages = gql`
  query ($groupUuid: String!, $before: Int, $limit: Int) {
    chatGroupMessages(groupUuid: $groupUuid, before: $before, limit: $limit) {
      hasMore
      mutedByMe
      partnerReadUpTo
      messages {
        id
        messageUuid
        conversationId
        groupUuid
        sender {
          communityUuid
          gradidoID
        }
        senderUser {
          gradidoID
          alias
          firstName
          deletedAt
        }
        mine
        subject
        body
        createdAt
        deliveryState
        notify
        mailState
        announcement
        images {
          imageUuid
          width
          height
        }
      }
    }
  }
`

export const chatMessageImage = gql`
  query ($imageUuid: String!) {
    chatMessageImage(imageUuid: $imageUuid)
  }
`

export const chatVideoRoom = gql`
  query ($serverId: Int) {
    chatVideoRoom(serverId: $serverId) {
      url
      host
      operator
    }
  }
`

export const chatVideoServerChoices = gql`
  query {
    chatVideoServerChoices {
      id
      host
      operator
    }
  }
`

export const chatVideoServers = gql`
  query {
    chatVideoServers {
      id
      baseUrl
      host
      operator
      roomPrefix
      note
      active
      createdAt
      updatedAt
      check {
        ok
        reason
        checkedAt
        latencyMs
        picks
      }
    }
  }
`

export const userNote = gql`
  query ($about: UserNoteSubjectInput!) {
    userNote(about: $about)
  }
`

export const userRemark = gql`
  query ($userId: Int!) {
    userRemark(userId: $userId) {
      remark
      updatedAt
      updatedByName
    }
  }
`

export const keptPictures = gql`
  query {
    keptPictures {
      communityUuid
      gradidoID
      picture
    }
  }
`

export const keptPicturePairs = gql`
  query {
    keptPicturePairs {
      communityUuid
      gradidoID
    }
  }
`

export const keptPictureFull = gql`
  query ($ref: MemberAvatarRefInput!) {
    keptPictureFull(ref: $ref)
  }
`

export const userNotes = gql`
  query {
    userNotes {
      communityUuid
      gradidoID
      groupUuid
      note
    }
  }
`

export const favoriteList = gql`
  query {
    favoriteList {
      communityUuid
      gradidoID
    }
  }
`

export const contactRefs = gql`
  query {
    contactRefs {
      communityUuid
      gradidoID
    }
  }
`

export const communityFiguresQuery = gql`
  query ($since: DateTime!) {
    communityFigures(since: $since) {
      since
      rows {
        key
        since
        week
        total
      }
    }
  }
`

export const communityFigureSeriesQuery = gql`
  query ($since: DateTime!) {
    communityFigureSeries(since: $since) {
      since
      weeks
      rows {
        key
        counts
      }
    }
  }
`

export const totalGradidoQuery = gql`
  query {
    communityStatistics {
      totalGradidoCreated
      totalGradidoDecayed
    }
  }
`

export const dynamicStatisticsQuery = gql`
  query {
    communityStatistics {
      dynamicStatisticsFields {
        activeUsers
        totalGradidoAvailable
        totalGradidoUnbookedDecayed
      }
    }
  }
`
