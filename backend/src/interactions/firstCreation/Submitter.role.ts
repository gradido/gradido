// AI-GENERATED — not an architecture reference
import {
  contributionsRepro,
  Contribution as DbContribution,
  User as DbUser,
  dbCountUserTypedContributionsByUserId,
  dbUpdateUserFirstCreationStatus,
} from 'database'
import { getLogger } from 'log4js'
import {
  FIRST_CREATION_MAX_ENTRIES,
  FirstCreationStatus,
  GradidoUnit,
  Result,
  VoidResult,
} from 'shared'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import {
  buildFirstCreationMemo,
  FIRST_CREATION_TOTAL,
  FirstCreationCheckKey,
  FirstCreationEntryDraft,
  firstCreationContributionDate,
  isCheckKey,
  splitFirstCreationAmount,
} from '@/data/FirstCreation.logic'
import { createUserContribution } from '@/graphql/resolver/util/createUserContribution'
import { validateContribution } from '@/graphql/resolver/util/creations'
import {
  FirstCreationEntriesInvalid,
  FirstCreationNotEligible,
  FirstCreationQuotaExceeded,
} from './FirstCreation.errors'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.interactions.firstCreation.submitter`)

// The member (DCI role "submitter"): may they start, what do their entries become, and
// the filing of the contributions in their own name — ordinary USER contributions through
// the same core the "create contribution" button uses (ES-002).

/**
 * ES-011 in one place: no process yet (or one the function test reopened), and no
 * contribution the member ever filed themselves — deleted ones included, because a
 * removed manual creation was still a manual creation. The signer question is not asked
 * here; it is the signer role's.
 *
 * The answer is read off `users.first_creation_status`, which the context user carries.
 * Only a member who has never been asked (NULL) costs a count over their contributions,
 * and a member found to have created already is written down as HAS_CREATED right here --
 * on the row and on the object, which mirrors it -- so the count runs once per member and
 * never again. The fact is monotone: a manual creation stays one, deleted or not.
 */
export async function checkEligibility(
  user: DbUser,
): Promise<VoidResult<FirstCreationNotEligible>> {
  const status = user.firstCreationStatus
  if (status === FirstCreationStatus.FORCED || status === FirstCreationStatus.FORCED_UNBOOKED) {
    // The function test opened the window on purpose for an account that has created.
    return { success: true }
  }
  if (status === FirstCreationStatus.HAS_CREATED) {
    return { success: false, error: new FirstCreationNotEligible('HAS_MANUAL_CONTRIBUTION') }
  }
  if (status !== null) {
    return { success: false, error: new FirstCreationNotEligible('ALREADY_STARTED') }
  }
  if ((await dbCountUserTypedContributionsByUserId(user.id)) > 0) {
    // A second reader may have written it in the meantime; the fact is the same either way.
    await dbUpdateUserFirstCreationStatus(user.id, null, FirstCreationStatus.HAS_CREATED)
    user.firstCreationStatus = FirstCreationStatus.HAS_CREATED
    return { success: false, error: new FirstCreationNotEligible('HAS_MANUAL_CONTRIBUTION') }
  }
  return { success: true }
}

export interface PreparedEntry {
  memo: string
  amount: GradidoUnit
  /** The ticked sentence this entry is, or null for a completed catalog sentence. */
  check: FirstCreationCheckKey | null
}

/**
 * Every entry becomes a finished sentence in the member's language and gets its share of
 * the 100 Gradido (remainder on the first). One tick at most per kind: ticking "retiree"
 * twice is two tries of the same box, not two entries.
 */
export function prepareEntries(
  drafts: FirstCreationEntryDraft[],
  language: string,
): Result<PreparedEntry[], FirstCreationEntriesInvalid> {
  if (drafts.length === 0) {
    return { success: false, error: new FirstCreationEntriesInvalid('NO_ENTRIES') }
  }
  if (drafts.length > FIRST_CREATION_MAX_ENTRIES) {
    return { success: false, error: new FirstCreationEntriesInvalid('TOO_MANY') }
  }
  const checksSeen = new Set<string>()
  const memos: { memo: string; check: FirstCreationCheckKey | null }[] = []
  for (const [index, draft] of drafts.entries()) {
    const check = isCheckKey(draft.catalogKey) ? draft.catalogKey : null
    if (check) {
      if (checksSeen.has(check)) {
        return { success: false, error: new FirstCreationEntriesInvalid('DUPLICATE_CHECK') }
      }
      checksSeen.add(check)
    }
    const memo = buildFirstCreationMemo(draft, language, index)
    if (!memo.success) {
      return { success: false, error: new FirstCreationEntriesInvalid(memo.error) }
    }
    memos.push({ memo: memo.value, check })
  }
  const amounts = splitFirstCreationAmount(memos.length)
  return {
    success: true,
    value: memos.map((entry, index) => ({ ...entry, amount: amounts[index] })),
  }
}

/**
 * Whether 100 Gradido are still free this month, asked ONCE for the whole bundle before
 * anything is filed (G §9.12): the per-contribution check inside createUserContribution
 * would otherwise let entries 1-3 in and refuse entry 4.
 */
export async function checkQuota(
  userId: number,
  clientTimezoneOffset: number,
): Promise<VoidResult<FirstCreationQuotaExceeded>> {
  const creations = await contributionsRepro().openCreationSums(userId, clientTimezoneOffset)
  try {
    validateContribution(
      creations,
      FIRST_CREATION_TOTAL,
      new Date(firstCreationContributionDate(clientTimezoneOffset)),
      clientTimezoneOffset,
    )
    return { success: true }
  } catch (error) {
    // validateContribution also throws for a date it has no month for; the member gets the
    // same answer either way, the log keeps the two apart.
    logger.info(`first creation quota check refused for user ${userId}`, error)
    return { success: false, error: new FirstCreationQuotaExceeded() }
  }
}

/**
 * How many whole first-creation bundles the member's current month still has room for
 * (ES-015). Reads the SAME numbers as checkQuota above, so the count on the screen and the
 * refusal behind it cannot drift apart: openCreationSums answers with what is still free in
 * [two months back, one month back, now] — the last entry is the current month, because
 * getCreationDates builds that one from `clientNow` (shared/src/data/creation.logic.ts).
 *
 * Integer division on gddCent (bigint) is the floor for anything not negative, and a
 * quota that somehow went past its ceiling counts as zero runs rather than a negative one.
 */
export async function countRemainingTestRuns(
  userId: number,
  clientTimezoneOffset: number,
): Promise<number> {
  const creations = await contributionsRepro().openCreationSums(userId, clientTimezoneOffset)
  const free = creations[creations.length - 1]
  if (!free || free.gddCent <= 0n) {
    return 0
  }
  return Number(free.gddCent / FIRST_CREATION_TOTAL.gddCent)
}

/**
 * Files one USER contribution per entry, dated with the member's calendar day (ES-010: the
 * current month, in the member's frame), through the same core as the wallet's own form,
 * marked as the member's first creation. Each one fires CONTRIBUTION_CREATE and counts
 * against the month like any other.
 *
 * Writes into `filed` as it goes: a throw at entry k leaves the caller the entries 1..k-1,
 * which exist, carry the mark, and have to be settled.
 */
export async function fileContributions(
  user: DbUser,
  entries: PreparedEntry[],
  clientTimezoneOffset: number,
  filed: DbContribution[],
): Promise<void> {
  const contributionDate = firstCreationContributionDate(clientTimezoneOffset)
  for (const entry of entries) {
    filed.push(
      await createUserContribution(
        user,
        { amount: entry.amount, memo: entry.memo, contributionDate, creationGroupIds: [] },
        clientTimezoneOffset,
        true,
      ),
    )
  }
}
