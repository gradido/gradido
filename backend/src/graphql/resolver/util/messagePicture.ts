// AI-GENERATED — not an architecture reference
import { ChatImageInput } from '@input/ChatImageInput'
import type { ChatMessageImageAccepted } from 'core'
import { Uuid, uuidv4Schema } from 'shared'
import * as v from 'valibot'
import { CHAT_IMAGES_MAX_PER_REQUEST } from '@/data/ChatConversation.logic'
import type { Context } from '@/server/context'
import { LogError } from '@/server/LogError'
import { acceptedPicture } from './chatRequest'

/** A picture as it is filed with a message: encoded by this server, with the name to fetch it by. */
export interface MessagePicture extends ChatMessageImageAccepted {
  imageUuid: Uuid
}

/** The picture that came with a message, where one did, checked as a chat picture is, and named. */
export async function receivedPicture(
  image: ChatImageInput | null,
  context: Context,
): Promise<MessagePicture | null> {
  return image && { ...(await acceptedPicture(image, context)), imageUuid: Uuid.v4() }
}

/**
 * The answer of a query that hands out one picture of a message: base64, or null for whatever
 * `find` does not give this caller -- also where `imageUuid` is no uuid. `find` holds the rule of
 * who may see it.
 *
 * ⛔ Counted in the HTTP request's budget before anything is read, over every kind of message: a
 * document may repeat a field under any number of aliases, up to 35 KB a picture. The count also
 * keeps the answer out of the log (plugins.ts).
 */
export async function pictureAnswer(
  imageUuid: string,
  context: Context,
  find: (imageUuid: Uuid) => Promise<Buffer | null>,
): Promise<string | null> {
  context.requestBudget.chatImagesServed += 1
  const served = context.requestBudget.chatImagesServed
  if (served > CHAT_IMAGES_MAX_PER_REQUEST) {
    throw new LogError('Too many chat pictures requested at once', served)
  }
  const parsed = v.safeParse(uuidv4Schema, imageUuid)
  const picture = parsed.success ? await find(parsed.output) : null
  return picture?.toString('base64') ?? null
}
