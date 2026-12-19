// AI-GENERATED — not an architecture reference
import './Calculator.css'
import { decimalSeparatorFor } from '@frontend/utils/numberFormat'
import m from 'mithril'
import { CalculatorSound, type CalculatorSoundName } from '@/browser/calculatorSound'
import { copyText } from '@/browser/clipboard'
import { repeatWhileVisible } from '@/browser/timer'
import {
  CalculatorSettings,
  type CalculatorSettingsAttrs,
} from '@/components/calculator/CalculatorSettings'
import { ToolHead } from '@/components/layout/dashboard/ToolHead'
import { icon } from '@/components/ui/icon'
import {
  type Calculation,
  calculated,
  dankBarInGdd,
  EMPTY_CALCULATION,
  formatExpression,
  OPERATOR_SIGNS,
  type Operator,
  paymentOf,
  withDigit,
  withOperator,
  withoutLast,
  withSeparator,
} from '@/data/Calculator.logic'
import { locale, n, t } from '@/i18n'
import { calculatorPrefs, freshParkedAmount, parkedAmount } from '@/store/calculator'
import copyIcon from '~icons/bi/copy'
import settingsIcon from '~icons/mdi/settings'

/**
 * The calculator of a stall or a café: adds up, and splits the sum into what is paid in the local
 * currency and what is thanked in Gradido. That amount goes to the card of whoever pays: it is
 * parked, the scanner reads the card, and the card's page takes it.
 */
export class Calculator implements m.ClassComponent {
  #calculation = freshParkedAmount()?.calculation ?? EMPTY_CALCULATION
  // as of the last draw
  #parked = freshParkedAmount() !== undefined
  #parkFailed = false
  #window?: CalculatorSettingsAttrs['part']
  #sound = new CalculatorSound()
  #stopWatching?: () => void

  oncreate() {
    // a parked amount runs out without a word
    this.#stopWatching = repeatWhileVisible(10_000, m.redraw)
  }

  onbeforeupdate() {
    // Gone, not run out: the payment took it, in the tab the phone's camera opened. The sale is
    // over, and the next customer's begins.
    if (this.#parked && !parkedAmount.forSignedInMember().state) {
      this.#calculation = EMPTY_CALCULATION
    }
    this.#parked = freshParkedAmount() !== undefined
  }

  onremove() {
    this.#stopWatching?.()
    this.#sound.close()
  }

  get #prefs() {
    return calculatorPrefs.forSignedInMember().state
  }

  /** The two sums of a result, as the till is set up now. */
  get #payment() {
    const { expression, result } = this.#calculation
    return result === 'payment' && this.#prefs.percent > 0
      ? paymentOf(Number(expression), this.#prefs)
      : undefined
  }

  #play(sound: CalculatorSoundName) {
    if (this.#prefs.sound) {
      this.#sound.play(sound)
    }
  }

  #press(sound: CalculatorSoundName, step: (now: Calculation) => Calculation | undefined) {
    const next = step(this.#calculation)
    this.#calculation = next ?? this.#calculation
    this.#parkFailed = false
    this.#play(next ? sound : 'warn')
  }

  #openWindow(part: CalculatorSettingsAttrs['part']) {
    this.#window = part
    this.#play('function')
  }

  async #copy(value: number) {
    // ungrouped: every field for an amount reads it so, in and outside of the wallet
    const copied = await copyText(
      n(value, 'ungroupedDecimal'),
      t('calculator.copy.copied'),
      t('calculator.copy.not-copied'),
    )
    this.#play(copied ? 'function' : 'warn')
  }

  // Parked before the scanner opens: where the camera fails, the card's page still finds it.
  #park({ fiat, gdd }: ReturnType<typeof paymentOf>) {
    parkedAmount.forSignedInMember().set({
      amount: gdd,
      at: Date.now(),
      ...(fiat > 0 && { fiat, currency: this.#prefs.currency }),
      calculation: this.#calculation,
    })
    // the device may keep nothing (its storage full): said here, not at the card
    this.#parkFailed = !freshParkedAmount()
    this.#play(this.#parkFailed ? 'warn' : 'equals')
    if (!this.#parkFailed) {
      m.route.set('/scan')
    }
  }

  #unpark() {
    parkedAmount.forSignedInMember().set(null)
    this.#parked = false
    this.#play('function')
  }

  // After a wrong card: once more to the camera, with what the calculator shows by now.
  #scanAgain() {
    const store = parkedAmount.forSignedInMember()
    store.set(store.state && { ...store.state, calculation: this.#calculation })
    this.#play('function')
    m.route.set('/scan')
  }

  #copyButton(label: string, test: string, value: number) {
    return m(
      'button.calculator-copy',
      {
        type: 'button',
        'aria-label': label,
        'data-test': `calculator-copy-${test}`,
        onclick: () => this.#copy(value),
      },
      icon(copyIcon),
    )
  }

  #sums() {
    const { currency, factor, showDankBar } = this.#prefs
    const rate = dankBarInGdd()
    const payment = this.#payment
    if (payment) {
      return [
        m(
          '.calculator-sub-fiat',
          { 'data-test': 'calculator-sub-fiat' },
          `${currency} ${n(payment.fiat, 'decimal')} `,
          this.#copyButton(t('calculator.copy.fiat', { currency }), 'fiat', payment.fiat),
        ),
        m(
          '.calculator-sub-gdd',
          { 'data-test': 'calculator-sub-gdd' },
          `GDD ${n(payment.gdd, 'decimal')} `,
          this.#copyButton(t('calculator.copy.gdd'), 'gdd', payment.gdd),
        ),
        factor !== 1 &&
          m('.calculator-sub-note', t('calculator.purchasing-power', { factor, currency })),
        showDankBar &&
          m(
            '.calculator-sub-note',
            `${t('calculator.daily-rate')} ${n(1 / rate, 'rate')} \u00a0|\u00a0 DankBar ${n(payment.gdd / rate, 'decimal')}`,
          ),
      ]
    }
    if (this.#calculation.result !== 'dankBar') {
      return undefined
    }
    const dankBar = Number(this.#calculation.expression)
    const gdd = dankBar * rate
    return [
      m('div', `${t('calculator.daily-rate')} ${n(rate, 'rate')}`),
      m(
        'div',
        { 'data-test': 'calculator-sub-dankbar' },
        `${t('calculator.dankbar-equals', { dankBar: n(dankBar, 'decimal'), gdd: n(gdd, 'decimal') })} `,
        this.#copyButton(t('calculator.copy.gdd'), 'gdd', gdd),
      ),
    ]
  }

  #keys() {
    const key = (
      label: string,
      sound: CalculatorSoundName,
      step: (now: Calculation) => Calculation | undefined,
      variant?: string,
    ) =>
      m(
        'button.key',
        {
          type: 'button',
          class: variant,
          onclick: () => this.#press(sound, step),
        },
        label,
      )
    const digit = (value: number) => key(String(value), 'digit', (now) => withDigit(now, value))
    const operator = (name: Operator) =>
      key(OPERATOR_SIGNS[name], 'function', (now) => withOperator(now, name), 'key-operator')
    return m(
      '.calculator-keys',
      key('AC', 'function', () => EMPTY_CALCULATION, 'key-delete'),
      this.#prefs.showDankBar
        ? key(
            t('calculator.dankbar-to-gdd'),
            'function',
            (now) => calculated(now, 'dankBar'),
            'key-result key-dankbar',
          )
        : // the other keys stay where a practised finger finds them
          m('.key.key-blank', { 'aria-hidden': 'true' }),
      m(
        'button.key.key-result',
        {
          type: 'button',
          onclick: () => this.#openWindow('share'),
        },
        '%',
      ),
      key('DEL', 'function', withoutLast, 'key-delete'),
      [7, 8, 9].map(digit),
      operator('/'),
      [4, 5, 6].map(digit),
      operator('*'),
      [1, 2, 3].map(digit),
      operator('-'),
      digit(0),
      key(decimalSeparatorFor(locale), 'digit', withSeparator),
      key('=', 'equals', (now) => calculated(now, 'payment'), 'key-result'),
      operator('+'),
    )
  }

  #card() {
    const parked = freshParkedAmount()
    if (parked) {
      return m(
        '.calculator-parked',
        { 'data-test': 'calculator-parked' },
        m('div', t('calculator.card.parked', { amount: n(parked.amount, 'decimal') })),
        m(
          'button.btn.btn-gradido.w-100.mt-2',
          { type: 'button', 'data-test': 'calculator-scan', onclick: () => this.#scanAgain() },
          t('calculator.card.scan'),
        ),
        m(
          'button.btn.btn-sm.btn-secondary.mt-2',
          { type: 'button', 'data-test': 'calculator-park-undo', onclick: () => this.#unpark() },
          t('calculator.card.undo'),
        ),
      )
    }
    const payment = this.#payment
    return m(
      'button.btn.btn-gradido.w-100',
      {
        type: 'button',
        'data-test': 'calculator-park',
        disabled: !payment?.gdd,
        onclick: () => payment && this.#park(payment),
      },
      t('calculator.card.park'),
    )
  }

  view() {
    const display = formatExpression(this.#calculation.expression, locale)
    return m(
      '.calculator',
      m(
        ToolHead,
        m(
          'button',
          {
            type: 'button',
            'aria-label': t('calculator.settings.title'),
            'data-test': 'calculator-settings-open',
            onclick: () => this.#openWindow('settings'),
          },
          icon(settingsIcon),
        ),
      ),
      m(
        '.calculator-display',
        {
          class: display.length > 10 ? 'calculator-display-long' : undefined,
          'data-test': 'calculator-display',
        },
        display,
      ),
      m(
        'button.calculator-share',
        {
          type: 'button',
          'data-test': 'calculator-share',
          onclick: () => this.#openWindow('share'),
        },
        `${t('calculator.gradido-share')} ${this.#prefs.percent}`,
      ),
      m('.calculator-sub', { 'data-test': 'calculator-sub' }, this.#sums()),
      this.#keys(),
      m(
        '.calculator-card',
        this.#card(),
        this.#parkFailed &&
          m(
            '.small.text-danger.mt-2',
            { 'data-test': 'calculator-park-failed' },
            t('calculator.card.park-failed'),
          ),
      ),
      this.#window &&
        m(CalculatorSettings, {
          part: this.#window,
          onclose: () => {
            this.#window = undefined
          },
        }),
    )
  }
}
