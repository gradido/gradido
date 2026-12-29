// AI-GENERATED — not an architecture reference
import { ref } from 'vue'
import { openChatImage } from '@/utils/chatImage'
import { CHAT_IMAGE_UNEDITED } from '@/utils/chatImageEdit'
import type { ChosenPicture } from '@/utils/messagePicture'

/**
 * A picture chosen for a message -- in the device's picker, or pasted --, opened for it: decoded,
 * kept whole and not edited yet, and handed to `take`. One mechanism for the chat's bar and for the
 * forms of contributions and support requests (useAttachments).
 *
 * Only the newest one counts: a large photo still being opened does not take the place of the one
 * chosen after it.
 */
export function usePictureOpening(take: (picture: ChosenPicture) => void) {
  const opening = ref(false)
  /** Why the last one could not be opened (ChatImageError), or null; one chosen before it stays. */
  const problem = ref<string | null>(null)
  let round = 0

  /** Answers what it handed to `take`; null where a newer one came or it could not be opened. */
  const open = async (file: File | Promise<File>): Promise<ChosenPicture | null> => {
    const own = ++round
    problem.value = null
    opening.value = true
    try {
      const picture = { source: await openChatImage(await file), edit: CHAT_IMAGE_UNEDITED }
      if (own === round) {
        take(picture)
        return picture
      }
    } catch (error) {
      if (own === round) {
        problem.value = (error as { problem?: string } | null)?.problem ?? 'FORMAT'
      }
    } finally {
      if (own === round) {
        opening.value = false
      }
    }
    return null
  }

  /** The picture the device's picker answered with. */
  const choose = (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    // emptied, so that the same file chosen again is a change again
    input.value = ''
    if (file) {
      open(file)
    }
  }

  /** None on its way, and nothing said of the last one. */
  const forget = () => {
    round += 1
    problem.value = null
    opening.value = false
  }

  return { opening, problem, open, choose, forget }
}
