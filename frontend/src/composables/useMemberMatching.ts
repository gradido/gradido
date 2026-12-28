// AI-GENERATED — not an architecture reference
import { useApolloClient } from '@vue/apollo-composable'
import { shallowRef } from 'vue'
import { isUsablePlace, useMatches } from '@/composables/useMatches'
import {
  adminOpenMemberMatching,
  supportOpenMemberMatching,
} from '@/graphql/memberMatching.graphql'
import { useWalletStore } from '@/store/useWalletStore'

type GmsAccess = { url: string; token: string }

/** One entry of the member, with the words the search finds it under. */
export type MemberEntry = {
  uuid: string
  matchingType: string
  summary: string
  details: string | null
  remote: boolean
  active: boolean
  keyed: boolean
  exactSentence: boolean
  updatedAt: string
  /** what or whom it is about: counts more than the others */
  coreWords: string[]
  otherWords: string[]
}

/** The matching of another member, as the map reads it in place of the signed-in one's own. */
export type ViewedMember = {
  alias: string
  entries: MemberEntry[]
  /** Where the GMS shows them: for somebody found "approximately" not their door, but near it. */
  position: { lat: number; lng: number }
  precision: string
  /** The key the GMS answers this member's map with (useMatches). */
  access: (fresh?: boolean) => Promise<GmsAccess>
}

/** Whose matching: a member, for an administrator, or the one who filed this support request. */
export type MatchingToView = { gradidoID: string } | { supportTicketId: number }

/**
 * How long one key serves. Every key handed out leaves an event on the server -- who looked at
 * whose matching -- so the map does not ask for one with every search, as it does for its own
 * member.
 */
const KEY_MAX_AGE_MS = 5 * 60 * 1000

/**
 * The matching of a member of this community to look at (/matching/member/:gradidoID, and
 * /matching/support/:supportTicketId with the member's leave). `viewed` is null until it is there;
 * `refused` says that it will not come: no right to it, no leave, not a member of this community,
 * not on the map, no answer.
 *
 * ⛔ Nothing of it goes into Apollo's cache: the wallet reads its own member's entries from there.
 */
export function useMemberMatching(whose: MatchingToView) {
  const { client } = useApolloClient()
  const store = useWalletStore()
  const viewed = shallowRef<ViewedMember | null>(null)
  const refused = shallowRef(false)

  const askServer = async () => {
    const { data } = await client.mutate({
      mutation: 'gradidoID' in whose ? adminOpenMemberMatching : supportOpenMemberMatching,
      variables: whose,
      fetchPolicy: 'no-cache',
    })
    return data.adminOpenMemberMatching ?? data.supportOpenMemberMatching
  }

  let key: { access: GmsAccess; at: number } | null = null
  const keep = (access: GmsAccess) => {
    key = { access, at: Date.now() }
    return access
  }
  const access: ViewedMember['access'] = async (fresh = false) =>
    !fresh && key && Date.now() - key.at < KEY_MAX_AGE_MS
      ? key.access
      : keep((await askServer()).access)
  const { profile } = useMatches(access)

  const open = async () => {
    try {
      const opened = await askServer()
      keep(opened.access)
      const { position, precision } = await profile(opened.gradidoID, String(store.communityUuid))
      if (!isUsablePlace(position)) {
        throw new Error('the GMS names no place for this member')
      }
      viewed.value = {
        alias: opened.alias,
        entries: opened.entries,
        position,
        precision,
        access,
      }
    } catch {
      refused.value = true
    }
  }
  open()

  return { viewed, refused }
}
