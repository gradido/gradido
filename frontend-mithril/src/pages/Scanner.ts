// AI-GENERATED — not an architecture reference
import './Scanner.css'
import CONFIG from '@frontend/config'
import m from 'mithril'
import * as v from 'valibot'
import { QrCamera } from '@/browser/QrCamera'
import { ToolHead } from '@/components/layout/dashboard/ToolHead'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { icon } from '@/components/ui/icon'
import { type ScanTarget, scanTarget } from '@/data/ScanTarget.logic'
import { t } from '@/i18n'
import { freshParkedAmount } from '@/store/calculator'
import { scannerOpened } from '@/store/TabStore'
import cellphone from '~icons/mdi/cellphone'
import keyboard from '~icons/mdi/keyboard-outline'
import web from '~icons/mdi/web'

// The wallet's own codes name the community's host; the browser may have it open under another.
const OWN_HOSTS = [location.host, new URL(CONFIG.COMMUNITY_URL).host]

// how long "no Gradido code" stands
const UNKNOWN_NOTE_MS = 2500
// how long a code answered already is not answered again: it may still be in the picture
const QUIET_MS = 3000

const FOREIGN_TITLE = {
  thankYouCard: () => t('scanner.foreign.thank-you-card'),
  cheque: () => t('scanner.foreign.cheque'),
  gradidoCard: () => t('scanner.foreign.gradido-card'),
}

const REFUSAL_TITLE = {
  denied: () => t('scanner.denied.title'),
  unavailable: () => t('scanner.unavailable.title'),
  noDetector: () => t('wait.failed'),
}

const typedCodeSchema = v.object({
  code: v.pipe(
    v.string(),
    v.transform((typed) => scanTarget(typed, OWN_HOSTS)),
    v.custom<ScanTarget>(Boolean, () => t('scanner.manual.invalid')),
  ),
})

/**
 * Reads every code of Gradido: thank-you card, cheque, Gradido card. One of this community opens
 * at once. One of another community asks first, and names the host: a sticker over the real code
 * looks the same in the picture, and leads out of this wallet. All else is never opened.
 * Where there is no camera, the code is typed in or read with the phone's own.
 */
export class Scanner implements m.ClassComponent {
  // Browsers that ask for the camera at every start: from the second on, how to end it.
  readonly #openedBefore = scannerOpened.state === true
  #camera?: QrCamera
  #foreign?: ScanTarget
  #typing = false
  #unknown = false
  #unknownTimer?: ReturnType<typeof setTimeout>
  #lastCode?: string
  #quietUntil = 0

  oninit() {
    scannerOpened.set(true)
  }

  onremove() {
    clearTimeout(this.#unknownTimer)
  }

  #read(code: string) {
    if (code === this.#lastCode && Date.now() < this.#quietUntil) {
      return
    }
    this.#lastCode = code
    const target = scanTarget(code, OWN_HOSTS)
    if (target) {
      this.#lead(target)
      return
    }
    this.#quietUntil = Date.now() + QUIET_MS
    this.#unknown = true
    clearTimeout(this.#unknownTimer)
    this.#unknownTimer = setTimeout(() => {
      this.#unknown = false
      m.redraw()
    }, UNKNOWN_NOTE_MS)
  }

  /** Scanned or typed: a sticker may as well tell what to type. */
  #lead(target: ScanTarget) {
    if (target.foreign) {
      this.#hold({ foreign: target })
    } else {
      // at once, not as the page goes: it would read the code again until then
      this.#camera?.stop()
      m.route.set(target.path)
    }
  }

  /** Reads no code while one of the two sheets is open over the picture; without one, reads on. */
  #hold({ foreign, typing = false }: { foreign?: ScanTarget; typing?: boolean }) {
    this.#foreign = foreign
    this.#typing = typing
    if (this.#camera) {
      this.#camera.paused = typing || foreign !== undefined
    }
    if (typing) {
      // who types the code needs no camera: opened again with the first look after it
      this.#camera?.release()
    }
  }

  /** The viewfinder comes back, and opens a camera of its own. */
  #retry() {
    this.#camera = undefined
    this.#hold({})
  }

  #typedCode() {
    return m(
      Form<typeof typedCodeSchema>,
      {
        schema: typedCodeSchema,
        onsubmit: ({ code }) => this.#lead(code),
        submitPlaceClass: 'w-100',
        submitBusyButton: m(
          BusyButton,
          { class: 'btn-gradido w-100', 'data-test': 'scanner-manual-submit' },
          t('scanner.manual.submit'),
        ),
      },
      m(Field, {
        label: t('scanner.manual.label'),
        name: 'code',
        schema: typedCodeSchema.entries.code,
        inputmode: 'url',
        // upper and lower case tell codes apart: no keyboard is to "correct" them
        autocapitalize: 'none',
        autocorrect: 'off',
        spellcheck: false,
      }),
    )
  }

  #viewfinder() {
    return [
      m(
        '.scanner-frame',
        m('video.scanner-video', {
          muted: true,
          playsinline: true,
          oncreate: ({ dom }: m.VnodeDOM & { dom: HTMLVideoElement }) => {
            this.#camera = new QrCamera(dom, (code) => this.#read(code))
          },
          onremove: () => this.#camera?.stop(),
        }),
        m('span.scanner-corner.scanner-corner-tl', { 'aria-hidden': 'true' }),
        m('span.scanner-corner.scanner-corner-tr', { 'aria-hidden': 'true' }),
        m('span.scanner-corner.scanner-corner-bl', { 'aria-hidden': 'true' }),
        m('span.scanner-corner.scanner-corner-br', { 'aria-hidden': 'true' }),
      ),
      m('.scanner-hint', { 'data-test': 'scanner-hint' }, t('scanner.hint')),
      m(
        'button.scanner-manual-link',
        {
          type: 'button',
          'data-test': 'scanner-manual-open',
          onclick: () => this.#hold({ typing: true }),
        },
        t('scanner.manual.open'),
      ),
      this.#openedBefore &&
        m(
          '.scanner-permission-hint',
          { 'data-test': 'scanner-permission-hint' },
          t('scanner.permission-hint'),
        ),
      this.#unknown &&
        m(
          '.scanner-unknown',
          { role: 'status', 'data-test': 'scanner-unknown' },
          t('scanner.no-gradido-code'),
        ),
    ]
  }

  #withoutCamera(refusal: NonNullable<QrCamera['refusal']>) {
    return m(
      '.scanner-denied',
      { 'data-test': 'scanner-denied' },
      m('.scanner-denied-title', REFUSAL_TITLE[refusal]()),
      refusal === 'denied' && m('.scanner-denied-help', t('scanner.denied.help')),
      refusal === 'noDetector' &&
        m(
          'button.btn.btn-gradido.w-100',
          { type: 'button', 'data-test': 'scanner-retry', onclick: () => this.#retry() },
          t('wait.retry'),
        ),
      m(
        '.scanner-way-card',
        m(
          '.scanner-way-title',
          icon(cellphone, { class: 'scanner-way-icon' }),
          t('scanner.system-camera.title'),
        ),
        m('.scanner-way-text', t('scanner.system-camera.text')),
        freshParkedAmount() &&
          m(
            '.scanner-way-parked',
            { 'data-test': 'scanner-parked-waiting' },
            t('scanner.system-camera.parked'),
          ),
      ),
      m(
        '.scanner-way-card',
        m(
          '.scanner-way-title',
          icon(keyboard, { class: 'scanner-way-icon' }),
          t('scanner.manual.open'),
        ),
        this.#typedCode(),
      ),
    )
  }

  #foreignSheet({ kind, foreign }: ScanTarget) {
    return m(
      '.scanner-sheet',
      { 'data-test': 'scanner-foreign' },
      m('.scanner-sheet-title', icon(web, { class: 'scanner-sheet-icon' }), FOREIGN_TITLE[kind]()),
      m('.scanner-sheet-host', { 'data-test': 'scanner-foreign-host' }, foreign?.host),
      m(
        'a.btn.btn-gradido.w-100',
        {
          href: foreign?.href,
          'data-test': 'scanner-foreign-open',
          onclick: () => this.#camera?.stop(),
        },
        t('scanner.foreign.open'),
      ),
      m(
        'button.scanner-sheet-dismiss',
        {
          type: 'button',
          'data-test': 'scanner-foreign-continue',
          onclick: () => {
            this.#quietUntil = Date.now() + QUIET_MS
            this.#hold({})
          },
        },
        t('scanner.foreign.continue'),
      ),
    )
  }

  view() {
    const refusal = this.#camera?.refusal
    return m(
      '.scanner',
      m(ToolHead, { title: t('scanner.title') }),
      refusal ? this.#withoutCamera(refusal) : this.#viewfinder(),
      this.#foreign && this.#foreignSheet(this.#foreign),
      this.#typing &&
        !refusal &&
        m(
          '.scanner-sheet',
          { 'data-test': 'scanner-manual' },
          this.#typedCode(),
          m(
            'button.scanner-sheet-dismiss',
            {
              type: 'button',
              'data-test': 'scanner-manual-close',
              onclick: () => this.#hold({}),
            },
            t('scanner.manual.close'),
          ),
        ),
    )
  }
}
