// AI-GENERATED — not an architecture reference
import { sameHost } from '@frontend/utils/gradidoAddress'
import { RECIPIENT_NOT_FOUND, urlSchema, uuidv4StringSchema } from 'shared/browser'
import * as v from 'valibot'
import { t } from '@/i18n'
import type { Community } from '@/schema'

export const SEND_TABS = ['send', 'link', 'email'] as const
export type SendTab = (typeof SEND_TABS)[number]

/** The tab a link into the form asks for (`?art=link`); none where it names no tab. */
export const sendTabSchema = v.fallback(v.optional(v.picklist(SEND_TABS)), undefined)

// typed in an address, a community's url is its host: `akademie.gradido.net`
const communityUrlSchema = v.union([
  urlSchema,
  v.pipe(
    v.string(),
    v.includes('.'),
    v.transform((host) => `https://${host}`),
    urlSchema,
  ),
])

/**
 * The community a recipient's address names, read as the server reads it
 * (`eqCommunityIdentifier`): a uuid, else a url -- compared by host, stored is the federation
 * endpoint (`https://host/api/`) --, else a name.
 */
export function findCommunity(communities: Community[], named: string) {
  const uuid = v.safeParse(uuidv4StringSchema, named)
  if (uuid.success) {
    return communities.find((community) => community.uuid === uuid.output)
  }
  if (v.is(communityUrlSchema, named)) {
    return communities.find(({ url }) => sameHost(url, named))
  }
  return communities.find(({ name }) => name === named)
}

const SEND_EMAIL_REFUSALS: [said: string, words: () => string][] = [
  [RECIPIENT_NOT_FOUND, () => t('form.sendemailerror.receiverNotFound')],
  ['The recipient account was deleted', () => t('form.sendemailerror.receiverDeleted')],
  [
    'The recipient community was not found',
    () => t('form.sendemailerror.receiverCommunityNotFound'),
  ],
  [
    'The recipient community has no federated communities',
    () => t('form.sendemailerror.receiverCommunityNoFederatedCommunities'),
  ],
  [
    'The federated community of the recipient community was not found',
    () => t('form.sendemailerror.federatedCommunityOfReceiverCommunityNotFound'),
  ],
  [
    'You cannot send an email to yourself',
    () => t('form.sendemailerror.youCannotSendEmailToYourself'),
  ],
]
const SEND_COMMAND_FAILED = 'sendCommand failed with response error: '

/** Why a letter did not go out, in the wallet's words where it has them. */
export function sendEmailRefusal(said: string) {
  const known = SEND_EMAIL_REFUSALS.find(([refusal]) => said.includes(refusal))
  if (known) {
    return known[1]()
  }
  if (said.includes(SEND_COMMAND_FAILED)) {
    return `${t('form.sendemailerror.failedToSendCommandToFederatedCommunity')} ${said.split(SEND_COMMAND_FAILED)[1]}`
  }
  return `${t('form.sendemailerror.unknownError')} ${said}`
}
