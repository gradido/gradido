// AI-GENERATED — not an architecture reference
import { ChatImageError, chatImageProblemWords, openChatImage } from '@frontend/utils/chatImage'
import { CHAT_IMAGE_UNEDITED } from '@frontend/utils/chatImageEdit'
import {
  type ChosenPicture,
  type PictureInput,
  pictureFailure,
  pictureInput,
} from '@frontend/utils/messagePicture'
import { pastedImage } from '@frontend/utils/pastedImage'
import m from 'mithril'
import * as v from 'valibot'
import { toastError } from '@/components/ui/Toasts'
import { t } from '@/i18n'
import { fileLinkSchema, type OwnContribution } from '@/schema'
import { contributionPicture } from './pictureQueries'

// the picture a contribution has, as the file it could have been chosen as
async function storedPicture(imageUuid: string) {
  const answer = await contributionPicture({ imageUuid })
  if (!answer.success || !answer.value) {
    throw new ChatImageError('MISSING')
  }
  const jpeg = Uint8Array.from(atob(answer.value.split(',')[1]), (char) => char.charCodeAt(0))
  return new File([jpeg], 'picture.jpg', { type: 'image/jpeg' })
}

/**
 * What goes beside the words of a form, kept until it is sent: one picture, kept whole, and the
 * link to a file. The change of a contribution starts with what the contribution has.
 */
export class AttachmentsDraft {
  chosen: ChosenPicture | null = null
  /** a picture is being opened: the form sent now would go without it */
  opening = false
  /** the form is on its way: what is attached now would be lost with what was sent */
  held = false
  /** why the last picture could not be opened, in words */
  problem = ''
  /** what is typed into "Link zur Datei" */
  fileLink: string
  /** the field for it stands: the hint to SwissTransfer was opened, or a link was there */
  linkShown: boolean
  // the picture the contribution has, as it was opened: untouched it is not sent again
  #stored: ChosenPicture | null = null
  #hasStored: boolean
  // what stood there was taken off, also where the one the contribution has never came
  #removed = false
  // the newest one counts, however long the one before takes
  #round = 0

  constructor(contribution?: Pick<OwnContribution, 'image' | 'fileLink'>) {
    this.fileLink = contribution?.fileLink ?? ''
    this.linkShown = this.fileLink !== ''
    this.#hasStored = !!contribution?.image
    if (contribution?.image) {
      this.open(storedPicture(contribution.image.imageUuid)).then((picture) => {
        this.#stored = picture
      })
    }
  }

  /** The link as it is sent, null where there is none. */
  get link() {
    return this.fileLink.trim() || null
  }

  get #linkFits() {
    return v.is(fileLinkSchema(), this.fileLink)
  }

  /** Whether the form may be sent, as far as what is attached goes. */
  get ready() {
    return !this.opening && this.#linkFits
  }

  /** How many of the `max` characters of a message its words may have, with the link under them. */
  wordsMax(max: number) {
    return this.link && this.#linkFits ? max - this.link.length - 1 : max
  }

  /** The picture as it is chosen now; null where it could not be opened or a newer one came. */
  async open(file: File | Promise<File>) {
    const round = ++this.#round
    this.problem = ''
    this.opening = true
    try {
      const source = await openChatImage(await file)
      if (round === this.#round) {
        this.chosen = { source, edit: CHAT_IMAGE_UNEDITED }
        this.#removed = false
        return this.chosen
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
    return null
  }

  /** Takes a paste that is a picture and no words, as the chat does. */
  readonly onpaste = (event: ClipboardEvent) => {
    const file = this.held ? null : pastedImage(event)
    if (file) {
      event.preventDefault()
      this.open(file)
    }
  }

  removePicture() {
    this.#round++
    this.chosen = null
    this.#removed = this.#hasStored
    this.opening = false
    this.problem = ''
  }

  clear() {
    this.removePicture()
    this.#stored = null
    this.#hasStored = false
    this.#removed = false
    this.fileLink = ''
    this.linkShown = false
  }

  /**
   * Holds the draft while `send` runs, which is handed the picture made small, as the server takes
   * it: null where the contribution's own was taken off, undefined where nothing changes. One that
   * does not become small enough is said, and nothing is sent.
   */
  async send(send: (image: PictureInput | null | undefined) => Promise<unknown>) {
    this.held = true
    try {
      const untouched = this.chosen === this.#stored && !this.#removed
      await send(untouched ? undefined : await pictureInput(this.chosen))
    } catch (error) {
      toastError(pictureFailure(t, error) ?? t('support.failed'))
    } finally {
      this.held = false
    }
  }
}
