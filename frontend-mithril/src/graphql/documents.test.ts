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
  backendMemberSchema,
  communityFactsSchema,
  communityStatisticsSchema,
  confirmEmailChangeSchema,
  countContributionsInProgressSchema,
  createContributionMessageSchema,
  createContributionSchema,
  createSupportTicketMessageSchema,
  createSupportTicketSchema,
  creationGroupChoiceSchema,
  firstCreationStatusSchema,
  listAllContributionsSchema,
  listContributionsSchema,
  listSupportTicketMessagesSchema,
  listSupportTicketsSchema,
  newContributionSchema,
  openCreationsSchema,
  startLiteSessionSchema,
  submitFirstCreationSchema,
  thankYouCardSettingsSchema,
  thankYouCardsSchema,
  updateContributionSchema,
  verifyLoginSchema,
} from '@/schema'
import { booleanAnswer } from '@/schema/Answer'
import {
  authenticateHumhubAutoLogin,
  confirmEmail,
  confirmEmailChange,
  createUser,
  forgotPassword,
  queryOptIn,
  resendConfirmationEmail,
  revokeEmailChange,
  setPassword,
  updateUserInfos,
} from './account'
import { adoptAlias, checkUsername, updateAlias } from './alias'
import {
  countContributionsInProgress,
  createContribution,
  createContributionMessage,
  deleteContribution,
  listAllContributions,
  listContributions,
  newContribution,
  updateContribution,
} from './contributions'
import { creationGroupChoice } from './creationGroups'
import {
  declareProjectAccount,
  firstCreationStatus,
  skipFirstCreation,
  submitFirstCreation,
} from './firstCreation'
import { settleEventMatchingArrival } from './matching'
import { login, logout, startLiteSession, verifyLogin } from './member'
import { openCreations } from './openCreations'
import {
  closeSupportTicket,
  communityFacts,
  createSupportTicket,
  createSupportTicketMessage,
  listSupportTicketMessages,
  listSupportTickets,
} from './supportTickets'
import { thankYouCardSettings, thankYouCards } from './thankYouCard'
import { communityStatistics } from './transactions'

const server = buildSchema(
  readFileSync(new URL('../../../backend/schema.graphql', import.meta.url), 'utf8'),
)

// Each document with the schema its answer is read through.
const DOCUMENTS: Record<string, [DocumentNode, v.GenericSchema]> = {
  listContributions: [listContributions, listContributionsSchema],
  listAllContributions: [listAllContributions, listAllContributionsSchema],
  countContributionsInProgress: [countContributionsInProgress, countContributionsInProgressSchema],
  createContribution: [createContribution, createContributionSchema],
  updateContribution: [updateContribution, updateContributionSchema],
  deleteContribution: [deleteContribution, booleanAnswer('deleteContribution')],
  createContributionMessage: [createContributionMessage, createContributionMessageSchema],
  listSupportTickets: [listSupportTickets, listSupportTicketsSchema],
  listSupportTicketMessages: [listSupportTicketMessages, listSupportTicketMessagesSchema],
  createSupportTicket: [createSupportTicket, createSupportTicketSchema],
  createSupportTicketMessage: [createSupportTicketMessage, createSupportTicketMessageSchema],
  closeSupportTicket: [closeSupportTicket, booleanAnswer('closeSupportTicket')],
  communityFacts: [communityFacts, communityFactsSchema],
  newContribution: [newContribution, newContributionSchema],
  thankYouCardSettings: [thankYouCardSettings, thankYouCardSettingsSchema],
  thankYouCards: [thankYouCards, thankYouCardsSchema],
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
  verifyLogin: [verifyLogin, verifyLoginSchema],
  login: [login, v.object({ login: backendMemberSchema })],
  logout: [logout, booleanAnswer('logout')],
  startLiteSession: [startLiteSession, startLiteSessionSchema],
  resendConfirmationEmail: [resendConfirmationEmail, booleanAnswer('resendConfirmationEmail')],
  creationGroupChoice: [creationGroupChoice, creationGroupChoiceSchema],
  openCreations: [openCreations, openCreationsSchema],
  createUser: [createUser, booleanAnswer('createUser')],
  forgotPassword: [forgotPassword, booleanAnswer('forgotPassword')],
  queryOptIn: [queryOptIn, booleanAnswer('queryOptIn')],
  setPassword: [setPassword, booleanAnswer('setPassword')],
  confirmEmail: [confirmEmail, booleanAnswer('confirmEmail')],
  confirmEmailChange: [confirmEmailChange, confirmEmailChangeSchema],
  revokeEmailChange: [revokeEmailChange, booleanAnswer('revokeEmailChange')],
  updateUserInfos: [updateUserInfos, booleanAnswer('updateUserInfos')],
  communityStatistics: [communityStatistics, communityStatisticsSchema],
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
    const field = fields.find(
      (selection) => selection.kind === Kind.FIELD && selection.name.value === name,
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
