import gql from 'graphql-tag'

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

export const resendEmailChange = gql`
  mutation {
    resendEmailChange {
      email
      requestedAt
      resendAllowedAt
    }
  }
`

export const cancelEmailChange = gql`
  mutation {
    cancelEmailChange
  }
`

export const confirmEmailChange = gql`
  mutation ($code: String!) {
    confirmEmailChange(code: $code)
  }
`

export const revokeEmailChange = gql`
  mutation ($vetoCode: String!) {
    revokeEmailChange(vetoCode: $vetoCode)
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
    $humhubAllowed: Boolean
    $avatarVisibleToMembers: Boolean
    $transfersInChat: Boolean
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
      humhubAllowed: $humhubAllowed
      avatarVisibleToMembers: $avatarVisibleToMembers
      transfersInChat: $transfersInChat
      gmsLocation: $gmsLocation
      gmsPublishLocation: $gmsPublishLocation
      aboutMe: $aboutMe
    )
  }
`

export const createMatchingEntry = gql`
  mutation ($input: MatchingEntryInput!) {
    createMatchingEntry(input: $input) {
      uuid
    }
  }
`

// The entry an event link offers, made at once for a signed-in member (pages/Matching.vue,
// `acceptEventEntry`). The variable is named as createUser's.
export const acceptEventMatchingEntry = gql`
  mutation ($eventMatchingEntry: EventMatchingEntryInput!) {
    acceptEventMatchingEntry(input: $eventMatchingEntry) {
      created
      entry {
        uuid
        summary
      }
    }
  }
`

// The invitation onto the map after an event link is over: it had the screen
// (components/EventMatchingHomeInvitation).
export const settleEventMatchingArrival = gql`
  mutation {
    settleEventMatchingArrival
  }
`

export const updateMatchingEntry = gql`
  mutation ($uuid: String!, $input: MatchingEntryInput!) {
    updateMatchingEntry(uuid: $uuid, input: $input) {
      uuid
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

// The tick at the map (KA-023 point 5). `updatedAt` is the stand the page keeps against a list
// read before the write (MatchingMap).
export const setMatchingEntryExactSentence = gql`
  mutation ($uuid: String!, $exactSentence: Boolean!) {
    setMatchingEntryExactSentence(uuid: $uuid, exactSentence: $exactSentence) {
      uuid
      exactSentence
      updatedAt
    }
  }
`

// The matching of another member of this community to look at: any member's for an administrator,
// and for the support the one of whoever filed a request and ticked it there. Every call leaves an
// event on the server (composables/useMemberMatching).
const memberMatchingFields = gql`
  fragment memberMatchingFields on MemberMatching {
    gradidoID
    alias
    access {
      url
      token
    }
    entries {
      uuid
      matchingType
      summary
      remote
      active
      keyed
      exactSentence
      updatedAt
    }
  }
`
export const adminOpenMemberMatching = gql`
  mutation ($gradidoID: String!) {
    adminOpenMemberMatching(gradidoID: $gradidoID) {
      ...memberMatchingFields
    }
  }
  ${memberMatchingFields}
`
export const supportOpenMemberMatching = gql`
  mutation ($supportTicketId: Int!) {
    supportOpenMemberMatching(supportTicketId: $supportTicketId) {
      ...memberMatchingFields
    }
  }
  ${memberMatchingFields}
`

export const deleteMatchingEntry = gql`
  mutation ($uuid: String!) {
    deleteMatchingEntry(uuid: $uuid)
  }
`

export const authenticateHumhubAutoLogin = gql`
  mutation {
    authenticateHumhubAutoLogin
  }
`
export const authenticateHumhubAutoLoginProject = gql`
  mutation ($project: String!) {
    authenticateHumhubAutoLogin(project: $project)
  }
`

export const createUser = gql`
  mutation (
    $firstName: String!
    $lastName: String!
    $email: String!
    $language: String!
    $redeemCode: String
    $redeemCodeCommunityUuid: String
    $project: String
    $referrerAlias: String
    $guarantorCode: String
    $password: String
    $eventMatchingEntry: EventMatchingEntryInput
  ) {
    createUser(
      email: $email
      firstName: $firstName
      lastName: $lastName
      language: $language
      redeemCode: $redeemCode
      redeemCodeCommunityUuid: $redeemCodeCommunityUuid
      project: $project
      referrerAlias: $referrerAlias
      guarantorCode: $guarantorCode
      password: $password
      eventMatchingEntry: $eventMatchingEntry
    )
  }
`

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

// `$greeting` makes the link a thank-you greeting; the send form leaves it out.
export const createTransactionLink = gql`
  mutation ($amount: GradidoUnit!, $memo: String!, $greeting: ThankYouGreetingInput) {
    createTransactionLink(amount: $amount, memo: $memo, greeting: $greeting) {
      id
      link
      amount
      memo
      validUntil
      greeting {
        motif
        line
        recipientName
        hasPicture
      }
    }
  }
`

// The large rendition of a greeting's photo, after the link is made: the two renditions do not
// fit into one request.
export const addThankYouGreetingPicture = gql`
  mutation ($linkId: Int!, $picture: ChatImageInput!) {
    addThankYouGreetingPicture(linkId: $linkId, picture: $picture)
  }
`

export const deleteTransactionLink = gql`
  mutation ($id: Int!) {
    deleteTransactionLink(id: $id)
  }
`

export const redeemTransactionLink = gql`
  mutation ($code: String!) {
    redeemTransactionLink(code: $code)
  }
`

export const createContributionMessage = gql`
  mutation ($contributionId: Int!, $message: String!) {
    createContributionMessage(contributionId: $contributionId, message: $message) {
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

export const login = gql`
  mutation ($email: String!, $password: String!, $project: String) {
    login(email: $email, password: $password, project: $project) {
      gradidoID
      # The other half of the pair that names a member: every query about a member asks
      # about both, the member's own picture included.
      communityUuid
      alias
      emailChecked
      createdAt
      firstName
      lastName
      language
      klickTipp {
        newsletterState
      }
      gmsAllowed
      humhubAllowed
      gmsPublishLocation
      userLocation
      # The three fields the wallet used to fetch with a verifyLogin of its own right
      # after signing in. They are here now because the login resolver reads them in the
      # same breath as the user row (the picture is joined onto it) and puts the member it
      # has just authenticated on the context before it answers -- so the own-view-only
      # guards on the first two recognise the owner and hand the values over. One request
      # instead of two, and no screen that shows initials until the second one lands.
      avatar
      avatarVisibleToMembers
      # ES-021: whether this account creates (a person) or receives thanks only (a project
      # account). The "Create" menu item hangs on it.
      creationAllowed
      # ES-002: where the member's first creation stands (see verifyLogin).
      firstCreationStatus
      # The transfers in the conversations, the member's own switch (see verifyLogin).
      transfersInChat
      role
      hideAmountGDD
      hideAmountGDT
    }
  }
`

// liteToken: the device's long-lived sign-in, which ends with it (utils/liteToken.js)
export const logout = gql`
  mutation ($liteToken: String) {
    logout(liteToken: $liteToken)
  }
`

// "Angemeldet bleiben": the token of the device's long-lived sign-in, after a sign-in with the box ticked
export const startLiteSession = gql`
  mutation {
    startLiteSession
  }
`

export const disburseTransactionLink = gql`
  mutation ($senderCommunityUuid: String!, $code: String!) {
    disburseTransactionLink(senderCommunityUuid: $senderCommunityUuid, code: $code)
  }
`

// The member's own profile picture, both renditions from one crop. Base64 without a data
// URI prefix; the browser has already cropped and stepped the quality down until each fit
// its budget -- 128x128 for everyday use, 512x512 for the printed card.
//
// Both in one mutation on purpose: they describe the same square, and a half-applied
// change would show the member two different pictures depending on where they look.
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

export const confirmEmailMutation = gql`
  mutation ($code: String!) {
    confirmEmail(code: $code)
  }
`

export const resendConfirmationEmail = gql`
  mutation {
    resendConfirmationEmail
  }
`
