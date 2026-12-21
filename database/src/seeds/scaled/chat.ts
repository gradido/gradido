// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { EventType } from '../../enum/EventType'
import { directChatPairKey } from '../../queries/chatConversations'
import { ChatMessageInsert } from '../../schemas/drizzle.schema'
import { ScaledMember, seedText } from './members'
import {
  CHAT_MONTHS,
  CONVERSATIONS_PER_ACTIVE,
  FAVORITE_GIVER_SHARE,
  FAVORITES_PER_GIVER,
  GROUP_CONVERSATION_SHARE,
  MESSAGES_PER_CONVERSATION,
} from './profile'
import { addMonths, event, SimulationContext } from './simulation'

/**
 * The conversations of the last CHAT_MONTHS: mostly two members, a few groups, each with a long
 * tail of messages. Started by active members, with whoever is popular.
 */
export async function seedChat(context: SimulationContext): Promise<void> {
  const { random, members, now, sink } = context
  const chatStart = addMonths(now, -CHAT_MONTHS)
  const starters = members.filter(
    (member) =>
      (member.creationWeight > 0 || member.sendWeight > 0) && member.activeUntil > chatStart,
  )
  const pairs = new Set<string>()
  let messageId = 1
  const conversations = Math.round(starters.length * CONVERSATIONS_PER_ACTIVE)
  for (let conversationId = 1; conversationId <= conversations; conversationId++) {
    const creator = random.pick(starters)
    const group = random.chance(GROUP_CONVERSATION_SHARE)
    const others: ScaledMember[] = []
    const wanted = group ? random.int(2, 29) : 1
    for (let attempt = 0; others.length < wanted && attempt < wanted * 3; attempt++) {
      const other = context.picker.pick(random, members.length, creator)
      if (other && !others.includes(other)) {
        others.push(other)
      }
    }
    if (others.length === 0) {
      continue
    }
    const pairKey = group ? null : directChatPairKey(creator, others[0])
    if (pairKey && pairs.has(pairKey)) {
      continue
    }
    if (pairKey) {
      pairs.add(pairKey)
    }
    const everyone = [creator, ...others]
    const latestJoin = Math.max(
      ...everyone.map((member) => member.createdAt.getTime()),
      chatStart.getTime(),
    )
    const createdAt = random.dateBetween(new Date(latestJoin), now)
    await sink.chatConversations.add({
      id: conversationId,
      conversationUuid: Uuid.v4(),
      kind: group ? 'group' : 'direct',
      homeCommunityUuid: group ? creator.communityUuid : null,
      directPairKey: pairKey,
      title: group ? seedText(random, 5, 40) : null,
      createdByCommunityUuid: creator.communityUuid,
      createdByGradidoId: creator.gradidoId,
      createdAt,
    })

    const [from, to] = random.weighted(
      MESSAGES_PER_CONVERSATION.map((bucket) => [bucket, bucket[2]] as const),
    )
    const times = Array.from({ length: random.int(from, to) }, () =>
      random.dateBetween(createdAt, now).getTime(),
    ).sort((a, b) => a - b)
    const firstMessageId = messageId
    let previous: ChatMessageInsert | null = null
    for (const time of times) {
      const sender = previous === null ? creator : random.pick(everyone)
      const mailed = random.chance(0.5)
      const message: ChatMessageInsert = {
        id: messageId++,
        messageUuid: Uuid.v4(),
        conversationId,
        senderCommunityUuid: sender.communityUuid,
        senderGradidoId: sender.gradidoId,
        body: seedText(random, 5, 300),
        replyToMessageUuid: previous && random.chance(0.03) ? previous.messageUuid : null,
        notify: mailed ? 'email' : 'none',
        mailState: mailed ? 'mailed' : null,
        deliveryState: 'delivered',
        createdAt: new Date(time),
        editedAt: random.chance(0.03) ? new Date(time + 60_000) : null,
      }
      await sink.chatMessages.add(message)
      previous = message
    }
    const lastMessageId = messageId - 1
    for (const member of everyone) {
      await sink.chatConversationMembers.add({
        conversationId,
        communityUuid: member.communityUuid,
        gradidoId: member.gradidoId,
        role: group && member === creator ? 'owner' : 'member',
        joinedAt: createdAt,
        // most have read everything, some are a message behind
        lastReadMessageId:
          lastMessageId < firstMessageId
            ? null
            : random.chance(0.9)
              ? lastMessageId
              : Math.max(firstMessageId, lastMessageId - 1),
      })
    }
    if (!group) {
      await event(context, EventType.CHAT_HELLO_SEND, createdAt, creator, creator, {
        involvedUserId: others[0].id,
      })
    }
  }
}

/** Hearts: a few members mark the popular ones. */
export async function seedFavorites(context: SimulationContext): Promise<void> {
  const { random, members, now, sink } = context
  const givers = Math.round(members.length * FAVORITE_GIVER_SHARE)
  // a giver can be drawn twice, and a pair is the primary key
  const markedByGiver = new Map<ScaledMember, Set<ScaledMember>>()
  for (let n = 0; n < givers; n++) {
    const giver = random.pick(members)
    const marked = markedByGiver.get(giver) ?? new Set<ScaledMember>()
    markedByGiver.set(giver, marked)
    for (let wanted = random.count(FAVORITES_PER_GIVER) + 1; wanted > 0; wanted--) {
      const favorite = context.picker.pick(random, members.length, giver)
      if (favorite && !marked.has(favorite)) {
        marked.add(favorite)
        await sink.favorites.add({
          userId: giver.id,
          favoriteCommunityUuid: favorite.communityUuid,
          favoriteGradidoId: favorite.gradidoId,
          createdAt: random.dateBetween(
            giver.createdAt > favorite.createdAt ? giver.createdAt : favorite.createdAt,
            now,
          ),
        })
      }
    }
  }
}
