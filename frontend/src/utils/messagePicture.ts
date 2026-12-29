// AI-GENERATED — not an architecture reference
import { chatImageProblemWords, encodeChatImage, type openChatImage } from './chatImage'
import type { CHAT_IMAGE_UNEDITED } from './chatImageEdit'

/** A picture chosen for a message: as chosen, decoded and whole, and what was done to it. */
export interface ChosenPicture {
  source: Awaited<ReturnType<typeof openChatImage>>
  edit: typeof CHAT_IMAGE_UNEDITED
}

/** A picture as it is sent: the server's ChatImageInput. */
export interface PictureInput {
  data: string
  width: number
  height: number
}

/** The picture made small for sending, as a chat message's is; none where none was chosen. */
export async function pictureInput(chosen: ChosenPicture | null): Promise<PictureInput | null> {
  if (!chosen) {
    return null
  }
  const { data, width, height } = await encodeChatImage(chosen.source, chosen.edit)
  return { data, width, height }
}

/**
 * What the member reads where a message failed over its picture -- it did not become small enough,
 * or the server did not take it. Null for every other failure.
 */
export function pictureFailure(t: (key: string) => string, error: unknown): string | null {
  if (typeof error !== 'object' || error === null) {
    return null
  }
  if ('problem' in error && typeof error.problem === 'string') {
    return chatImageProblemWords(error.problem, t)
  }
  return 'message' in error &&
    typeof error.message === 'string' &&
    error.message.includes('CHAT_IMAGE_NOT_ACCEPTED')
    ? t('chatThread.imageNotAccepted')
    : null
}
