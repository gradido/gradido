// AI-GENERATED — not an architecture reference
import { chatImageProblemWords, openChatImage } from '@frontend/utils/chatImage'
import { CHAT_IMAGE_UNEDITED } from '@frontend/utils/chatImageEdit'
import { type ChosenPicture, pictureInput } from '@frontend/utils/messagePicture'
import { pastedImage } from '@frontend/utils/pastedImage'
import m from 'mithril'
import { t } from '@/i18n'

/** The picture that goes with the next message: one, kept whole until it is sent. */
export class PictureDraft {
  chosen: ChosenPicture | null = null
  /** a picture is being opened: a message sent now would go without it */
  opening = false
  /** the message is on its way: what is chosen now would be lost with what was sent */
  held = false
  /** why the last one could not be opened, in words */
  problem = ''
  // the newest one counts, however long the one before takes
  #round = 0

  async open(file: File) {
    const round = ++this.#round
    this.problem = ''
    this.opening = true
    try {
      const source = await openChatImage(file)
      if (round === this.#round) {
        this.chosen = { source, edit: CHAT_IMAGE_UNEDITED }
      }
    } catch (error) {
      if (round === this.#round) {
        this.problem = chatImageProblemWords((error as { problem?: string }).problem ?? 'FORMAT', t)
      }
    } finally {
      if (round === this.#round) {
        this.opening = false
      }
      m.redraw()
    }
  }

  /** Takes a paste that is a picture and no words, as the chat does. */
  readonly onpaste = (event: ClipboardEvent) => {
    const file = this.held ? null : pastedImage(event)
    if (file) {
      event.preventDefault()
      this.open(file)
    }
  }

  clear() {
    this.#round++
    this.chosen = null
    this.opening = false
    this.problem = ''
  }

  /** The picture made small, as the server takes it; throws where it does not become small enough. */
  input() {
    return pictureInput(this.chosen)
  }
}
