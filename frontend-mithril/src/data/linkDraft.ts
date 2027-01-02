// AI-GENERATED — not an architecture reference
import type { Greeting } from '@/schema'
import { session } from './Session'

/** A link of the member's own, to be made once more: what the page that makes it starts with. */
export type LinkDraft = { id: number; amount: number; memo: string; greeting: Greeting | null }

let held: { draft: LinkDraft; owner?: string } | undefined

/**
 * Hands a link from the list to the page that makes a new one, in memory only: taken once, and
 * only by the member who put it -- a draft left behind is no one else's start.
 */
export const linkDraft = {
  put(draft: LinkDraft) {
    held = { draft, owner: session.getMember()?.gradidoID }
  },

  takeGreeting(): (LinkDraft & { greeting: Greeting }) | undefined {
    const was = held
    held = undefined
    const { draft } = was ?? {}
    const mine = was?.owner !== undefined && was.owner === session.getMember()?.gradidoID
    return mine && draft?.greeting ? { ...draft, greeting: draft.greeting } : undefined
  },
}
