// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { qrDetector } from './qrDetector'
import { repeatWhileVisible } from './timer'

// a look at the picture: often enough for a till, and easy on the battery over a market day
const LOOK_EVERY_MS = 100
// A second of looks that failed: a browser's own detector may be there and never work. Then the
// fetched one has its turn, for as long.
const FAILED_LOOKS = 10
// Not at once: where the camera was let go, an iPhone asks for the permission again, and every
// look at another app would cost a question.
const RELEASE_HIDDEN_AFTER_MS = 30_000

/**
 * The camera in a `<video>`, and the QR codes it sees. It looks while the page is seen, and lets
 * go of the camera in `stop`, and where the page is out of sight for long.
 */
export class QrCamera {
  /**
   * Why nothing is read: the member said no, there is no camera to be had, or the detector could
   * not be loaded or never worked. It is final: another try is another `QrCamera`.
   */
  refusal?: 'denied' | 'unavailable' | 'noDetector'
  /** The picture goes on, its codes are not read. */
  paused = false

  #camera?: Promise<MediaStream>
  #detector?: ReturnType<typeof qrDetector>
  #failedLooks = 0
  #looking = false
  #stopLooking?: () => void
  #releaseTimer?: ReturnType<typeof setTimeout>

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly oncode: (code: string) => void,
  ) {
    this.#stopLooking = repeatWhileVisible(LOOK_EVERY_MS, () => this.#look())
    document.addEventListener('visibilitychange', this.#onvisibilitychange)
  }

  stop() {
    this.#stopLooking?.()
    document.removeEventListener('visibilitychange', this.#onvisibilitychange)
    clearTimeout(this.#releaseTimer)
    this.release()
  }

  readonly #onvisibilitychange = () => {
    clearTimeout(this.#releaseTimer)
    if (document.hidden) {
      this.#releaseTimer = setTimeout(() => this.release(), RELEASE_HIDDEN_AFTER_MS)
    }
  }

  /** Lets go of the camera: the next look, at once where it is not `paused`, opens it again. */
  release() {
    // also one that is still asked for: stopped as it comes
    this.#camera?.then(
      (stream) => stream.getTracks().forEach((track) => track.stop()),
      () => undefined,
    )
    this.#camera = undefined
    this.video.srcObject = null
  }

  #refuse(refusal: NonNullable<QrCamera['refusal']>) {
    this.stop()
    // the first one counts: camera and detector are asked for at once
    this.refusal ??= refusal
    m.redraw()
  }

  // One look at a time. The first one opens the camera, as does the first after a release.
  async #look() {
    if (this.#looking || this.paused) {
      return
    }
    this.#looking = true
    this.#camera ??= openCamera()
    const camera = this.#camera
    try {
      const detector = await this.#show(camera)
      // no picture yet, or released meanwhile
      if (!detector || camera !== this.#camera || this.video.readyState < 2) {
        return
      }
      const code = await this.#read(detector)
      if (code && camera === this.#camera && !this.paused && !document.hidden) {
        this.oncode(code)
        m.redraw()
      }
    } finally {
      this.#looking = false
    }
  }

  /** Puts the camera's picture into the video; gives the detector, none where there is no picture. */
  async #show(camera: Promise<MediaStream>) {
    this.#detector ??= qrDetector(this.#failedLooks >= FAILED_LOOKS).catch((error) => {
      this.#refuse('noDetector')
      throw error
    })
    try {
      const [stream, detector] = await Promise.all([camera, this.#detector])
      if (camera === this.#camera && this.video.srcObject !== stream) {
        this.video.srcObject = stream
        await this.video.play()
      }
      return detector
    } catch (error) {
      // a release ends what was under way, and a detector that failed has refused already
      if (camera === this.#camera) {
        const denied = error instanceof DOMException && error.name === 'NotAllowedError'
        this.#refuse(denied ? 'denied' : 'unavailable')
      }
      return undefined
    }
  }

  async #read(detector: Awaited<ReturnType<typeof qrDetector>>) {
    try {
      const [code] = await detector.detect(this.video)
      this.#failedLooks = 0
      return code?.rawValue
    } catch {
      this.#failedLooks++
      if (this.#failedLooks === FAILED_LOOKS) {
        this.#detector = undefined
      } else if (this.#failedLooks === 2 * FAILED_LOOKS) {
        this.#refuse('noDetector')
      }
      return undefined
    }
  }
}

// `async`: without TLS there are no `mediaDevices`, and that is a refusal as well
async function openCamera() {
  // `ideal`: a desk has no camera at its back
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
}
