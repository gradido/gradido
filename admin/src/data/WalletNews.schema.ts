// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/**
 * The answer to moderatorWalletNews: the wallet's three marks for the moderator's own account, and
 * what is open in their own groups. The support's and the contributions' part, and the groups', are
 * null where the server could not count -- they never fail the question; a number within the
 * groups' is null where it is not the moderator's to count.
 */
export const walletNewsSchema = v.object({
  walletChat: v.object({ unreadConversations: v.number() }),
  walletSupport: v.nullable(v.object({ inProgress: v.number() })),
  walletContributions: v.nullable(v.number()),
  groupsOpen: v.nullable(
    v.object({ creations: v.nullable(v.number()), supportTickets: v.nullable(v.number()) }),
  ),
})
