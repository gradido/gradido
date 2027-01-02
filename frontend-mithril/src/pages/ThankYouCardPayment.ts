// AI-GENERATED — not an architecture reference
import './ThankYouCardPayment.css'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import { pinInputType } from '@frontend/utils/pinMasking'
import m from 'mithril'
import * as v from 'valibot'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError } from '@/components/ui/Toasts'
import { Resource } from '@/data/Resource'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import {
  confirmThankYouCardPayment,
  createThankYouCardPayment,
  thankYouCardPaymentTarget,
} from '@/graphql/thankYouCard'
import { n, t } from '@/i18n'
import {
  amountSchema,
  confirmPaymentSchema,
  createPaymentSchema,
  type PaymentStatus,
  paymentTargetSchema,
} from '@/schema'
import { freshParkedAmount, parkedAmount, thankYouCardMemo } from '@/store/calculator'

const PIN_LENGTH = 6

const STATUS_TEXT: Record<PaymentStatus, () => string> = {
  SUCCESS: () => t('thank-you-card.status.SUCCESS'),
  CARD_UNKNOWN: () => t('thank-you-card.status.CARD_UNKNOWN'),
  CARD_BLOCKED: () => t('thank-you-card.status.CARD_BLOCKED'),
  CARD_NOT_SET_UP: () => t('thank-you-card.status.CARD_NOT_SET_UP'),
  OWN_CARD: () => t('thank-you-card.status.OWN_CARD'),
  WRONG_PIN: () => t('thank-you-card.status.WRONG_PIN'),
  BLOCKED_NOW: () => t('thank-you-card.status.BLOCKED_NOW'),
  LIMIT_PER_PAYMENT_EXCEEDED: () => t('thank-you-card.status.LIMIT_PER_PAYMENT_EXCEEDED'),
  LIMIT_PER_DAY_EXCEEDED: () => t('thank-you-card.status.LIMIT_PER_DAY_EXCEEDED'),
  NOT_ENOUGH_GDD: () => t('thank-you-card.status.NOT_ENOUGH_GDD'),
  REQUEST_GONE: () => t('thank-you-card.status.REQUEST_GONE'),
}

export type ThankYouCardPaymentAttrs = { code: string }

/**
 * The page a scanned thank-you card opens at the till: the amount -- parked by the calculator, or
 * typed --, then the payer's PIN on the merchant's device, then the thanks both of them read.
 */
export class ThankYouCardPayment implements m.ClassComponent<ThankYouCardPaymentAttrs> {
  readonly #target = new Resource((code: string) =>
    request(thankYouCardPaymentTarget, { code }, paymentTargetSchema),
  )
  // the card was blocked while it paid
  #blocked?: PaymentStatus
  #step: 'amount' | 'pin' | 'done' = 'amount'
  // the calculator's, until the amount is touched
  readonly #parked = freshParkedAmount()
  #fromCalculator = this.#parked !== undefined
  #amount = this.#parked?.amount
  #memo = thankYouCardMemo.forSignedInMember().state
  #rememberMemo = true
  #paymentId?: number
  #pin = ''
  #attemptsLeft?: number
  #failure?: PaymentStatus
  #payerName = ''
  #confirming = false

  oninit({ attrs: { code } }: m.Vnode<ThankYouCardPaymentAttrs>) {
    this.#target.ensureLoaded(code)
  }

  get #cardLabel() {
    return this.#target.value?.thankYouCardPaymentTarget.cardLabel ?? null
  }

  async #start(code: string, amount: number, memo: string) {
    const answer = await request(
      createThankYouCardPayment,
      { code, amount: amount.toString(), memo: memo || t('thank-you-card.receive.default-memo') },
      createPaymentSchema,
    )
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    this.#paymentId = answer.value.createThankYouCardPayment.id
    this.#amount = amount
    this.#memo = memo
    thankYouCardMemo.forSignedInMember().set(this.#rememberMemo ? memo : '')
    this.#step = 'pin'
  }

  // the PIN goes out at its sixth digit, whoever is typing it
  #typePin(typed: string) {
    this.#attemptsLeft = undefined
    this.#failure = undefined
    this.#pin = typed.replace(/\D/g, '').slice(0, PIN_LENGTH)
    if (this.#pin.length === PIN_LENGTH && !this.#confirming) {
      this.#confirm()
    }
  }

  async #confirm() {
    this.#confirming = true
    const answer = await request(
      confirmThankYouCardPayment,
      { paymentId: this.#paymentId, pin: this.#pin },
      confirmPaymentSchema,
    )
    this.#confirming = false
    this.#pin = ''
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    const { status, attemptsLeft, payerName } = answer.value.confirmThankYouCardPayment
    if (status === 'WRONG_PIN') {
      this.#attemptsLeft = attemptsLeft ?? 0
      return
    }
    // a wrong PIN is tried again; anything else ends this basket: the next card must not take it
    parkedAmount.forSignedInMember().set(null)
    if (status === 'SUCCESS') {
      this.#payerName = payerName ?? ''
      this.#step = 'done'
    } else if (status === 'BLOCKED_NOW' || status === 'CARD_BLOCKED') {
      this.#blocked = status
    } else {
      this.#failure = status
    }
  }

  view({ attrs: { code } }: m.Vnode<ThankYouCardPaymentAttrs>) {
    return m(Placeholder<v.InferOutput<typeof paymentTargetSchema>>, {
      type: PlaceholderType.Block,
      waitFor: this.#target,
      content: ({ thankYouCardPaymentTarget: target }) =>
        m('.thank-you-card-payment', this.#content(this.#blocked ?? target.status, code)),
    })
  }

  #content(status: PaymentStatus, code: string) {
    if (status !== 'SUCCESS') {
      return this.#unusable(status)
    }
    if (this.#step === 'amount') {
      return this.#amountStep(code)
    }
    return this.#step === 'pin' ? this.#pinStep() : this.#done()
  }

  // a cashier in the middle of a till cycle goes back to the calculator, which still holds the
  // amount and offers the camera at once; anybody else to the account
  #unusable(status: PaymentStatus) {
    return m(
      '.text-center',
      m('.fs-3.mb-3', STATUS_TEXT[status]()),
      this.#fromCalculator
        ? m(
            m.route.Link,
            {
              href: '/calculator',
              class: 'btn btn-secondary',
              'data-test': 'thank-you-card-back-calculator',
            },
            t('thank-you-card.back-to-calculator'),
          )
        : m(
            m.route.Link,
            {
              href: '/overview',
              class: 'btn btn-secondary',
              'data-test': 'thank-you-card-back-account',
            },
            t('navigation.back-to-account'),
          ),
    )
  }

  #amountStep(code: string) {
    const schema = v.object({ amount: amountSchema(Number.POSITIVE_INFINITY), memo: v.string() })
    return m(
      'div',
      m(
        '.fs-5.text-muted',
        { class: this.#cardLabel ? 'mb-1' : 'mb-3' },
        t('thank-you-card.receive.subtitle'),
      ),
      // the biggest thing here: what the merchant checks before typing an amount
      this.#cardLabel
        ? m('.fs-2.mb-3', { 'data-test': 'thank-you-card-label' }, this.#cardLabel)
        : undefined,
      m(
        Form<typeof schema>,
        {
          schema,
          onsubmit: ({ amount, memo }) => this.#start(code, amount, memo),
          submitBusyButton: m(
            BusyButton,
            { class: 'btn-gradido w-100', 'data-test': 'thank-you-card-next' },
            t('thank-you-card.receive.next'),
          ),
          submitPlaceClass: 'mt-4 w-100',
        },
        m(Field<typeof schema.entries.amount>, {
          label: t('form.amount'),
          name: 'amount',
          schema: schema.entries.amount,
          inputmode: 'decimal',
          labelClass: 'small',
          defaultValue: this.#amount === undefined ? undefined : n(this.#amount, 'decimal'),
          oninput: () => {
            this.#fromCalculator = false
          },
        }),
        // where the number came from, until it is touched
        this.#fromCalculator
          ? m(
              '.small.text-muted',
              { 'data-test': 'thank-you-card-from-calculator' },
              t('calculator.card.from-calculator'),
            )
          : undefined,
        m(Field<typeof schema.entries.memo>, {
          label: t('form.message'),
          name: 'memo',
          schema: schema.entries.memo,
          labelClass: 'small mt-3',
          defaultValue: this.#memo,
        }),
        m(
          '.form-check.mt-2',
          m('input.form-check-input#thank-you-card-remember', {
            type: 'checkbox',
            checked: this.#rememberMemo,
            onchange: (event: Event & { currentTarget: HTMLInputElement }) => {
              this.#rememberMemo = event.currentTarget.checked
            },
          }),
          m(
            'label.form-check-label',
            { for: 'thank-you-card-remember' },
            t('thank-you-card.receive.remember-memo'),
          ),
        ),
      ),
    )
  }

  #pinStep() {
    const amount = t('thank-you-card.receive.amount', { amount: n(this.#amount ?? 0, 'decimal') })
    return m(
      '.text-center',
      m('#tyc-pin-title.fs-4.mb-1', t('thank-you-card.receive.pin-title')),
      // what the payer agrees to, on a device that is not theirs
      m('#tyc-pin-subtitle.fs-2.mb-1', amount),
      this.#cardLabel
        ? m('.fs-5.text-muted.mb-3', { 'data-test': 'thank-you-card-label' }, this.#cardLabel)
        : undefined,
      // ⛔ no eye: at a counter, anybody present could press it (PinField has one, at home)
      m('input.form-control.text-center.fs-3.tyc-pin.pin-masked', {
        type: pinInputType(false),
        inputmode: 'numeric',
        autocomplete: 'one-time-code',
        maxlength: PIN_LENGTH,
        value: this.#pin,
        disabled: this.#confirming,
        'aria-labelledby': 'tyc-pin-title',
        'aria-describedby': 'tyc-pin-subtitle',
        'data-test': 'thank-you-card-pin',
        oninput: (event: Event & { currentTarget: HTMLInputElement }) => {
          this.#typePin(event.currentTarget.value)
          event.currentTarget.value = this.#pin
        },
      }),
      this.#attemptsLeft === undefined
        ? this.#failure
          ? m('.small.text-danger.mt-2', STATUS_TEXT[this.#failure]())
          : undefined
        : m(
            '.small.text-danger.mt-2',
            `${STATUS_TEXT.WRONG_PIN()} — ${t('thank-you-card.receive.attempts-left', { n: this.#attemptsLeft })}`,
          ),
      m(
        'button.btn.btn-secondary.mt-4',
        {
          type: 'button',
          disabled: this.#confirming,
          onclick: () => {
            this.#pin = ''
            this.#attemptsLeft = undefined
            this.#failure = undefined
            this.#step = 'amount'
          },
        },
        t('form.cancel'),
      ),
    )
  }

  // read by two people, the payer and then the merchant: it names both sides, addresses neither
  #done() {
    const member = session.member
    const rest = this.#parked?.fiat && this.#parked.currency ? this.#parked : undefined
    return m(
      '.text-center',
      m('.fs-3.mb-2', t('thank-you-card.receive.thanks')),
      m(
        '.fs-2.mb-2',
        { 'data-test': 'thank-you-card-paid-amount' },
        t('thank-you-card.receive.amount', { amount: n(this.#amount ?? 0, 'decimal') }),
      ),
      m(
        '.mb-3',
        { 'data-test': 'thank-you-card-paid-parties' },
        t('thank-you-card.receive.sent-from-to', {
          from: this.#payerName,
          // a JavaScript file of the old wallet: typed as nothing in particular
          to: String(memberAlias(member?.alias, member?.gradidoID)),
        }),
      ),
      // what is still owed in the local currency, and the last place it can be read
      rest
        ? [
            m(
              '.fs-4.mb-1',
              { 'data-test': 'thank-you-card-paid-rest' },
              `${n(rest.fiat ?? 0, 'decimal')} ${rest.currency}`,
            ),
            m('.mb-3.text-muted', t('thank-you-card.receive.rest-note')),
          ]
        : undefined,
      m(
        m.route.Link,
        { href: '/calculator', class: 'btn btn-gradido', 'data-test': 'thank-you-card-again' },
        t('thank-you-card.receive.next-payment'),
      ),
    )
  }
}
