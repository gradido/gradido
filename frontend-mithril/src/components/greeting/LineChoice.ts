// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { THANK_YOU_LINE_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { FormField } from '@/components/ui/form/Form'
import { t } from '@/i18n'

export const LINES = {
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
export type LineKey = keyof typeof LINES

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
export const OWN = 'own'

/** A suggestion, the member's own line, or none yet. */
export type LineChoiceValue = LineKey | typeof OWN | null

/** The first line the choice gives: the suggestion in the wallet's language, or the own one. */
export function lineOf(choice: LineChoiceValue, ownLine: string) {
  if (choice === OWN) {
    return ownLine.trim()
  }
  return choice ? LINES[choice]() : ''
}

export type LineChoiceAttrs = {
  choice: LineChoiceValue
  ownLine: string
  /** the rule of the line: the form's own (`wordsSchema.entries.line`) */
  schema: v.GenericSchema<string, string>
  onchoose: (choice: LineChoiceValue) => void
  onownline: (typed: string) => void
  /** says what is wrong also where nothing was chosen: the page was asked to go on */
  touched?: boolean
}

/**
 * The first line of a greeting, one field of its form: a suggestion among four, or among all
 * twelve, or a line of the member's own. What it gives goes with the form as `line`.
 */
export class LineChoice extends FormField implements m.ClassComponent<LineChoiceAttrs> {
  #allOpen = false
  #touched = false
  #parsed?: v.SafeParseResult<v.GenericSchema<string, string>>

  isValid() {
    return this.#parsed?.success ?? false
  }

  setTouched() {
    this.#touched = true
  }

  #chip(key: LineKey, { choice, onchoose }: LineChoiceAttrs) {
    const chosen = choice === key
    return m(
      'button.tyg-chip',
      {
        key,
        type: 'button',
        class: chosen ? 'is-chosen' : undefined,
        'aria-pressed': String(chosen),
        'data-test': `thank-you-greeting-line-${key}`,
        onclick: () => onchoose(chosen ? null : key),
      },
      LINES[key](),
    )
  }

  view({ attrs }: m.Vnode<LineChoiceAttrs>) {
    const { choice, ownLine, schema, onchoose, onownline, touched } = attrs
    if (touched) {
      this.setTouched()
    }
    const line = lineOf(choice, ownLine)
    this.#parsed = v.safeParse(schema, line)
    const error = this.#touched ? (this.#parsed.issues?.[0].message ?? '') : ''
    // a suggestion chosen among all twelve stays in sight once they are closed
    const shownLines =
      choice && choice !== OWN && !QUICK_LINES.includes(choice)
        ? [...QUICK_LINES, choice]
        : QUICK_LINES
    return m(
      '.tyg-field',
      {
        role: 'group',
        'aria-labelledby': 'thank-you-greeting-line-label',
        'aria-describedby': error ? 'thank-you-greeting-line-error' : undefined,
      },
      m('#thank-you-greeting-line-label.tyg-label', t('thank-you-greeting.words.line')),
      this.#allOpen
        ? LINE_GROUPS.map((group) =>
            m(
              '.tyg-line-group',
              { key: group.name, 'data-test': `thank-you-greeting-group-${group.name}` },
              m('.tyg-line-group-title.small', group.title()),
              m(
                '.tyg-chips',
                group.lines.map((key) => this.#chip(key, attrs)),
              ),
            ),
          )
        : m(
            '.tyg-chips',
            shownLines.map((key) => this.#chip(key, attrs)),
          ),
      m(
        '.tyg-line-more',
        m(
          'button.tyg-link',
          {
            type: 'button',
            'aria-expanded': String(this.#allOpen),
            'data-test': 'thank-you-greeting-all-lines',
            onclick: () => {
              this.#allOpen = !this.#allOpen
            },
          },
          t('thank-you-greeting.words.all-lines'),
        ),
        m(
          'button.tyg-link',
          {
            type: 'button',
            'aria-pressed': String(choice === OWN),
            'data-test': 'thank-you-greeting-own-line',
            onclick: () => onchoose(choice === OWN ? null : OWN),
          },
          t('thank-you-greeting.words.own-line'),
        ),
      ),
      choice === OWN
        ? m('input.form-control', {
            type: 'text',
            autocomplete: 'off',
            maxlength: THANK_YOU_LINE_MAX_CHARS,
            value: ownLine,
            class: error ? 'is-invalid' : undefined,
            'aria-invalid': String(error !== ''),
            'aria-label': t('thank-you-greeting.words.own-line'),
            'aria-describedby': error ? 'thank-you-greeting-line-error' : undefined,
            'data-test': 'thank-you-greeting-own-line-input',
            oninput: (event: Event & { currentTarget: HTMLInputElement }) =>
              onownline(event.currentTarget.value),
            onblur: () => this.setTouched(),
          })
        : undefined,
      m('input', { type: 'hidden', name: 'line', value: line }),
      error
        ? m(
            '#thank-you-greeting-line-error.tyg-error.small',
            { role: 'alert', 'data-test': 'thank-you-greeting-line-error' },
            error,
          )
        : undefined,
    )
  }
}
