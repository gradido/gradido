// AI-GENERATED — not an architecture reference

import * as v from 'valibot'
import { openSupportTicketsSchema } from '@/data/SupportTicket.schema'
import { graphqlRequest } from '@/graphql/client'
import { adminCountOpenSupportTickets } from '@/graphql/supportTickets.graphql'
import { adminStore, setModerator, setOpenSupportTickets } from './admin.store'

// what isAuthorized answers a signed-in member without the right; an ended session is "403.13"
const NO_RIGHT = '401 Unauthorized'

// the question last asked: the answer to an earlier one, coming later, does not set the badges
let lastAsked = 0

/** A question whose answer is to set the badges goes out: the mark to set them with. */
export const askingOpenSupportTickets = () => ++lastAsked

/**
 * A question that only follows the pages' goes out (the bar's beat, walletNews.store): the mark to
 * set the badges with, taking none. Its answer sets them where no question went out after it, and
 * it sets aside none whose answer a page waits for -- nor a refusal (K6) that would take the
 * support away.
 */
export const followingOpenSupportTickets = () => lastAsked

/** Sets the badges to the count answered, where no later question went out after it was asked. */
export const answerOpenSupportTickets = (asked: number, count: number) => {
  if (asked === lastAsked) {
    setOpenSupportTickets(count)
  }
}

/**
 * Asks for the two halves of the open support tab (K3) and sets the badges in the bar to their sum
 * (adminStore.openSupportTickets) -- where no later question was asked in the meantime: a slow
 * answer must not put back a count from before a write. Both halves count "Meine Gruppen" (MG2),
 * whatever list the support page shows, so the badges count what the start page counts; the
 * number at the page's tab "Offen" counts its own list (Support.ts). Answers the counts, or null
 * where the count failed: the badges then keep what they showed. The start page, the support page
 * and the page of the choice ask for it.
 *
 * ⛔ No mark of the choice (askingHandledCreationGroups): on the start page this question and the
 * creation's run side by side, and the choice that comes with the creation's answer would not be
 * kept, as out of date.
 *
 * The server has the last word (K6): a refusal for want of the right means the tick was taken
 * away since the moderator came in through the wallet. The admin then forgets the tick it keeps,
 * and the count -- menu, start page and route no longer offer the support (supportIsTheirs), also
 * after a reload, until the next coming in reads it anew. Any other failure takes nothing away.
 */
export const askOpenSupportTickets = async () => {
  const asked = askingOpenSupportTickets()
  const answer = await graphqlRequest(adminCountOpenSupportTickets)
  if (!answer.success) {
    // only the question last asked decides, as for the count: an earlier refusal that arrives
    // after a later answer takes nothing away
    if (asked === lastAsked && answer.error.messages.includes(NO_RIGHT) && adminStore.moderator) {
      setModerator({ ...adminStore.moderator, handlesSupportTickets: false })
      setOpenSupportTickets(0)
    }
    return null
  }
  const halves = v.parse(openSupportTicketsSchema, answer.value).adminCountOpenSupportTickets
  answerOpenSupportTickets(asked, halves.forModeration + halves.forMember)
  return halves
}
