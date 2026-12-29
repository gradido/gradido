// AI-GENERATED — not an architecture reference
import m from 'mithril'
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

/** The picture that goes with the next message or note: one, small as it is sent. */
export class PictureDraft {
  chosen: PictureInput | null = null
  /** a picture is being made small: a message sent now would go without it */
  opening = false
  /** the message is on its way: what is chosen now would be lost with what was sent */
  held = false
  /** why the last one cannot go, in words */
  problem = ''
  // the newest one counts, however long the one before takes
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

  clear() {
    this.round++
    this.chosen = null
    this.opening = false
    this.problem = ''
  }
}
