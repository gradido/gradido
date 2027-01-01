// AI-GENERATED — not an architecture reference
import './ThankYouGreeting.css'
import { LINK_VALID_DAYS, linkAmountMax } from '@frontend/constants'
import { chatImageProblemWords, chatImageRefusal } from '@frontend/utils/chatImage'
import { greetingMemo } from '@frontend/utils/thankYouGreeting'
import { THANK_YOU_MOTIF_KEYS, thankYouMotif } from '@frontend/utils/thankYouMotifs'
import {
  encodeThankYouPictures,
  openThankYouRenditions,
  thankYouPictureInput,
} from '@frontend/utils/thankYouPicture'
import m from 'mithril'
import { THANK_YOU_LINE_MAX_CHARS, THANK_YOU_RECIPIENT_NAME_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { backOrOverview } from '@/browser/back'
import { GreetingDone } from '@/components/greeting/GreetingDone'
import { type GreetingPhoto, PictureChoice } from '@/components/greeting/PictureChoice'
import { GreetingSheet } from '@/components/redeem/GreetingSheet'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { type LinkDraft, linkDraft } from '@/data/linkDraft'
import { greetingParts } from '@/data/Redeem.logic'
import { balance } from '@/data/Resource'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { thankYouGreetingPictureRenditions } from '@/graphql/pictures'
import { addThankYouGreetingPicture, createTransactionLink } from '@/graphql/transactionLinks'
import { n, t } from '@/i18n'
import {
  amountSchema,
  type CreatedLink,
  createdLinkSchema,
  type Greeting,
  greetingRenditionsSchema,
  memoSchema,
} from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

const STEPS = ['picture', 'words', 'preview'] as const
type Step = (typeof STEPS)[number] | 'done'

const STEP_NAMES: Record<(typeof STEPS)[number], () => string> = {
  picture: () => t('thank-you-greeting.step.picture'),
  words: () => t('thank-you-greeting.step.words'),
  preview: () => t('thank-you-greeting.step.preview'),
}

// the step and the number of the greeting in the address: a later step or greeting than the
// page holds is none it can show
const stepSchema = v.fallback(v.picklist(['picture', 'words', 'preview', 'done']), 'picture')
const greetingNumberSchema = v.fallback(
  v.pipe(v.optional(v.string(), '1'), v.regex(/^[1-9]\d{0,5}$/), v.transform(Number)),
  Number.NaN,
)

const LINES = {
  help: () => t('thank-you-greeting.line.help'),
  talk: () => t('thank-you-greeting.line.talk'),
  time: () => t('thank-you-greeting.line.time'),
  effort: () => t('thank-you-greeting.line.effort'),
  'just-so': () => t('thank-you-greeting.line.just-so'),
  encouragement: () => t('thank-you-greeting.line.encouragement'),
  appreciation: () => t('thank-you-greeting.line.appreciation'),
  joy: () => t('thank-you-greeting.line.joy'),
  welcome: () => t('thank-you-greeting.line.welcome'),
  birthday: () => t('thank-you-greeting.line.birthday'),
  recovery: () => t('thank-you-greeting.line.recovery'),
  farewell: () => t('thank-you-greeting.line.farewell'),
}
type LineKey = keyof typeof LINES

const LINE_GROUPS: { name: string; title: () => string; lines: LineKey[] }[] = [
  {
    name: 'for-something',
    title: () => t('thank-you-greeting.group.for-something'),
    lines: ['help', 'talk', 'time', 'effort'],
  },
  {
    name: 'just-so',
    title: () => t('thank-you-greeting.group.just-so'),
    lines: ['just-so', 'encouragement', 'appreciation', 'joy'],
  },
  {
    name: 'occasion',
    title: () => t('thank-you-greeting.group.occasion'),
    lines: ['welcome', 'birthday', 'recovery', 'farewell'],
  },
]
const QUICK_LINES: LineKey[] = ['help', 'talk', 'just-so', 'joy']
const OWN = 'own'

// how long the photo of a duplicated greeting is waited for, before the page says it did not come
const PHOTO_TAKEOVER_MAX_MS = 15_000

function backArrow() {
  return m(
    'svg',
    {
      viewBox: '0 0 20 20',
      width: 22,
      height: 22,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    m('path', { d: 'M12 5l-5 5 5 5' }),
  )
}

function passedMark() {
  return m(
    'svg',
    {
      viewBox: '0 0 20 20',
      width: 14,
      height: 14,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    m('path', { d: 'M5 10.5l3.5 3.5L15 7' }),
  )
}

/** What the member wrote, kept for the next greeting ("Noch einen"). */
type Written = {
  motif: string | null
  photo: GreetingPhoto | null
  lineChoice: LineKey | typeof OWN | null
  ownLine: string
  words: string
  amount: string
}

/**
 * Writing a thank-you greeting, a step per address (`?step=`): the picture, the words and the
 * Gradido, the card as the other person will see it. "Fertigstellen" makes the link, and the
 * page shows the ways to hand it on. A step not reached yet leads to the first; once the link is
 * made, back leads to the list -- a second link is not made by the way back. "Noch einen" starts
 * the next greeting with the same words, under its own number (`&greeting=`), whose steps the
 * earlier ones are not.
 */
export class ThankYouGreeting implements m.ClassComponent {
  #motif: string | null = THANK_YOU_MOTIF_KEYS[0]
  #photo: GreetingPhoto | null = null
  #recipientName = ''
  #lineChoice: LineKey | typeof OWN | null = null
  #ownLine = ''
  #words = ''
  #amount = ''
  #allLinesOpen = false
  // "Weiter" was pressed: what is wrong is said from now on
  #tried = false
  #greetingNumber = 1
  #reached = new Set<Step>(['picture'])
  #pending = false
  #createError = ''
  #created?: { link: CreatedLink & { greeting: Greeting }; photo: string | null }
  #written?: Written
  // the name field of the next greeting takes the keyboard once it is drawn
  #focusName = false
  #checkedRoute?: string
  #redirecting = false
  // the photo of a duplicated greeting: on its way, or it did not come
  #photoTakeover?: 'coming' | 'missing'
  // gone elsewhere: what is still on its way changes nothing here
  #left = false

  oninit() {
    balance.ensureLoaded()
    const duplicate = linkDraft.takeGreeting()
    const atWords = duplicate ? this.#takeOver(duplicate) : false
    this.#guard()
    // the words of a duplicate are in sight at once, its picture one step back
    if (atWords) {
      this.#go('words')
    }
  }

  onremove() {
    this.#left = true
  }

  /**
   * A greeting made once more: its words and amount, and its picture, a motif at once, a photo
   * once it has come. A line that is one of the suggestions in the wallet's language is chosen
   * as that; any other is the member's own. True where its picture is here already.
   */
  #takeOver({ id, amount, memo, greeting }: LinkDraft & { greeting: Greeting }) {
    const old = greetingParts(memo, greeting.line)
    const suggestion = (Object.keys(LINES) as LineKey[]).find((key) => LINES[key]() === old.line)
    this.#recipientName = greeting.recipientName ?? ''
    this.#lineChoice = suggestion ?? (old.line ? OWN : null)
    this.#ownLine = !suggestion && old.line ? old.line : ''
    this.#words = old.words
    this.#amount = n(amount, 'inText')
    if (greeting.hasPicture) {
      this.#photoTakeover = 'coming'
      this.#takeOverPhoto(id)
      return false
    }
    // a motif this wallet does not know leaves the first one chosen, and the page at the picture
    const motif = thankYouMotif(greeting.motif, t)
    if (motif) {
      this.#motif = motif.key
    }
    return motif !== null
  }

  /**
   * Both renditions in one question of this page's own: the list's photo store holds the small
   * one only, and the duplicate would be made of it without a word. Placed only where it is still
   * waited for -- not once the member chose a picture themselves, not in a page that was left.
   */
  async #takeOverPhoto(linkId: number) {
    let giveUp = 0
    const tooLate = new Promise<undefined>((resolve) => {
      giveUp = window.setTimeout(resolve, PHOTO_TAKEOVER_MAX_MS)
    })
    const answer = await Promise.race([
      request(thankYouGreetingPictureRenditions, { linkId }, greetingRenditionsSchema),
      tooLate,
    ])
    clearTimeout(giveUp)
    const taken = answer?.success
      ? await openThankYouRenditions(answer.value).catch(() => null)
      : null
    if (this.#left || this.#photoTakeover !== 'coming') {
      return
    }
    if (!taken) {
      this.#photoTakeover = 'missing'
    } else {
      this.#photoTakeover = undefined
      this.#photo = taken
      this.#motif = null
      if (this.#step() === 'picture') {
        this.#go('words')
      }
    }
    m.redraw()
  }

  // only as the address changes: a draw between a change here and the address that follows it
  // would see the one without the other
  onbeforeupdate() {
    if (m.route.get() !== this.#checkedRoute) {
      this.#guard()
    }
  }

  // The address asks for a step or a greeting the page cannot show: it is set right, and
  // nothing is drawn until it is.
  #guard() {
    this.#checkedRoute = m.route.get()
    const step = this.#step()
    const entry = v.parse(greetingNumberSchema, m.route.param('greeting'))
    let right: string | undefined
    if (entry !== this.#greetingNumber) {
      right = entry < this.#greetingNumber ? '/transactions' : this.#here()
    } else if (this.#created) {
      right = step === 'done' ? undefined : '/transactions'
    } else if (step === 'done' || !this.#reached.has(step)) {
      right = this.#here()
    } else if (step === 'preview' && !this.#formValid()) {
      this.#tried = true
      right = this.#here('words')
    }
    this.#redirecting = right !== undefined
    if (right) {
      m.route.set(right, undefined, { replace: true })
    }
  }

  #step(): Step {
    return v.parse(stepSchema, m.route.param('step'))
  }

  #here(step?: Step) {
    const query = new URLSearchParams()
    if (step) {
      query.set('step', step)
    }
    if (this.#greetingNumber > 1) {
      query.set('greeting', String(this.#greetingNumber))
    }
    return query.size ? `/thank-you-greeting?${query}` : '/thank-you-greeting'
  }

  #go(step: Step) {
    this.#reached.add(step)
    m.route.set(this.#here(step))
  }

  #line() {
    if (this.#lineChoice === OWN) {
      return this.#ownLine.trim()
    }
    return this.#lineChoice ? LINES[this.#lineChoice]() : ''
  }

  #memo() {
    return greetingMemo(this.#line(), this.#words)
  }

  #lineError() {
    return this.#line() === '' ? t('thank-you-greeting.words.missing') : ''
  }

  // the line goes into the memo: its error first, the memo's only where there is a line
  #memoError() {
    if (this.#lineError()) {
      return ''
    }
    return v.safeParse(memoSchema(), this.#memo()).issues?.[0].message ?? ''
  }

  #amountSchema() {
    return amountSchema(linkAmountMax(Number(balance.value?.balance ?? 0)))
  }

  #formValid() {
    return (
      !this.#lineError() &&
      !this.#memoError() &&
      v.safeParse(this.#amountSchema(), this.#amount).success
    )
  }

  #greeting() {
    const name = this.#recipientName.trim()
    return { motif: this.#motif, line: this.#line() || null, recipientName: name || null }
  }

  #photoChosen() {
    return this.#motif === null ? this.#photo : null
  }

  async #create() {
    const amount = v.parse(this.#amountSchema(), this.#amount)
    if (this.#pending || this.#created) {
      return
    }
    this.#pending = true
    this.#createError = ''
    const written: Written = {
      motif: this.#motif,
      photo: this.#photo,
      lineChoice: this.#lineChoice,
      ownLine: this.#ownLine,
      words: this.#words,
      amount: this.#amount,
    }
    const photo = this.#photoChosen()
    // the greeting and the memo of one moment: the memo begins with its line
    const greeting = this.#greeting()
    const memo = this.#memo()
    try {
      const pictures = photo
        ? (photo.renditions ?? (await encodeThankYouPictures(photo.source, photo.edit)))
        : null
      const answer = await request(
        createTransactionLink,
        {
          amount: String(amount),
          memo,
          greeting: pictures
            ? { ...greeting, picture: thankYouPictureInput(pictures.small) }
            : greeting,
        },
        createdLinkSchema,
      )
      if (!answer.success) {
        this.#createError =
          chatImageRefusal(answer.error) === 'IMAGE_NOT_ACCEPTED'
            ? t('chatThread.imageNotAccepted')
            : answer.error.message
        return
      }
      const link = answer.value
      if (pictures?.large) {
        // the small one is there: a card without its large photo shows the small one
        await request(
          addThankYouGreetingPicture,
          { linkId: link.id, picture: thankYouPictureInput(pictures.large) },
          booleanAnswer('addThankYouGreetingPicture'),
        )
      }
      this.#created = {
        link: { ...link, greeting: link.greeting ?? { ...greeting, hasPicture: false } },
        photo: photo?.preview ?? null,
      }
      this.#written = written
      balance.askAnew()
      if (!this.#left) {
        m.route.set(this.#here('done'), undefined, { replace: true })
      }
    } catch (error) {
      // the photo could not be made small enough, or not read at all
      this.#createError = chatImageProblemWords(
        error instanceof Object && 'problem' in error ? String(error.problem) : 'FORMAT',
        t,
      )
    } finally {
      this.#pending = false
      m.redraw()
    }
  }

  #another() {
    const written = this.#written
    if (!written) {
      return
    }
    this.#motif = written.motif
    this.#photo = written.photo
    this.#lineChoice = written.lineChoice
    this.#ownLine = written.ownLine
    this.#words = written.words
    this.#amount = written.amount
    this.#recipientName = ''
    this.#allLinesOpen = false
    this.#tried = false
    this.#created = undefined
    this.#written = undefined
    this.#greetingNumber += 1
    this.#reached = new Set(['picture', 'words'])
    // the done step is left for good: the picture of the next greeting takes its place
    m.route.set(this.#here(), undefined, { replace: true })
    this.#focusName = true
    this.#go('words')
  }

  view() {
    if (this.#redirecting) {
      return undefined
    }
    const step = this.#step()
    const created = this.#created
    return m(
      '.thank-you-greeting',
      { 'data-test': 'thank-you-greeting' },
      step === 'done' && created
        ? m(GreetingDone, {
            link: created.link,
            photo: created.photo,
            onanother: () => this.#another(),
          })
        : step === 'done'
          ? undefined
          : [this.#head(step), this.#stepView(step)],
    )
  }

  #head(step: Exclude<Step, 'done'>) {
    const index = STEPS.indexOf(step)
    return m(
      '.tyg-head.page-text',
      m(
        'button.tyg-back',
        {
          type: 'button',
          'aria-label': t('back'),
          disabled: this.#pending,
          'data-test': 'thank-you-greeting-back',
          onclick: backOrOverview,
        },
        backArrow(),
      ),
      m(
        'ol.tyg-steps',
        { 'data-test': 'thank-you-greeting-steps' },
        STEPS.map((name, at) =>
          m(
            'li.tyg-step',
            {
              key: name,
              class: name === step ? 'is-current' : at < index ? 'is-passed' : undefined,
              'aria-current': name === step ? 'step' : undefined,
            },
            m('span.tyg-step-mark', { 'aria-hidden': 'true' }, at < index ? passedMark() : at + 1),
            m('span.tyg-step-name', STEP_NAMES[name]()),
          ),
        ),
      ),
    )
  }

  #stepView(step: Exclude<Step, 'done'>) {
    if (step === 'picture') {
      return this.#pictureStep()
    }
    return step === 'words' ? this.#wordsStep() : this.#previewStep()
  }

  #next(
    onclick: () => unknown,
    test = 'thank-you-greeting-next',
    words = t('thank-you-greeting.next'),
    waiting = false,
  ) {
    return m(
      '.tyg-actions',
      m(
        BusyButton,
        {
          class: 'btn-md btn-gradido',
          disabled: this.#pending || waiting,
          'data-test': test,
          onclick,
        },
        words,
      ),
    )
  }

  #pictureStep() {
    return m(
      'section',
      { 'data-test': 'thank-you-greeting-picture' },
      m('h2.h4.mb-3.page-text', t('thank-you-greeting.picture.question')),
      this.#photoTakeover === 'missing' &&
        !this.#photo &&
        m(
          'p.tyg-notice.page-text',
          { 'data-test': 'thank-you-greeting-photo-not-taken-over' },
          t('thank-you-greeting.picture.not-taken-over'),
        ),
      m(PictureChoice, {
        motif: this.#motif,
        photo: this.#photo,
        // the greeting is made with the picture the page shows: none while one is on its way
        busy: this.#photoTakeover === 'coming',
        onmotif: (motif) => {
          this.#photoTakeover = undefined
          this.#motif = motif
        },
        onphoto: (photo) => {
          this.#photoTakeover = undefined
          this.#photo = photo
          this.#motif = null
        },
      }),
      this.#next(() => this.#go('words'), undefined, undefined, this.#photoTakeover === 'coming'),
    )
  }

  #chip(key: LineKey) {
    const chosen = this.#lineChoice === key
    return m(
      'button.tyg-chip',
      {
        key,
        type: 'button',
        class: chosen ? 'is-chosen' : undefined,
        'aria-pressed': String(chosen),
        'data-test': `thank-you-greeting-line-${key}`,
        onclick: () => {
          this.#lineChoice = chosen ? null : key
        },
      },
      LINES[key](),
    )
  }

  #wordsStep() {
    const lineError = this.#tried ? this.#lineError() : ''
    const memoError = this.#tried ? this.#memoError() : ''
    const amountRule = this.#amountSchema()
    // a suggestion chosen among all twelve stays in sight once they are closed
    const shownLines =
      this.#lineChoice && this.#lineChoice !== OWN && !QUICK_LINES.includes(this.#lineChoice)
        ? [...QUICK_LINES, this.#lineChoice]
        : QUICK_LINES
    return m(
      'section',
      { 'data-test': 'thank-you-greeting-words' },
      m(
        '.tyg-card.bg-white.app-box-shadow.gradido-border-radius',
        m(
          '.tyg-field',
          m(
            'label.tyg-label',
            { for: 'thank-you-greeting-name' },
            t('thank-you-greeting.words.for-whom'),
          ),
          m('input#thank-you-greeting-name.form-control', {
            type: 'text',
            autocomplete: 'off',
            maxlength: THANK_YOU_RECIPIENT_NAME_MAX_CHARS,
            value: this.#recipientName,
            'aria-describedby': 'thank-you-greeting-name-hint',
            'data-test': 'thank-you-greeting-name',
            oncreate: ({ dom }: m.VnodeDOM) => {
              if (this.#focusName && dom instanceof HTMLInputElement) {
                this.#focusName = false
                dom.focus()
              }
            },
            oninput: (event: Event & { currentTarget: HTMLInputElement }) => {
              this.#recipientName = event.currentTarget.value
            },
          }),
          m(
            '#thank-you-greeting-name-hint.tyg-hint.small',
            t('thank-you-greeting.words.for-whom-hint'),
          ),
        ),
        m(
          '.tyg-field',
          {
            role: 'group',
            'aria-labelledby': 'thank-you-greeting-line-label',
            'aria-describedby': lineError ? 'thank-you-greeting-line-error' : undefined,
          },
          m('#thank-you-greeting-line-label.tyg-label', t('thank-you-greeting.words.line')),
          this.#allLinesOpen
            ? LINE_GROUPS.map((group) =>
                m(
                  '.tyg-line-group',
                  { key: group.name, 'data-test': `thank-you-greeting-group-${group.name}` },
                  m('.tyg-line-group-title.small', group.title()),
                  m(
                    '.tyg-chips',
                    group.lines.map((key) => this.#chip(key)),
                  ),
                ),
              )
            : m(
                '.tyg-chips',
                shownLines.map((key) => this.#chip(key)),
              ),
          m(
            '.tyg-line-more',
            m(
              'button.tyg-link',
              {
                type: 'button',
                'aria-expanded': String(this.#allLinesOpen),
                'data-test': 'thank-you-greeting-all-lines',
                onclick: () => {
                  this.#allLinesOpen = !this.#allLinesOpen
                },
              },
              t('thank-you-greeting.words.all-lines'),
            ),
            m(
              'button.tyg-link',
              {
                type: 'button',
                'aria-pressed': String(this.#lineChoice === OWN),
                'data-test': 'thank-you-greeting-own-line',
                onclick: () => {
                  this.#lineChoice = this.#lineChoice === OWN ? null : OWN
                },
              },
              t('thank-you-greeting.words.own-line'),
            ),
          ),
          this.#lineChoice === OWN
            ? m('input.form-control', {
                type: 'text',
                autocomplete: 'off',
                maxlength: THANK_YOU_LINE_MAX_CHARS,
                value: this.#ownLine,
                class: lineError ? 'is-invalid' : undefined,
                'aria-label': t('thank-you-greeting.words.own-line'),
                'aria-describedby': lineError ? 'thank-you-greeting-line-error' : undefined,
                'data-test': 'thank-you-greeting-own-line-input',
                oninput: (event: Event & { currentTarget: HTMLInputElement }) => {
                  this.#ownLine = event.currentTarget.value
                },
              })
            : undefined,
          lineError
            ? m(
                '#thank-you-greeting-line-error.tyg-error.small',
                { role: 'alert', 'data-test': 'thank-you-greeting-line-error' },
                lineError,
              )
            : undefined,
        ),
        m(
          '.tyg-field',
          m(
            'label.tyg-label',
            { for: 'thank-you-greeting-words-input' },
            t('thank-you-greeting.words.own-words'),
          ),
          m('textarea#thank-you-greeting-words-input.form-control', {
            rows: 4,
            value: this.#words,
            class: memoError ? 'is-invalid' : undefined,
            style: { height: 'auto', resize: 'none' },
            'aria-describedby': memoError ? 'thank-you-greeting-memo-error' : undefined,
            'data-test': 'thank-you-greeting-words-input',
            oninput: (event: Event & { currentTarget: HTMLTextAreaElement }) => {
              this.#words = event.currentTarget.value
            },
          }),
          memoError
            ? m(
                '#thank-you-greeting-memo-error.tyg-error.small',
                { role: 'alert', 'data-test': 'thank-you-greeting-memo-error' },
                memoError,
              )
            : undefined,
        ),
        m(
          '.tyg-amount',
          m(Field<typeof amountRule>, {
            label: t('thank-you-greeting.words.amount'),
            name: 'amount',
            schema: amountRule,
            defaultValue: this.#amount,
            placeholder: '0.01',
            inputmode: 'decimal',
            autocomplete: 'off',
            touched: this.#tried,
            'data-test': 'thank-you-greeting-amount',
            oninput: (_value, typed) => {
              this.#amount = typed
            },
          }),
        ),
      ),
      this.#next(() => {
        this.#tried = true
        if (this.#formValid()) {
          this.#createError = ''
          this.#go('preview')
        }
      }),
    )
  }

  #previewStep() {
    const member = session.getMember()
    const name = this.#recipientName.trim()
    const photo = this.#photoChosen()
    return m(
      'section',
      { 'data-test': 'thank-you-greeting-preview' },
      m(
        'h2.h4.mb-3.page-text',
        { 'data-test': 'thank-you-greeting-preview-title' },
        name
          ? t('thank-you-greeting.preview.title-for', { name })
          : t('thank-you-greeting.preview.title'),
      ),
      m(
        '.tyg-paper',
        m(GreetingSheet, {
          link: {
            amount: Number(v.parse(this.#amountSchema(), this.#amount)),
            memo: this.#memo(),
            greeting: { ...this.#greeting(), hasPicture: photo !== null },
            senderUser: { alias: member?.alias ?? '', gradidoID: member?.gradidoID ?? '' },
            senderAvatar: member?.avatarVisibleToMembers ? member.avatar : null,
          },
          picture: photo?.preview ?? null,
        }),
      ),
      m(
        'p.tyg-note.small.page-text',
        { 'data-test': 'thank-you-greeting-waits' },
        name
          ? t(
              'thank-you-greeting.preview.waits-for',
              { days: LINK_VALID_DAYS, name },
              LINK_VALID_DAYS,
            )
          : t('thank-you-greeting.preview.waits', { days: LINK_VALID_DAYS }, LINK_VALID_DAYS),
      ),
      this.#createError
        ? m(
            'p.tyg-error.page-text',
            { role: 'alert', 'data-test': 'thank-you-greeting-create-error' },
            this.#createError,
          )
        : undefined,
      this.#next(
        () => this.#create(),
        'thank-you-greeting-finish',
        t('thank-you-greeting.preview.finish'),
      ),
    )
  }
}
