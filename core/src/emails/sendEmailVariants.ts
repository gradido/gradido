import { getLogger } from 'log4js'
import { GradidoUnit, Uuid } from 'shared'
import { CONFIG } from '../config'
import { LOG4JS_BASE_CATEGORY_NAME } from '../config/const'
import { decimalSeparatorByLanguage } from '../util/utilities'
import { sendEmailTranslated } from './sendEmailTranslated'

const createLogger = () => getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.emails.sendEmailVariants`)

export interface EmailCommonData {
  firstName: string
  lastName: string
  email: string
  language: string
}

export interface ContributionEmailCommonData {
  // The alias, never a real name (NU-019/KLAR-08): this mail is read by somebody who is
  // a THIRD PARTY to the person named here -- the member whose contribution a moderator
  // touched, or the counterparty of a booking. The recipient's OWN name still fills
  // `firstName`/`lastName` above; that is their own name in their own inbox.
  senderAlias: string
  contributionMemo: string
  contributionFrontendLink: string
}

function getEmailCommonLocales(): Record<string, unknown> {
  return {
    supportEmail: CONFIG.COMMUNITY_SUPPORT_MAIL,
    resendLink: CONFIG.EMAIL_LINK_FORGOTPASSWORD,
    communityURL: CONFIG.COMMUNITY_URL,
  }
}

export const sendAddedContributionMessageEmail = (
  data: EmailCommonData &
    ContributionEmailCommonData & {
      message: string
      /**
       * Whether the member can still answer this message on the thread. The CALLER knows,
       * and only the caller: this mail is right at the moment it is sent and wrong at the
       * moment it is read whenever the contribution is confirmed straight after the comment
       * — a first creation does exactly that. Without it the mail offers a button to a door
       * that does not open (Bernd, 06.09.). Default true, which is what every moderator
       * message has always been.
       */
      answerable?: boolean
      /** a picture goes with the message, whose words may be empty then: the mail says so */
      hasImage?: boolean
    },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: {
      to: `${data.firstName} ${data.lastName} <${data.email}>`,
    },
    template: 'addedContributionMessage',
    locals: {
      // Before the spread, so a caller that says nothing gets the old mail unchanged and a
      // caller that says `false` is not overwritten by the default.
      answerable: true,
      hasImage: false,
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The mail to a member whose support request a moderator answered (Support-Anfragen K3): who
 * answered which request, the answer, and the way to "Meine Anfragen". `moderatorAlias` is the
 * moderator's username, as the wallet's thread names them -- null where they have none, and the
 * mail says "the support". `closed`: the answer closed the request ("Antworten und schließen"),
 * and the mail says that writing again opens it. `hasImage`: a picture goes with the answer, whose
 * words may be empty then -- the mail says that there is one.
 *
 * Whether the mail goes at all is the caller's: an answer, to a confirmed address (SUA-016),
 * never a note.
 */
export const sendAddedSupportTicketMessageEmail = (
  data: EmailCommonData & {
    moderatorAlias: string | null
    supportTicketNumber: number
    message: string
    hasImage: boolean
    closed: boolean
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  // The member's name in quotes: a comma or an angle bracket in it starts no other recipient --
  // a name is any string, and the answer goes to the registered address only.
  const name = `${data.firstName} ${data.lastName}`.replace(/[\\"]/g, '\\$&')
  return sendEmailTranslated({
    receiver: { to: `"${name}" <${data.email}>` },
    template: 'addedSupportTicketMessage',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The mail to a moderator about a support request (Support-Anfragen K5): a member asked one, or a
 * moderator handed one on (`reassigned`). Who did it by username (`actorAlias`, null where they
 * have none), the request's number and its group by name (null: no group) -- never a word of the
 * request: the mail is the nudge, the admin's list the content (MAIL-008). The button leads to
 * the account; the mail says where the request stands.
 *
 * Who gets it is the caller's: the moderators who find the request in their list, else the
 * administrators, to a confirmed address only (SUA-018, SUA-024).
 */
export const sendNewSupportTicketEmail = (
  data: EmailCommonData & {
    actorAlias: string | null
    supportTicketNumber: number
    groupName: string | null
    reassigned: boolean
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  // The moderator's name in quotes, as in the answer mail: a comma or an angle bracket in it
  // starts no other recipient.
  const name = `${data.firstName} ${data.lastName}`.replace(/[\\"]/g, '\\$&')
  return sendEmailTranslated({
    receiver: { to: `"${name}" <${data.email}>` },
    template: 'newSupportTicket',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

export const sendAccountActivationEmail = (
  data: EmailCommonData & {
    activationLink: string
    timeDurationObject: Record<string, unknown>
    logoUrl?: string | null
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'accountActivation',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

export const sendAccountMultiRegistrationEmail = (
  data: EmailCommonData,
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'accountMultiRegistration',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The guest's half of an assisted registration (EM-013): account and password already
 * exist, this mail only asks them to confirm that the address is theirs.
 *
 * `byThanks`: the account was opened while accepting a thank-you, with nobody at a table. The
 * mail then says so in its first sentence - without the name of who thanked: it goes to an
 * address nobody has confirmed yet.
 */
export const sendAssistedRegistrationConfirmEmail = (
  data: EmailCommonData & {
    confirmLink: string
    timeDurationObject: Record<string, unknown>
    byThanks?: boolean
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'assistedRegistrationConfirm',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/** To the NEW address: the click that makes it the member's address. */
export const sendEmailChangeConfirmEmail = (
  data: EmailCommonData & {
    confirmLink: string
    /** Already written out for the reader's language - the mail only puts it in a sentence. */
    validUntil: string
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'emailChangeConfirm',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * To the OLD address: a notice with a veto link, not a precondition. Whoever still reads
 * that mailbox can throw the change away; whoever lost it is not held up by it.
 */
export const sendEmailChangeNoticeEmail = (
  data: EmailCommonData & {
    newEmail: string
    revokeLink: string
    /** Already written out for the reader's language - the mail only puts it in a sentence. */
    validUntil: string
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'emailChangeNotice',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/** After the change, to both addresses. */
export const sendEmailChangeDoneEmail = (
  data: EmailCommonData & {
    oldEmail: string
    newEmail: string
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'emailChangeDone',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * To the support mailbox. The GDT server and the newsletter are keyed by address and get
 * brought up to date by hand; this mail is what sets that in motion. `gdtEmail` is the
 * address the GDT server is asked with - the one to merge the new address into.
 */
export const sendEmailChangeSupportEmail = (
  data: EmailCommonData & {
    alias: string
    oldEmail: string
    newEmail: string
    gdtEmail: string
    /** A change back to an address the member held before - nothing to merge on the GDT server. */
    takeBack: boolean
    /**
     * The replaced address was never confirmed (an EM-013 typo correction): it was never
     * on the GDT server and never in Klick-Tipp - the new address only needs entering.
     */
    typoCorrection: boolean
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: data.email },
    template: 'emailChangeSupport',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * ES-021/ES-022: the holder of a PROJECT account asks for the creation right back. Goes to
 * the community's support mailbox in English (one mailbox, every language), like the
 * e-mail-change work order above; an administrator then flips the switch by hand. The
 * times arrive formatted by the caller — this mail has one fixed language, so there is
 * nothing to localise here.
 */
export const sendCreationRightRequestSupportEmail = (
  data: EmailCommonData & {
    alias: string
    gradidoId: Uuid
    /** The member's address in force - the support may want to write back. */
    memberEmail: string
    /** When the holder declared the account a project account; null = an administrator did. */
    declaredAt: Date | null
    requestedAt: Date
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: data.email },
    template: 'creationRightRequestSupport',
    locals: {
      ...data,
      declaredAt: data.declaredAt ? data.declaredAt.toISOString() : null,
      requestedAt: data.requestedAt.toISOString(),
      ...getEmailCommonLocales(),
    },
  })
}

export const sendContributionConfirmedEmail = (
  data: EmailCommonData &
    ContributionEmailCommonData & {
      contributionAmount: GradidoUnit
    },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'contributionConfirmed',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
      contributionAmount: decimalSeparatorByLanguage(data.contributionAmount, data.language),
    },
  })
}

export const sendContributionChangedByModeratorEmail = (
  data: EmailCommonData &
    ContributionEmailCommonData & {
      contributionMemoUpdated: string
    },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'contributionChangedByModerator',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
      contributionMemoUpdated: data.contributionMemoUpdated,
    },
  })
}

export const sendContributionDeletedEmail = (
  data: EmailCommonData & ContributionEmailCommonData,
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'contributionDeleted',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

export const sendContributionDeniedEmail = (
  data: EmailCommonData & ContributionEmailCommonData,
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'contributionDenied',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

export const sendResetPasswordEmail = (
  data: EmailCommonData & {
    resetLink: string
    timeDurationObject: Record<string, unknown>
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'resetPassword',
    locals: {
      ...data,
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The receipt for somebody who paid with their printed card.
 *
 * ⚠️ This is not a courtesy, it is part of the security model. The limits cap what can be
 * lost in a DAY; only a member who NOTICES and blocks the card turns that into a cap for
 * good. Without this mail a watched PIN keeps bleeding until somebody happens to scroll
 * through their account.
 *
 * That is also why it carries a block link rather than only pointing at the account: the
 * moment the receipt is read is the moment blocking has to be one reach away.
 */
export const sendThankYouCardPaidEmail = (
  data: EmailCommonData & {
    recipientName: string
    recipientCommunity: string
    transactionMemo: string
    transactionAmount: GradidoUnit
    cardLabel: string
    cardId: number
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'thankYouCardPaid',
    locals: {
      ...data,
      transactionAmount: decimalSeparatorByLanguage(data.transactionAmount, data.language),
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The mail to whoever made a transaction link, once somebody accepted it: "… has accepted your
 * thank-you". One wording for every link, with a greeting or without -- since the redeem page
 * became a card, every link of a member arrives as a thank-you (ZE-019).
 *
 * The "sender" of this mail's fields is the person who ACCEPTED the link: the mail is about
 * them, and goes to the one who made the link.
 *
 * `newMember`: that person opened their account with this link, and the sentence says so -- a
 * whole sentence of its own in the catalogue. Optional because the cross-community caller
 * cannot know - there the account was registered in the other community, and the event that
 * would say so is in its database.
 *
 * `senderUuid` and `senderCommunityUuid` name that person as the contact page does. With
 * both, the mail has a button into the conversation with them, where the booking stands;
 * without either it has none (the template decides, as in the transfer mail below).
 */
export const sendTransactionLinkRedeemedEmail = (
  data: EmailCommonData & {
    senderAlias: string
    senderCommunity: string
    transactionMemo: string
    transactionAmount: GradidoUnit
    newMember?: boolean
    senderUuid?: Uuid | null
    senderCommunityUuid?: Uuid | null
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'transactionLinkRedeemed',
    locals: {
      ...data,
      transactionAmount: decimalSeparatorByLanguage(data.transactionAmount, data.language),
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The mail to whoever sent a transfer -- the giver of the thank-you -- when its recipient
 * reacted to it with an emoji for the FIRST time (W1, the first wave back: "Dein Dank ist
 * angekommen"). The "recipient" of this mail's fields is the person who reacted: the mail is
 * about them, and goes to the giver. Alias and community, never a real name: this mail is
 * read by a third party to them.
 *
 * `emoji` stands in the sentence and nowhere else -- never in the subject, which mail clients
 * garble with an emoji in it. `transactionAmount` and `transactionMemo` say which thank-you is
 * meant; no value in another currency beside it (the thank-you register, Wellen § 4).
 *
 * `recipientUuid` and `recipientCommunityUuid` name the recipient as the contact page does.
 * With both, the mail has a button into the conversation with them; without either it has
 * none (the template decides, as in the mail about an accepted link above).
 */
export const sendTransactionReactionReceivedEmail = (
  data: EmailCommonData & {
    recipientAlias: string
    recipientCommunity: string
    emoji: string
    transactionAmount: GradidoUnit
    transactionMemo: string
    recipientUuid?: Uuid | null
    recipientCommunityUuid?: Uuid | null
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'transactionReactionReceived',
    locals: {
      ...data,
      transactionAmount: decimalSeparatorByLanguage(data.transactionAmount, data.language),
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The uuids are what makes a reply possible, so they decide whether the template shows
 * the reply button - the sender's e-mail address no longer appears in this mail at all.
 *
 * It used to be the address that decided, through a second template
 * (`transactionReceivedNoSender`) whose only difference was the missing mailto. With the
 * address gone the two templates were the same page, so there is one again, with the
 * button behind an `if` - the shape `customEmail` has always used.
 */
export const sendTransactionReceivedEmail = (
  data: EmailCommonData & {
    senderAlias: string
    memo: string
    transactionAmount: GradidoUnit
    senderUuid?: Uuid
    senderCommunityUuid?: Uuid
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'transactionReceived',
    locals: {
      ...data,
      transactionAmount: decimalSeparatorByLanguage(data.transactionAmount, data.language),
      ...getEmailCommonLocales(),
    },
  })
}

/**
 * The mail to a member taken into a chat group (P5, E-049): who took them in, the group's name,
 * how many are in it, and the way in -- the contact page opens the group (`/contacts?group=`).
 * Sent once, when the member is taken in; the member can leave the group or mute it there.
 *
 * `adderAlias`: who took them in -- an alias, never a real name (the recipient may not know
 * them). Nothing of the group but its uuid goes into the log -- sendEmailTranslated writes the
 * names of the values, not the values.
 */
export const sendChatGroupAddedEmail = (
  data: EmailCommonData & {
    adderAlias: string
    groupTitle: string
    groupUuid: Uuid
    memberCount: number
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  createLogger().debug(`sendChatGroupAddedEmail(group=${data.groupUuid})`)
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'chatGroupAdded',
    locals: { ...data, ...getEmailCommonLocales() },
  })
}

/**
 * The mail about an announcement in a chat group (P5, E-024): a message its owner or a moderator
 * sent to every member as a mail as well. It reaches the members who did not mute the group; who
 * those are is the caller's to decide. The reply is written in the group, where the button leads
 * (`/contacts?group=`, E-049) -- there the member can also mute it.
 *
 * `hasImage` as in sendCustomEmail: a line says there is a picture, and the mail shows none
 * (MAIL-008). Neither the text nor the group's name goes into the log -- sendEmailTranslated
 * writes the names of the values, not the values.
 */
export const sendChatGroupMessageEmail = (
  data: EmailCommonData & {
    senderAlias: string
    groupTitle: string
    groupUuid: Uuid
    memo: string
    hasImage?: boolean
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  createLogger().debug(`sendChatGroupMessageEmail(group=${data.groupUuid})`)
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'chatGroupMessage',
    locals: { ...data, hasImage: data.hasImage ?? false, ...getEmailCommonLocales() },
  })
}

/**
 * `hasImage`: the message carries a picture (P7). The mail says so in a line of its own and
 * shows none -- the mail is the nudge, the conversation the content (MAIL-008) -- and a picture
 * without a caption is a message with no text to show.
 *
 * `forwarded` (E-059): the message is a copy the sender forwarded. A line over the text says so,
 * with the name of whoever wrote the words first (`forwardedFromAlias`) -- none where the sender
 * forwards words of their own. `forwardWords`: what the sender wrote to go with it, under the
 * text; it goes as a message of its own in the conversation, and in this mail, not in another.
 */
export const sendCustomEmail = (
  data: EmailCommonData & {
    senderAlias: string
    subject: string
    memo: string
    senderUuid?: Uuid
    senderCommunityUuid?: Uuid
    hasImage?: boolean
    forwarded?: boolean
    forwardedFromAlias?: string | null
    forwardWords?: string | null
  },
): Promise<Record<string, unknown> | boolean | null | Error> => {
  // The sender's uuid and nothing of the message -- neither its text nor its subject nor the
  // address it goes to (coderabbit on #4012).
  createLogger().debug(`sendCustomEmail(sender=${data.senderUuid ?? 'unknown'})`)
  return sendEmailTranslated({
    receiver: { to: `${data.firstName} ${data.lastName} <${data.email}>` },
    template: 'customEmail',
    locals: {
      ...data,
      subject: data.subject,
      hasImage: data.hasImage ?? false,
      forwarded: data.forwarded ?? false,
      forwardedFromAlias: data.forwardedFromAlias ?? null,
      forwardWords: data.forwardWords ?? null,
      ...getEmailCommonLocales(),
    },
  })
}
