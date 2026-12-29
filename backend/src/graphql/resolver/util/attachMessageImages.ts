// AI-GENERATED — not an architecture reference
import { ChatMessageImage } from '@model/ChatMessageImage'
import { ContributionMessage } from '@model/ContributionMessage'
import { dbSelectContributionMessageImageInfos } from 'database'

/**
 * Names, for a whole list of messages in one query, the picture that goes with each: what to fetch
 * it by, and its size.
 */
export async function attachMessageImages(messages: ContributionMessage[]): Promise<void> {
  const infos = await dbSelectContributionMessageImageInfos(messages.map(({ id }) => id))
  const images = new Map(infos.map((info) => [info.contributionMessageId, info]))
  for (const message of messages) {
    const info = images.get(message.id)
    message.image = info ? new ChatMessageImage(info) : null
  }
}
