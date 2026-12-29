import { gql } from 'graphql-tag'

export const subscribeNewsletter = gql`
  mutation {
    subscribeNewsletter
  }
`

export const unsubscribeNewsletter = gql`
  mutation {
    unsubscribeNewsletter
  }
`

export const setPassword = gql`
  mutation ($code: String!, $password: String!) {
    setPassword(code: $code, password: $password)
  }
`

export const forgotPassword = gql`
  mutation ($email: String!) {
    forgotPassword(email: $email)
  }
`

export const requestEmailChange = gql`
  mutation ($email: String!, $password: String!) {
    requestEmailChange(email: $email, password: $password) {
      email
      requestedAt
      resendAllowedAt
    }
  }
`

export const confirmEmailChange = gql`
  mutation ($code: String!) {
    confirmEmailChange(code: $code)
  }
`

export const confirmEmail = gql`
  mutation ($code: String!) {
    confirmEmail(code: $code)
  }
`

export const resendConfirmationEmail = gql`
  mutation {
    resendConfirmationEmail
  }
`

export const revokeEmailChange = gql`
  mutation ($vetoCode: String!) {
    revokeEmailChange(vetoCode: $vetoCode)
  }
`

export const cancelEmailChange = gql`
  mutation {
    cancelEmailChange
  }
`

export const resendEmailChange = gql`
  mutation {
    resendEmailChange {
      email
      requestedAt
      resendAllowedAt
    }
  }
`

export const adminReplaceUnconfirmedEmail = gql`
  mutation ($userId: Int!, $email: String!) {
    adminReplaceUnconfirmedEmail(userId: $userId, email: $email)
  }
`

export const adoptAlias = gql`
  mutation {
    adoptAlias
  }
`

export const updateUserInfos = gql`
  mutation (
    $firstName: String
    $lastName: String
    $alias: String
    $password: String
    $passwordNew: String
    $locale: String
    $hideAmountGDD: Boolean
    $hideAmountGDT: Boolean
    $gmsAllowed: Boolean
    $avatarVisibleToMembers: Boolean
    $transfersInChat: Boolean
    $gmsPublishName: PublishNameType
    $gmsLocation: Location
    $gmsPublishLocation: GmsPublishLocationType
    $aboutMe: String
  ) {
    updateUserInfos(
      firstName: $firstName
      lastName: $lastName
      alias: $alias
      password: $password
      passwordNew: $passwordNew
      language: $locale
      hideAmountGDD: $hideAmountGDD
      hideAmountGDT: $hideAmountGDT
      gmsAllowed: $gmsAllowed
      avatarVisibleToMembers: $avatarVisibleToMembers
      transfersInChat: $transfersInChat
      gmsPublishName: $gmsPublishName
      gmsLocation: $gmsLocation
      gmsPublishLocation: $gmsPublishLocation
      aboutMe: $aboutMe
    )
  }
`

export const createUser = gql`
  mutation (
    $alias: String
    $firstName: String!
    $lastName: String!
    $email: String!
    $language: String!
    $redeemCode: String
    $project: String
    $referrerAlias: String
    $guarantorCode: String
    $password: String
    $eventMatchingEntry: EventMatchingEntryInput
  ) {
    createUser(
      alias: $alias
      email: $email
      firstName: $firstName
      lastName: $lastName
      language: $language
      redeemCode: $redeemCode
      project: $project
      referrerAlias: $referrerAlias
      guarantorCode: $guarantorCode
      password: $password
      eventMatchingEntry: $eventMatchingEntry
    )
  }
`

export const sendActivationEmail = gql`
  mutation ($email: String!) {
    sendActivationEmail(email: $email)
  }
`

/*
export const sendCoins = gql`
  mutation ($identifier: String!, $amount: GradidoUnit!, $memo: String!, $communityIdentifier: String) {
    sendCoins(
      identifier: $identifier
      amount: $amount
      memo: $memo
      communityIdentifier: $communityIdentifier
    )
  }
`
*/
export const sendCoins = gql`
  mutation (
    $recipientCommunityIdentifier: String!
    $recipientIdentifier: String!
    $amount: GradidoUnit!
    $memo: String!
    $motif: String
    $picture: ChatImageInput
    $passOnOf: Int
  ) {
    sendCoins(
      recipientCommunityIdentifier: $recipientCommunityIdentifier
      recipientIdentifier: $recipientIdentifier
      amount: $amount
      memo: $memo
      motif: $motif
      picture: $picture
      passOnOf: $passOnOf
    )
  }
`

// The same document the wallet sends (frontend/src/graphql/mutations.js).
export const sendEmail = gql`
  mutation (
    $recipientCommunityIdentifier: String!
    $recipientIdentifier: String!
    $subject: String!
    $memo: String!
  ) {
    sendEmail(
      recipientCommunityIdentifier: $recipientCommunityIdentifier
      recipientIdentifier: $recipientIdentifier
      subject: $subject
      memo: $memo
    )
  }
`

export const createTransactionLink = gql`
  mutation ($amount: GradidoUnit!, $memo: String!, $greeting: ThankYouGreetingInput) {
    createTransactionLink(amount: $amount, memo: $memo, greeting: $greeting) {
      id
      code
      greeting {
        motif
        line
        recipientName
      }
    }
  }
`

export const deleteTransactionLink = gql`
  mutation ($id: Int!) {
    deleteTransactionLink(id: $id)
  }
`

// from admin interface

export const adminCreateContribution = gql`
  mutation ($email: String!, $amount: GradidoUnit!, $memo: String!, $creationDate: String!) {
    adminCreateContribution(
      email: $email
      amount: $amount
      memo: $memo
      creationDate: $creationDate
    )
  }
`

export const assignContributionCreationGroups = gql`
  mutation ($contributionId: Int!, $creationGroupIds: [Int!]!) {
    assignContributionCreationGroups(contributionId: $contributionId, creationGroupIds: $creationGroupIds)
  }
`

export const confirmContribution = gql`
  mutation ($id: Int!) {
    confirmContribution(id: $id)
  }
`

export const setUserRole = gql`
  mutation ($userId: Int!, $role: RoleNames) {
    setUserRole(userId: $userId, role: $role)
  }
`

export const deleteUser = gql`
  mutation ($userId: Int!) {
    deleteUser(userId: $userId)
  }
`

export const unDeleteUser = gql`
  mutation ($userId: Int!) {
    unDeleteUser(userId: $userId)
  }
`

export const adminUpdateContribution = gql`
  mutation ($id: Int!, $amount: GradidoUnit!, $memo: String!, $creationDate: String!) {
    adminUpdateContribution(id: $id, amount: $amount, memo: $memo, creationDate: $creationDate) {
      amount
      date
      memo
    }
  }
`

export const adminDeleteContribution = gql`
  mutation ($id: Int!) {
    adminDeleteContribution(id: $id)
  }
`

export const createContributionLink = gql`
  mutation (
    $amount: GradidoUnit!
    $name: String!
    $memo: String!
    $cycle: String!
    $validFrom: String
    $validTo: String
    $maxAmountPerMonth: GradidoUnit
    $maxPerCycle: Int! = 1
  ) {
    createContributionLink(
      amount: $amount
      name: $name
      memo: $memo
      cycle: $cycle
      validFrom: $validFrom
      validTo: $validTo
      maxAmountPerMonth: $maxAmountPerMonth
      maxPerCycle: $maxPerCycle
    ) {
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
  }
`

export const updateContributionLink = gql`
  mutation (
    $amount: GradidoUnit!
    $name: String!
    $memo: String!
    $cycle: String!
    $validFrom: String
    $validTo: String
    $maxAmountPerMonth: GradidoUnit
    $maxPerCycle: Int! = 1
    $id: Int!
  ) {
    updateContributionLink(
      amount: $amount
      name: $name
      memo: $memo
      cycle: $cycle
      validFrom: $validFrom
      validTo: $validTo
      maxAmountPerMonth: $maxAmountPerMonth
      maxPerCycle: $maxPerCycle
      id: $id
    ) {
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
  }
`

export const deleteContributionLink = gql`
  mutation ($id: Int!) {
    deleteContributionLink(id: $id)
  }
`

export const createContribution = gql`
  mutation (
    $amount: GradidoUnit!
    $memo: String!
    $contributionDate: String!
    $creationGroupIds: [Int!]
    $fileLink: String
    $image: ChatImageInput
  ) {
    createContribution(
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
      creationGroupIds: $creationGroupIds
      fileLink: $fileLink
      image: $image
    ) {
      id
      amount
      memo
      userId
    }
  }
`

export const updateContribution = gql`
  mutation (
    $contributionId: Int!
    $amount: GradidoUnit!
    $memo: String!
    $contributionDate: String!
    $creationGroupIds: [Int!]
    $fileLink: String
    $image: ChatImageInput
  ) {
    updateContribution(
      contributionId: $contributionId
      amount: $amount
      memo: $memo
      contributionDate: $contributionDate
      creationGroupIds: $creationGroupIds
      fileLink: $fileLink
      image: $image
    ) {
      id
      amount
      memo
    }
  }
`

export const deleteContribution = gql`
  mutation ($id: Int!) {
    deleteContribution(id: $id)
  }
`

export const denyContribution = gql`
  mutation ($id: Int!) {
    denyContribution(id: $id)
  }
`

export const createContributionMessage = gql`
  mutation ($contributionId: Int!, $message: String!, $aiModel: String) {
    createContributionMessage(contributionId: $contributionId, message: $message, aiModel: $aiModel) {
      id
      message
      createdAt
      updatedAt
      type
      userAlias
      userAvatarColorIndex
    }
  }
`

export const adminCreateContributionMessage = gql`
  mutation (
    $contributionId: Int!
    $message: String!
    $messageType: ContributionMessageType
    $resubmissionAt: String
    $aiModel: String
  ) {
    adminCreateContributionMessage(
      contributionId: $contributionId
      message: $message
      messageType: $messageType
      resubmissionAt: $resubmissionAt
      aiModel: $aiModel
    ) {
      id
      message
      createdAt
      updatedAt
      type
      userAlias
      userAvatarColorIndex
    }
  }
`

export const redeemTransactionLink = gql`
  mutation ($code: String!) {
    redeemTransactionLink(code: $code)
  }
`

export const login = gql`
  mutation ($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      gradidoID
      alias
      emailChecked
      firstName
      lastName
      language
      klickTipp {
        newsletterState
      }
      gmsAllowed
      humhubAllowed
      gmsPublishName
      humhubPublishName
      gmsPublishLocation
      userLocation
      role
      hideAmountGDD
      hideAmountGDT
      # Own view only, both of them, and the login can answer them because it names the
      # member it has just authenticated as the owner of the request before it returns.
      # The wallet reads all three off this answer -- see the frontend's queries.test.js.
      avatar
      avatarVisibleToMembers
      creationAllowed
      firstCreationStatus
      transfersInChat
    }
  }
`

export const logout = gql`
  mutation {
    logout
  }
`

export const updateHomeCommunityQuery = gql`
  mutation ($uuid: String!, $gmsApiKey: String!) {
    updateHomeCommunity(uuid: $uuid, gmsApiKey: $gmsApiKey) {
      foreign
      name
      description
      url
      creationDate
      uuid
      authenticatedAt
      gmsApiKey
    }
  }
`

export const updateHomeCommunityLocationQuery = gql`
  mutation ($uuid: String!, $location: Location) {
    updateHomeCommunity(uuid: $uuid, location: $location) {
      uuid
    }
  }
`

export const createMatchingEntry = gql`
  mutation ($input: MatchingEntryInput!) {
    createMatchingEntry(input: $input) {
      uuid
      matchingType
      summary
      details
      remote
      active
    }
  }
`

export const acceptEventMatchingEntry = gql`
  mutation ($eventMatchingEntry: EventMatchingEntryInput!) {
    acceptEventMatchingEntry(input: $eventMatchingEntry) {
      created
      entry {
        uuid
        matchingType
        summary
        details
        remote
        active
        exactSentence
      }
    }
  }
`

export const settleEventMatchingArrival = gql`
  mutation {
    settleEventMatchingArrival
  }
`

export const updateMatchingEntry = gql`
  mutation ($uuid: String!, $input: MatchingEntryInput!) {
    updateMatchingEntry(uuid: $uuid, input: $input) {
      uuid
      matchingType
      summary
      details
      remote
      active
    }
  }
`

export const setMatchingEntryActive = gql`
  mutation ($uuid: String!, $active: Boolean!) {
    setMatchingEntryActive(uuid: $uuid, active: $active) {
      uuid
      active
    }
  }
`

export const setMatchingEntryExactSentence = gql`
  mutation ($uuid: String!, $exactSentence: Boolean!) {
    setMatchingEntryExactSentence(uuid: $uuid, exactSentence: $exactSentence) {
      uuid
      active
      exactSentence
    }
  }
`

export const deleteMatchingEntry = gql`
  mutation ($uuid: String!) {
    deleteMatchingEntry(uuid: $uuid)
  }
`

export const setUserAvatar = gql`
  mutation ($avatarSmall: String!, $avatarFull: String!) {
    setUserAvatar(avatarSmall: $avatarSmall, avatarFull: $avatarFull)
  }
`

export const removeUserAvatar = gql`
  mutation {
    removeUserAvatar
  }
`

// --- the thank you card, from both sides of the counter ---

export const setThankYouCardSettings = gql`
  mutation ($pin: String!, $maxPerPayment: GradidoUnit!, $maxPerDay: GradidoUnit!) {
    setThankYouCardSettings(pin: $pin, maxPerPayment: $maxPerPayment, maxPerDay: $maxPerDay) {
      maxPerPayment
      maxPerDay
    }
  }
`

export const createThankYouCard = gql`
  mutation ($label: String!) {
    createThankYouCard(label: $label) {
      id
      code
      label
    }
  }
`

export const createThankYouCardPayment = gql`
  mutation ($code: String!, $amount: GradidoUnit!, $memo: String!) {
    createThankYouCardPayment(code: $code, amount: $amount, memo: $memo) {
      id
    }
  }
`

export const confirmThankYouCardPayment = gql`
  mutation ($paymentId: Int!, $pin: String!) {
    confirmThankYouCardPayment(paymentId: $paymentId, pin: $pin) {
      status
      attemptsLeft
      payerName
    }
  }
`

// The two halves of the Crea settings page. Both are admin-only: the model applies to
// every moderator at once, and the keying switch decides whether a language model is
// paid per matching entry.
export const setCreaSettings = gql`
  mutation ($input: CreaSettingsInput!) {
    setCreaSettings(input: $input) {
      model
      effort
      defaultModel
      fastMode
      matchingKeyingActive
    }
  }
`

export const setCreaMatchingKeying = gql`
  mutation ($active: Boolean!) {
    setCreaMatchingKeying(active: $active)
  }
`

export const testCreaModel = gql`
  mutation ($input: CreaSettingsInput!) {
    testCreaModel(input: $input) {
      ok
      code
      message
      fastMode
    }
  }
`

export const markChatConversationRead = gql`
  mutation ($ref: MemberAvatarRefInput!, $upToMessageId: Int!) {
    markChatConversationRead(ref: $ref, upToMessageId: $upToMessageId)
  }
`

export const markChatTransfersSeen = gql`
  mutation ($ref: MemberAvatarRefInput!, $upToTransactionId: Int!) {
    markChatTransfersSeen(ref: $ref, upToTransactionId: $upToTransactionId)
  }
`

export const markTransferSeen = gql`
  mutation ($transactionId: Int!) {
    markTransferSeen(transactionId: $transactionId)
  }
`

export const sendChatMessage = gql`
  mutation (
    $ref: MemberAvatarRefInput!
    $body: String!
    $notify: ChatMessageNotify!
    $image: ChatImageInput
    $origin: ChatMessageOrigin
  ) {
    sendChatMessage(ref: $ref, body: $body, notify: $notify, image: $image, origin: $origin) {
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
`

export const setChatConversationMuted = gql`
  mutation ($ref: MemberAvatarRefInput!, $muted: Boolean!) {
    setChatConversationMuted(ref: $ref, muted: $muted)
  }
`

export const setChatConversationCountsInMenu = gql`
  mutation ($ref: MemberAvatarRefInput!, $countsInMenu: Boolean!) {
    setChatConversationCountsInMenu(ref: $ref, countsInMenu: $countsInMenu)
  }
`

export const editChatMessage = gql`
  mutation ($messageUuid: String!, $body: String!) {
    editChatMessage(messageUuid: $messageUuid, body: $body) {
      id
      messageUuid
      conversationId
      mine
      subject
      body
      createdAt
      editedAt
      images {
        imageUuid
        width
        height
      }
    }
  }
`

/** A member's reaction to a chat message, set or taken back (migration 0158). */
export const setChatMessageReaction = gql`
  mutation ($messageUuid: String!, $emoji: String) {
    setChatMessageReaction(messageUuid: $messageUuid, emoji: $emoji) {
      id
      messageUuid
      mine
      body
      editedAt
      reactedAt
      reactions {
        emoji
        count
        mine
      }
    }
  }
`

/** The recipient's reaction to a transfer, set or taken back (migration 0159). */
export const setTransactionReaction = gql`
  mutation ($transactionId: Int!, $emoji: String) {
    setTransactionReaction(transactionId: $transactionId, emoji: $emoji)
  }
`

export const createChatGroup = gql`
  mutation ($title: String!, $members: [MemberAvatarRefInput!]!) {
    createChatGroup(title: $title, members: $members) {
      groupUuid
      conversationId
      title
      communityName
      createdBy {
        gradidoID
        alias
      }
      role
      memberCount
      unreadMessages
      lastMessageAt
      mutedByMe
    }
  }
`

export const sendChatGroupMessage = gql`
  mutation ($groupUuid: String!, $body: String!, $announce: Boolean!, $image: ChatImageInput) {
    sendChatGroupMessage(groupUuid: $groupUuid, body: $body, announce: $announce, image: $image) {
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
      }
      mine
      subject
      body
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
`

export const addChatGroupMembers = gql`
  mutation ($groupUuid: String!, $members: [MemberAvatarRefInput!]!) {
    addChatGroupMembers(groupUuid: $groupUuid, members: $members) {
      groupUuid
      title
      role
      memberCount
    }
  }
`

export const removeChatGroupMember = gql`
  mutation ($groupUuid: String!, $member: MemberAvatarRefInput!) {
    removeChatGroupMember(groupUuid: $groupUuid, member: $member)
  }
`

export const leaveChatGroup = gql`
  mutation ($groupUuid: String!) {
    leaveChatGroup(groupUuid: $groupUuid)
  }
`

export const setChatGroupModerator = gql`
  mutation ($groupUuid: String!, $member: MemberAvatarRefInput!, $moderator: Boolean!) {
    setChatGroupModerator(groupUuid: $groupUuid, member: $member, moderator: $moderator)
  }
`

export const renameChatGroup = gql`
  mutation ($groupUuid: String!, $title: String!) {
    renameChatGroup(groupUuid: $groupUuid, title: $title) {
      groupUuid
      title
      role
      memberCount
    }
  }
`

export const markChatGroupRead = gql`
  mutation ($groupUuid: String!, $upToMessageId: Int!) {
    markChatGroupRead(groupUuid: $groupUuid, upToMessageId: $upToMessageId)
  }
`

export const setChatGroupMuted = gql`
  mutation ($groupUuid: String!, $muted: Boolean!) {
    setChatGroupMuted(groupUuid: $groupUuid, muted: $muted)
  }
`

export const setChatGroupCountsInMenu = gql`
  mutation ($groupUuid: String!, $countsInMenu: Boolean!) {
    setChatGroupCountsInMenu(groupUuid: $groupUuid, countsInMenu: $countsInMenu)
  }
`

export const addFavorite = gql`
  mutation ($ref: MemberAvatarRefInput!) {
    addFavorite(ref: $ref)
  }
`

export const setUserNote = gql`
  mutation ($about: UserNoteSubjectInput!, $note: String!) {
    setUserNote(about: $about, note: $note)
  }
`

export const setKeptPicture = gql`
  mutation ($ref: MemberAvatarRefInput!, $pictureSmall: String!, $pictureFull: String!) {
    setKeptPicture(ref: $ref, pictureSmall: $pictureSmall, pictureFull: $pictureFull)
  }
`

export const removeKeptPicture = gql`
  mutation ($ref: MemberAvatarRefInput!) {
    removeKeptPicture(ref: $ref)
  }
`

export const setUserRemark = gql`
  mutation ($userId: Int!, $remark: String!) {
    setUserRemark(userId: $userId, remark: $remark) {
      remark
      updatedAt
      updatedByName
    }
  }
`

export const removeFavorite = gql`
  mutation ($ref: MemberAvatarRefInput!) {
    removeFavorite(ref: $ref)
  }
`

export const setFirstCreationSigner = gql`
  mutation ($userId: Int) {
    setFirstCreationSigner(userId: $userId) {
      userId
      firstName
      alias
      role
      eligible
      reason
    }
  }
`

export const submitFirstCreation = gql`
  mutation ($entries: [FirstCreationEntryInput!]!) {
    submitFirstCreation(entries: $entries) {
      state
      eligible
      message
      entries {
        memo
        confirmed
        status
      }
      referrerAlias
      functionTestsEnabled
      testRunsLeft
      isFirstCreationSigner
    }
  }
`

export const skipFirstCreation = gql`
  mutation {
    skipFirstCreation
  }
`

export const startFirstCreationTest = gql`
  mutation ($withBooking: Boolean!) {
    startFirstCreationTest(withBooking: $withBooking)
  }
`

export const declareProjectAccount = gql`
  mutation {
    declareProjectAccount
  }
`

export const requestCreationRight = gql`
  mutation {
    requestCreationRight
  }
`

export const setCreationAllowed = gql`
  mutation ($userId: Int!, $allowed: Boolean!) {
    setCreationAllowed(userId: $userId, allowed: $allowed)
  }
`

export const createChatVideoServer = gql`
  mutation ($input: ChatVideoServerInput!) {
    createChatVideoServer(input: $input) {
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

export const updateChatVideoServer = gql`
  mutation ($id: Int!, $input: ChatVideoServerInput!) {
    updateChatVideoServer(id: $id, input: $input) {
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

export const deleteChatVideoServer = gql`
  mutation ($id: Int!) {
    deleteChatVideoServer(id: $id)
  }
`

export const checkChatVideoServersNow = gql`
  mutation {
    checkChatVideoServersNow {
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
