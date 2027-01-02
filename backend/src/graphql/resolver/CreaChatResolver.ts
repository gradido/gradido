// AI-GENERATED — not an architecture reference
import { CreaChatInput } from '@input/CreaChatInput'
import { CreaChatMessage } from '@model/CreaChatMessage'
import { dbSelectNewestCreaSupportRules, driverCodeOfFailedQuery } from 'database'
import { getLogger } from 'log4js'
import { Uuid } from 'shared'
import { Arg, Authorized, Ctx, Mutation, Query, Resolver } from 'type-graphql'
import * as v from 'valibot'
import { AnthropicClient, CreaTruncatedError } from '@/apis/anthropic/AnthropicClient'
import {
  appendTurns,
  type CreaChatKind,
  type CreaChatTurn,
  createThread,
  deleteOwnThread,
  findActiveThread,
  findOwnThread,
  historyForRequest,
} from '@/apis/anthropic/crea/chatThreads'
import { buildCreaChatSystemPrompt } from '@/apis/anthropic/crea/ruleset'
import { supportPrompt } from '@/apis/anthropic/crea/support/prompt'
import { RIGHTS } from '@/auth/RIGHTS'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { Context, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.CreaChatResolver`)

/**
 * Conversations one HTTP request may read or go on with: a document may repeat a field under any
 * number of aliases (RequestBudget), and every message is paid for. The admin asks for one.
 */
const CREA_CHATS_MAX_PER_REQUEST = 1

// Nothing sent is the moderation's chat: an admin from before the support's chat names none.
const chatKindSchema = v.nullish(v.picklist(['moderation', 'support']), 'moderation')

/**
 * The chat a request is about, counted in the request's budget. The support's chat is for whoever
 * handles support requests: its right comes on top of the one for Crea.
 */
function enterChat(context: Context, kind?: string | null): CreaChatKind {
  const served = ++context.requestBudget.creaChatsServed
  if (served > CREA_CHATS_MAX_PER_REQUEST) {
    throw new LogError('Too many conversations with Crea asked for at once', served)
  }
  const chat = v.parse(chatKindSchema, kind)
  if (chat === 'support' && !context.role?.hasRight(RIGHTS.MANAGE_SUPPORT_TICKETS)) {
    throw new LogError('401 Unauthorized')
  }
  return chat
}

/**
 * CreaChat — the moderator's running exchange with Crea in the admin chat window.
 *
 * This is the other half of Crea: the contribution window judges one contribution at a
 * time, this one carries a conversation. The moderator pastes a contribution, copies
 * Crea's draft to the participant, pastes the answer back, and Crea reformulates. The
 * evaluation resolver cannot do that by construction.
 *
 * There are two of them, each with a conversation, a prompt and rights of its own: the one of the
 * contributions page, and the one of the support page, where Crea drafts the answer to a request
 * (crea/support/prompt.ts).
 */
@Resolver()
export class CreaChatResolver {
  /** The moderator's current conversation, or an empty list when there is none. */
  @Authorized([RIGHTS.AI_SEND_MESSAGE])
  @Query(() => [CreaChatMessage])
  async resumeChat(
    @Ctx() context: Context,
    @Arg('kind', () => String, { nullable: true }) kind?: string | null,
  ): Promise<CreaChatMessage[]> {
    const chat = enterChat(context, kind)
    if (!AnthropicClient.getInstance()) {
      return [CreaChatMessage.error('api_inactive')]
    }
    const thread = await findActiveThread(getUser(context).id, chat)
    if (!thread) {
      return []
    }
    return thread.turns.map(
      (turn) => new CreaChatMessage(turn.content, turn.role, thread.id, turn.costUsd),
    )
  }

  /** Throws away the whole conversation, so the next message starts fresh. */
  @Authorized([RIGHTS.AI_SEND_MESSAGE])
  @Mutation(() => Boolean)
  async deleteThread(@Arg('threadId') threadId: string, @Ctx() context: Context): Promise<boolean> {
    const id = Uuid.fromString(threadId)
    return id ? deleteOwnThread(id, getUser(context).id) : false
  }

  /**
   * Sends one message and returns Crea's answer. The whole conversation so far travels
   * to the API with it — the Messages API keeps no state — and both new turns are
   * appended to the stored thread afterwards.
   */
  @Authorized([RIGHTS.AI_SEND_MESSAGE])
  @Mutation(() => CreaChatMessage)
  async sendMessage(
    @Arg('input') { message, threadId, kind }: CreaChatInput,
    @Ctx() context: Context,
  ): Promise<CreaChatMessage> {
    const chat = enterChat(context, kind)
    const client = AnthropicClient.getInstance()
    if (!client) {
      return CreaChatMessage.error('api_inactive')
    }
    const user = getUser(context)

    let turns: CreaChatTurn[] = []
    let ownThreadId: Uuid | undefined
    if (threadId?.length) {
      const id = Uuid.fromString(threadId)
      // Scoped to the owner: a thread id is an identifier, not a permission.
      const thread = id ? await findOwnThread(id, user.id, chat) : undefined
      if (!thread) {
        return CreaChatMessage.error('thread_not_found')
      }
      ownThreadId = thread.id
      turns = thread.turns
    }

    const support = chat === 'support'
    const systemPrompt = support
      ? supportPrompt((await dbSelectNewestCreaSupportRules())?.text ?? '')
      : [buildCreaChatSystemPrompt()]
    // The day goes with a request, whose letter may have to reckon with a deadline -- beside the
    // message, not in the prompt: there it would empty the cache every night.
    const asked = support
      ? `Heute ist der ${new Date().toISOString().slice(0, 10)}.\n\n${message}`
      : message

    let answer: string
    let costUsd: number | null
    try {
      ;({ answer, costUsd } = await client.chatWithCrea(
        systemPrompt,
        historyForRequest(turns),
        asked,
      ))
    } catch (error) {
      logger.error('creachat: the call to Crea failed', error)
      return CreaChatMessage.error(
        error instanceof CreaTruncatedError ? 'output_too_long' : 'send_failed',
      )
    }
    // An empty answer would be stored and replayed on every later turn, and the API
    // rejects an empty content block - so one empty answer would wedge the thread for
    // good. Treat it as a failed call instead and leave the transcript as it was.
    if (!answer.trim()) {
      logger.error('creachat: Crea answered with empty text')
      return CreaChatMessage.error('send_failed')
    }

    // The thread is opened only now that there is something to put in it. Opened before
    // the call, every failed attempt would leave an empty row behind, and the next
    // resume would hand the moderator that orphan instead of the chat he was in.
    const activeThreadId = ownThreadId ?? (await createThread(user.id, chat))
    if (!activeThreadId) {
      return CreaChatMessage.error('send_failed')
    }

    try {
      await appendTurns(activeThreadId, user.id, [
        { role: 'user', content: message },
        { role: 'assistant', content: answer, costUsd },
      ])
    } catch (error) {
      // The answer is written and paid for: the moderator gets it all the same. Of the failure only
      // its code is logged, because the message of a failed query holds the whole conversation.
      logger.error('creachat: the exchange was not stored', driverCodeOfFailedQuery(error))
    }
    return new CreaChatMessage(answer, 'assistant', activeThreadId, costUsd)
  }
}
