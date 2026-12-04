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
  confirmEmailChangeSchema,
  confirmEmailSchema,
  createUserSchema,
  forgotPasswordSchema,
  logoutSchema,
  queryOptInSchema,
  resendConfirmationEmailSchema,
  revokeEmailChangeSchema,
  setPasswordSchema,
  startLiteSessionSchema,
  updateUserInfosSchema,
} from '@/data/Account.schema'
import { creationGroupSchema } from '@/data/CreationGroup.schema'
import { firstCreationStatusSchema } from '@/data/FirstCreation.schema'
import { memberSchema, verifyLoginSchema } from '@/data/Member.schema'
import { openCreationsSchema } from '@/data/OpenCreation.schema'
import { projectBrandingBannerSchema } from '@/data/ProjectBranding.schema'
import { thankYouCardSettingsSchema, thankYouCardsSchema } from '@/data/ThankYouCard.schema'
import { balanceSchema, communityStatisticsSchema } from '@/data/Transaction.schema'
import {
  authenticateHumhubAutoLogin,
  confirmEmail,
  confirmEmailChange,
  createUser,
  forgotPassword,
  hideAmount,
  projectBrandingBanner,
  queryOptIn,
  resendConfirmationEmail,
  revokeEmailChange,
  setPassword,
  updateLanguage,
} from './account'
import {
  communityCreationGroups,
  creationGroups,
  myContributionCreationGroups,
  suggestedCreationGroup,
} from './creationGroups'
import { firstCreationStatus } from './firstCreation'
import { login, logout, startLiteSession, verifyLogin } from './member'
import { openCreations } from './openCreations'
import { thankYouCardSettings, thankYouCards } from './thankYouCard'
import { balance, communityStatistics } from './transactions'

const server = buildSchema(
  readFileSync(new URL('../../../backend/schema.graphql', import.meta.url), 'utf8'),
)

// Each document with the schema its answer is read through.
const DOCUMENTS: Record<string, [DocumentNode, v.GenericSchema]> = {
  thankYouCardSettings: [thankYouCardSettings, thankYouCardSettingsSchema],
  thankYouCards: [thankYouCards, thankYouCardsSchema],
  firstCreationStatus: [firstCreationStatus, firstCreationStatusSchema],
  verifyLogin: [verifyLogin, verifyLoginSchema],
  login: [login, v.object({ login: memberSchema })],
  logout: [logout, logoutSchema],
  startLiteSession: [startLiteSession, startLiteSessionSchema],
  resendConfirmationEmail: [resendConfirmationEmail, resendConfirmationEmailSchema],
  creationGroups: [creationGroups, v.object({ creationGroups: v.array(creationGroupSchema) })],
  communityCreationGroups: [
    communityCreationGroups,
    v.object({ communityCreationGroups: v.array(creationGroupSchema) }),
  ],
  myContributionCreationGroups: [
    myContributionCreationGroups,
    v.object({ myContributionCreationGroups: v.array(creationGroupSchema) }),
  ],
  suggestedCreationGroup: [
    suggestedCreationGroup,
    v.object({ suggestedCreationGroup: v.nullable(creationGroupSchema) }),
  ],
  openCreations: [openCreations, openCreationsSchema],
  createUser: [createUser, createUserSchema],
  forgotPassword: [forgotPassword, forgotPasswordSchema],
  queryOptIn: [queryOptIn, queryOptInSchema],
  setPassword: [setPassword, setPasswordSchema],
  confirmEmail: [confirmEmail, confirmEmailSchema],
  confirmEmailChange: [confirmEmailChange, confirmEmailChangeSchema],
  revokeEmailChange: [revokeEmailChange, revokeEmailChangeSchema],
  updateLanguage: [updateLanguage, updateUserInfosSchema],
  hideAmount: [hideAmount, updateUserInfosSchema],
  balance: [balance, balanceSchema],
  communityStatistics: [communityStatistics, communityStatisticsSchema],
  projectBrandingBanner: [projectBrandingBanner, projectBrandingBannerSchema],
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
