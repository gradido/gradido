// AI-GENERATED — not an architecture reference
import { ChatMessageImage } from '@model/ChatMessageImage'
import { ContributionMessage } from '@model/ContributionMessage'
import { dbSelectContributionAttachments, NO_MESSAGE } from 'database'

/**
 * Names, for a whole page of contributions in one query, the picture and the link to files of each,
 * and the pictures of the messages it carries. ⛔ For the member's own list and the moderation: a
 * contribution of the community's list never passes through here, and stays without.
 */
export async function attachContributionAttachments(
  contributions: {
    id: number
    image?: ChatMessageImage | null
    fileLink?: string | null
    messages?: Pick<ContributionMessage, 'id' | 'image'>[] | null
  }[],
): Promise<void> {
  const rows = await dbSelectContributionAttachments(
    contributions.map(({ id }) => id),
    contributions.flatMap(({ messages }) => messages?.map(({ id }) => id) ?? []),
  )
  for (const contribution of contributions) {
    const attached = rows.filter(({ contributionId }) => contributionId === contribution.id)
    const imageOf = (messageId: number) => {
      const info = attached.find(({ contributionMessageId }) => contributionMessageId === messageId)
      return info?.image ? new ChatMessageImage(info.image) : null
    }
    contribution.fileLink = attached.at(0)?.fileLink ?? null
    contribution.image = imageOf(NO_MESSAGE)
    for (const message of contribution.messages ?? []) {
      message.image = imageOf(message.id)
    }
  }
}
