// AI-GENERATED — not an architecture reference

import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  buildSchema,
  type DocumentNode,
  type FragmentDefinitionNode,
  Kind,
  type SelectionSetNode,
  validate,
} from 'graphql'
import * as v from 'valibot'
import {
  avatarFullSchema,
  blockThankYouCardSchema,
  confirmEmailChangeSchema,
  confirmPaymentSchema,
  createContributionMessageSchema,
  createContributionSchema,
  createdLinkSchema,
  createPaymentSchema,
  createSupportTicketMessageSchema,
  createSupportTicketSchema,
  createThankYouCardSchema,
  firstCreationStatusSchema,
  gdtListSchema,
  greetingRenditionsSchema,
  paymentTargetSchema,
  recipientSchema,
  redeemLinkSchema,
  requestEmailChangeSchema,
  resendEmailChangeSchema,
  submitFirstCreationSchema,
  thankYouCardSchema,
  transactionLinkListSchema,
  unblockThankYouCardSchema,
  updateContributionSchema,
} from '@/schema'
import { booleanAnswer, pictureAnswer } from '@/schema/Answer'
import {
  keptPictureFullSchema,
  keptPicturesSchema,
  memberAvatarFullSchema,
  memberAvatarsSchema,
} from '@/schema/Picture'
import {
  authenticateHumhubAutoLogin,
  cancelEmailChange,
  confirmEmail,
  confirmEmailChange,
  createUser,
  forgotPassword,
  requestEmailChange,
  resendConfirmationEmail,
  resendEmailChange,
  revokeEmailChange,
  setPassword,
  subscribeNewsletter,
  unsubscribeNewsletter,
  updateUserInfos,
} from './account'
import { adoptAlias, checkUsername, updateAlias } from './alias'
import {
  contributionImage,
  createContribution,
  createContributionMessage,
  deleteContribution,
  updateContribution,
} from './contributions'
import {
  declareProjectAccount,
  firstCreationStatus,
  requestCreationRight,
  skipFirstCreation,
  startFirstCreationTest,
  submitFirstCreation,
} from './firstCreation'
import { listGDTEntries } from './gdt'
import { settleEventMatchingArrival } from './matching'
import { avatarFull } from './member'
import {
  keptPictureFull,
  keptPictures,
  memberAvatarFull,
  memberAvatars,
  removeUserAvatar,
  setUserAvatar,
  thankYouGreetingPicture,
  thankYouGreetingPictureRenditions,
  transactionPicture,
} from './pictures'
import { disburseTransactionLink, queryTransactionLink, redeemTransactionLink } from './redeem'
import { recipient, sendCoins, sendEmail } from './send'
import {
  closeSupportTicket,
  createSupportTicket,
  createSupportTicketMessage,
  supportTicketImage,
} from './supportTickets'
import {
  blockThankYouCard,
  confirmThankYouCardPayment,
  createThankYouCard,
  createThankYouCardPayment,
  deleteThankYouCardSettings,
  thankYouCard,
  thankYouCardPaymentTarget,
  unblockThankYouCard,
} from './thankYouCard'
import {
  addThankYouGreetingPicture,
  createTransactionLink,
  deleteTransactionLink,
  listTransactionLinks,
} from './transactionLinks'

const server = buildSchema(
  readFileSync(new URL('../../../backend/schema.graphql', import.meta.url), 'utf8'),
)

// Each document with the schema its answer is read through.
const DOCUMENTS: Record<string, [DocumentNode, v.GenericSchema]> = {
  createContribution: [createContribution, createContributionSchema],
  updateContribution: [updateContribution, updateContributionSchema],
  deleteContribution: [deleteContribution, booleanAnswer('deleteContribution')],
  createContributionMessage: [createContributionMessage, createContributionMessageSchema],
  contributionImage: [contributionImage, pictureAnswer('contributionImage')],
  createSupportTicket: [createSupportTicket, createSupportTicketSchema],
  createSupportTicketMessage: [createSupportTicketMessage, createSupportTicketMessageSchema],
  supportTicketImage: [supportTicketImage, pictureAnswer('supportTicketImage')],
  thankYouGreetingPicture: [thankYouGreetingPicture, pictureAnswer('thankYouGreetingPicture')],
  thankYouGreetingPictureRenditions: [thankYouGreetingPictureRenditions, greetingRenditionsSchema],
  transactionPicture: [transactionPicture, pictureAnswer('transactionPicture')],
  closeSupportTicket: [closeSupportTicket, booleanAnswer('closeSupportTicket')],
  thankYouCard: [thankYouCard, thankYouCardSchema],
  deleteThankYouCardSettings: [
    deleteThankYouCardSettings,
    booleanAnswer('deleteThankYouCardSettings'),
  ],
  createThankYouCard: [createThankYouCard, createThankYouCardSchema],
  blockThankYouCard: [blockThankYouCard, blockThankYouCardSchema],
  unblockThankYouCard: [unblockThankYouCard, unblockThankYouCardSchema],
  thankYouCardPaymentTarget: [thankYouCardPaymentTarget, paymentTargetSchema],
  createThankYouCardPayment: [createThankYouCardPayment, createPaymentSchema],
  confirmThankYouCardPayment: [confirmThankYouCardPayment, confirmPaymentSchema],
  queryTransactionLink: [queryTransactionLink, redeemLinkSchema],
  user: [recipient, recipientSchema],
  sendCoins: [sendCoins, booleanAnswer('sendCoins')],
  sendEmail: [sendEmail, booleanAnswer('sendEmail')],
  createTransactionLink: [createTransactionLink, createdLinkSchema],
  addThankYouGreetingPicture: [
    addThankYouGreetingPicture,
    booleanAnswer('addThankYouGreetingPicture'),
  ],
  redeemTransactionLink: [redeemTransactionLink, booleanAnswer('redeemTransactionLink')],
  disburseTransactionLink: [disburseTransactionLink, booleanAnswer('disburseTransactionLink')],
  firstCreationStatus: [firstCreationStatus, firstCreationStatusSchema],
  submitFirstCreation: [submitFirstCreation, submitFirstCreationSchema],
  skipFirstCreation: [skipFirstCreation, booleanAnswer('skipFirstCreation')],
  declareProjectAccount: [declareProjectAccount, booleanAnswer('declareProjectAccount')],
  adoptAlias: [adoptAlias, booleanAnswer('adoptAlias')],
  checkUsername: [checkUsername, booleanAnswer('checkUsername')],
  updateAlias: [updateAlias, booleanAnswer('updateUserInfos')],
  settleEventMatchingArrival: [
    settleEventMatchingArrival,
    booleanAnswer('settleEventMatchingArrival'),
  ],
  resendConfirmationEmail: [resendConfirmationEmail, booleanAnswer('resendConfirmationEmail')],
  createUser: [createUser, booleanAnswer('createUser')],
  forgotPassword: [forgotPassword, booleanAnswer('forgotPassword')],
  setPassword: [setPassword, booleanAnswer('setPassword')],
  confirmEmail: [confirmEmail, booleanAnswer('confirmEmail')],
  confirmEmailChange: [confirmEmailChange, confirmEmailChangeSchema],
  revokeEmailChange: [revokeEmailChange, booleanAnswer('revokeEmailChange')],
  updateUserInfos: [updateUserInfos, booleanAnswer('updateUserInfos')],
  requestEmailChange: [requestEmailChange, requestEmailChangeSchema],
  resendEmailChange: [resendEmailChange, resendEmailChangeSchema],
  cancelEmailChange: [cancelEmailChange, booleanAnswer('cancelEmailChange')],
  subscribeNewsletter: [subscribeNewsletter, booleanAnswer('subscribeNewsletter')],
  unsubscribeNewsletter: [unsubscribeNewsletter, booleanAnswer('unsubscribeNewsletter')],
  requestCreationRight: [requestCreationRight, booleanAnswer('requestCreationRight')],
  startFirstCreationTest: [startFirstCreationTest, booleanAnswer('startFirstCreationTest')],
  avatarFull: [avatarFull, avatarFullSchema],
  memberAvatars: [memberAvatars, memberAvatarsSchema],
  memberAvatarFull: [memberAvatarFull, memberAvatarFullSchema],
  keptPictures: [keptPictures, keptPicturesSchema],
  keptPictureFull: [keptPictureFull, keptPictureFullSchema],
  setUserAvatar: [setUserAvatar, booleanAnswer('setUserAvatar')],
  removeUserAvatar: [removeUserAvatar, booleanAnswer('removeUserAvatar')],
  listGDTEntries: [listGDTEntries, gdtListSchema],
  listTransactionLinks: [listTransactionLinks, transactionLinkListSchema],
  deleteTransactionLink: [deleteTransactionLink, booleanAnswer('deleteTransactionLink')],
  authenticateHumhubAutoLogin: [
    authenticateHumhubAutoLogin,
    v.object({ authenticateHumhubAutoLogin: v.string() }),
  ],
}

// A valibot schema as far as this test looks into it.
type Looked = {
  type: string
  entries?: Record<string, Looked>
  wrapped?: Looked
  item?: Looked
  pipe?: Looked[]
}

/**
 * The fields `schema` reads that `asked` does not ask for, with their path. Into a field the
 * document asks whole (a scalar of the server that is an object, as a location) it does not look.
 */
function notAsked(
  schema: Looked,
  asked: SelectionSetNode,
  fragments: FragmentDefinitionNode[],
): string[] {
  const inner = schema.pipe?.[0] ?? schema.wrapped ?? schema.item
  if (inner) {
    return notAsked(inner, asked, fragments)
  }
  const fields = asked.selections.flatMap((selection) =>
    selection.kind === Kind.FRAGMENT_SPREAD
      ? (fragments.find((fragment) => fragment.name.value === selection.name.value)?.selectionSet
          .selections ?? [])
      : [selection],
  )
  return Object.entries(schema.entries ?? {}).flatMap(([name, entry]) => {
    // an answer comes under the alias a field is asked by
    const field = fields.find(
      (selection) =>
        selection.kind === Kind.FIELD && (selection.alias ?? selection.name).value === name,
    )
    if (field?.kind !== Kind.FIELD) {
      return [name]
    }
    return field.selectionSet
      ? notAsked(entry, field.selectionSet, fragments).map((path) => `${name}.${path}`)
      : []
  })
}

describe.each(Object.entries(DOCUMENTS))('%s', (_name, [document, schema]) => {
  it('is a question the server takes', () => {
    expect(validate(server, document).map((error) => error.message)).toEqual([])
  })

  it('asks for every field its schema reads', () => {
    const [operation] = document.definitions.filter(
      (definition) => definition.kind === Kind.OPERATION_DEFINITION,
    )
    const fragments = document.definitions.filter(
      (definition) => definition.kind === Kind.FRAGMENT_DEFINITION,
    )
    expect(notAsked(schema as Looked, operation.selectionSet, fragments)).toEqual([])
  })
})
