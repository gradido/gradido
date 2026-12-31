// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { FILE_LINK, FILE_LINK_MAX_CHARS, withFileLink } from 'shared/browser'
import { t } from '@/i18n'
import {
  messagePicture,
  PictureError,
  type PictureInput,
  type PictureProblem,
  pastedPicture,
} from '@/utils/messagePicture'

const problemWords = (problem: PictureProblem) =>
  ({
    tooLarge: t('picture.tooLarge'),
    heic: t('picture.heic'),
    format: t('picture.format'),
    tooBig: t('picture.tooBig'),
  })[problem]

/**
 * What goes with the words of the next message or note: one picture, small as it is sent, and the
 * link to a file, which is sent under the words. The words are the form's; what the two make
 * together is told here, the same for every form.
 */
export class AttachmentsDraft {
  chosen: PictureInput | null = null
  /** a picture is being made small: a message sent now would go without it */
  opening = false
  /** the message is on its way: what is chosen now would be lost with what was sent */
  held = false
  /** why the last picture cannot go, in words */
  problem = ''
  /** what is typed into "Link zur Datei" */
  fileLink = ''
  /** the field for it stands: the hint to SwissTransfer was opened */
  linkShown = false
  // the newest picture counts, however long the one before takes
  private round = 0

  async open(file: File) {
    const round = ++this.round
    this.problem = ''
    this.opening = true
    let chosen = this.chosen
    let problem = ''
    try {
      chosen = await messagePicture(file)
    } catch (error) {
      problem = problemWords(error instanceof PictureError ? error.problem : 'format')
    }
    if (round === this.round) {
      this.chosen = chosen
      this.problem = problem
      this.opening = false
      m.redraw()
    }
  }

  readonly onpaste = (event: ClipboardEvent) => {
    const file = this.held ? undefined : pastedPicture(event)
    if (file) {
      event.preventDefault()
      this.open(file)
    }
  }

  clearPicture() {
    this.round++
    this.chosen = null
    this.opening = false
    this.problem = ''
  }

  clear() {
    this.clearPicture()
    this.fileLink = ''
    this.linkShown = false
  }

  /** Why what is typed as a link cannot go, in words; '' where it can, or nothing is typed. */
  get linkProblem() {
    const link = this.fileLink.trim()
    if (link && !FILE_LINK.test(link)) {
      return t('fileTransfer.notALink')
    }
    return link.length > FILE_LINK_MAX_CHARS
      ? t('support.tooLong', { max: FILE_LINK_MAX_CHARS })
      : ''
  }

  /** Whether a form may be sent, as far as the attachments go. */
  get ready() {
    return !this.opening && !this.linkProblem
  }

  /** The message as it is sent: the words, without the blanks around them, and the link below. */
  message(words: string) {
    return withFileLink(words.trim(), this.fileLink.trim())
  }

  /** Whether there is nothing to send with these words: none, no link and no picture. */
  empty(words: string) {
    return !this.message(words) && !this.chosen
  }

  /** What to say where words and link together pass `max`, counted as the server does, by code points. */
  tooLong(words: string, max: number) {
    return Array.from(this.message(words)).length > max ? t('support.tooLong', { max }) : ''
  }
}
