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
import { THANK_YOU_RECIPIENT_NAME_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { backOrOverview } from '@/browser/back'
import { GreetingDone } from '@/components/greeting/GreetingDone'
import {
  LINES,
  LineChoice,
  type LineChoiceValue,
  type LineKey,
  lineOf,
  OWN,
} from '@/components/greeting/LineChoice'
import { type GreetingPhoto, PictureChoice } from '@/components/greeting/PictureChoice'
import { GreetingSheet } from '@/components/redeem/GreetingSheet'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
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

/**
 * The rule of the words step, one for its form: the memo is the line and the words, and fits as
 * one; without a line, the line says what is wrong.
 */
function wordsSchema(line: string, balanceNow: number) {
  const memoIssue = (words: string) =>
    line ? v.safeParse(memoSchema(), greetingMemo(line, words)).issues?.[0].message : undefined
  return v.object({
    recipientName: v.pipe(v.string(), v.maxLength(THANK_YOU_RECIPIENT_NAME_MAX_CHARS)),
    line: v.pipe(v.string(), v.nonEmpty(t('thank-you-greeting.words.missing'))),
    words: v.pipe(
      v.string(),
      v.check(
        (words) => !memoIssue(words),
        (issue) => memoIssue(String(issue.input)) ?? '',
      ),
    ),
    amount: amountSchema(linkAmountMax(balanceNow)),
  })
}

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
  lineChoice: LineChoiceValue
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
  #lineChoice: LineChoiceValue = null
  #ownLine = ''
  #words = ''
  #amount = ''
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
    // and where the words no longer fit on the card: a balance asked anew may carry less
    if (
      m.route.get() !== this.#checkedRoute ||
      (this.#step() === 'preview' && !this.#created && !this.#fitWords().success)
    ) {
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
    } else if (step === 'preview' && !this.#fitWords().success) {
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
    return lineOf(this.#lineChoice, this.#ownLine)
  }

  #memo() {
    return greetingMemo(this.#line(), this.#words)
  }

  #wordsSchema() {
    return wordsSchema(this.#line(), Number(balance.value?.balance ?? 0))
  }

  // what was written, through the rule of the words step as the balance stands now
  #fitWords() {
    return v.safeParse(this.#wordsSchema(), {
      recipientName: this.#recipientName,
      line: this.#line(),
      words: this.#words,
      amount: this.#amount,
    })
  }

  #greeting() {
    const name = this.#recipientName.trim()
    return { motif: this.#motif, line: this.#line() || null, recipientName: name || null }
  }

  #photoChosen() {
    return this.#motif === null ? this.#photo : null
  }

  async #create() {
    if (this.#pending || this.#created) {
      return
    }
    const words = this.#fitWords()
    if (!words.success) {
      // back to the words, which say what no longer fits
      this.#guard()
      return
    }
    const { amount } = words.output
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
      // left while the photo was made small: no link is made for a page nobody looks at
      if (this.#left) {
        return
      }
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

  #wordsStep() {
    const schema = this.#wordsSchema()
    const next = m(
      BusyButton,
      { class: 'btn-md btn-gradido', 'data-test': 'thank-you-greeting-next' },
      t('thank-you-greeting.next'),
    )
    return m(
      Form<typeof schema>,
      {
        class: 'tyg-words',
        schema,
        submitBusyButton: next,
        submitPlaceClass: 'tyg-submit',
        'data-test': 'thank-you-greeting-words',
        onsubmit: () => {
          this.#createError = ''
          this.#go('preview')
        },
      },
      m(
        '.tyg-card.bg-white.app-box-shadow.gradido-border-radius',
        m(
          '.tyg-field',
          {
            // the next greeting starts at whom it is for
            oncreate: ({ dom }: m.VnodeDOM) => {
              const input = dom.querySelector('input')
              if (this.#focusName && input) {
                this.#focusName = false
                input.focus()
              }
            },
          },
          m(Field<typeof schema.entries.recipientName>, {
            label: t('thank-you-greeting.words.for-whom'),
            labelClass: 'tyg-label',
            name: 'recipientName',
            id: 'thank-you-greeting-name',
            schema: schema.entries.recipientName,
            defaultValue: this.#recipientName,
            type: 'text',
            autocomplete: 'off',
            maxlength: THANK_YOU_RECIPIENT_NAME_MAX_CHARS,
            hint: t('thank-you-greeting.words.for-whom-hint'),
            touched: this.#tried,
            oninput: (_value, typed) => {
              this.#recipientName = typed
            },
          }),
        ),
        m(LineChoice, {
          choice: this.#lineChoice,
          ownLine: this.#ownLine,
          schema: schema.entries.line,
          touched: this.#tried,
          onchoose: (choice) => {
            this.#lineChoice = choice
          },
          onownline: (typed) => {
            this.#ownLine = typed
          },
        }),
        m(
          '.tyg-field',
          m(Field<typeof schema.entries.words>, {
            label: t('thank-you-greeting.words.own-words'),
            labelClass: 'tyg-label',
            name: 'words',
            id: 'thank-you-greeting-words-input',
            schema: schema.entries.words,
            defaultValue: this.#words,
            textarea: true,
            rows: 4,
            touched: this.#tried,
            oninput: (_value, typed) => {
              this.#words = typed
            },
          }),
        ),
        m(
          '.tyg-amount',
          m(Field<typeof schema.entries.amount>, {
            label: t('thank-you-greeting.words.amount'),
            name: 'amount',
            schema: schema.entries.amount,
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
    )
  }

  #previewStep() {
    // the guard leads back to the words before a draw: nothing to show for the moment between
    const words = this.#fitWords()
    if (!words.success) {
      return undefined
    }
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
            amount: Number(words.output.amount),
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
