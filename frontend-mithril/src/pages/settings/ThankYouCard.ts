// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { cardSlogan } from '@frontend/utils/cardSlogan'
import { printThankYouCardSheet } from '@frontend/utils/thankYouCard'
import m from 'mithril'
import {
  type Result,
  type ThankYouCardSettingsBody,
  type ThankYouCardSettingsResult,
  thankYouCardSettingsResultSchema,
} from 'shared/browser'
import * as v from 'valibot'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { BusyButton } from '@/components/ui/BusyButton'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { PinField } from '@/components/ui/form/PinField'
import { Modal } from '@/components/ui/Modal'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { thankYouCard } from '@/data/Resource'
import { request } from '@/graphql/client'
import {
  blockThankYouCard,
  createThankYouCard,
  deleteThankYouCardSettings,
  unblockThankYouCard,
} from '@/graphql/thankYouCard'
import { d, t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import {
  amountSchema,
  blockThankYouCardSchema,
  cardIdInAddressSchema,
  createThankYouCardSchema,
  type OwnThankYouCard,
  requiredFieldSchema,
  unblockThankYouCardSchema,
} from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

// as the server takes it (ThankYouCardArgs)
const LABEL_MAX_CHARS = 64

/** Changes what is given and nothing else: a new PIN leaves limits saved meanwhile alone. */
function saveSettings(body: ThankYouCardSettingsBody) {
  return restRequest(
    (headers) => restClient.api['thank-you-card'].settings.post(body, { headers }),
    thankYouCardSettingsResultSchema,
  )
}

export type ThankYouCardAttrs = {
  /** the id of the card to block, as the link of a receipt names it */
  block?: unknown
}

/**
 * Settings > thank-you card: paying with a printed card and its PIN. There is no switch: setting
 * the PIN is switching it on, so "on without a PIN" cannot be. One card of a member pays at a
 * time; blocked ones stay listed and can be unblocked.
 */
export class ThankYouCard implements m.ClassComponent<ThankYouCardAttrs> {
  #settingPin = false
  // the card the member is asked about: its id, for the list may change under the question
  #toBlock?: number

  oninit({ attrs: { block } }: m.CVnode<ThankYouCardAttrs>) {
    thankYouCard.ensureLoaded(0)
    const id = v.safeParse(cardIdInAddressSchema, block)
    this.#toBlock = id.success ? id.output : undefined
  }

  // The link of a receipt asks, it does not block. What it asks for goes out of the address at
  // once: a reload would ask again, for a card unblocked since.
  oncreate({ attrs: { block } }: m.CVnodeDOM<ThankYouCardAttrs>) {
    if (block !== undefined) {
      m.route.set('/settings/thank-you-card', null, { replace: true })
    }
  }

  /** Takes the answer to a change: what is so now, then that it is done, or why not. */
  async #done(answer: Result<unknown>, text: string) {
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    await thankYouCard.ensureLoaded(0)
    toastSuccess(text)
  }

  async #setPin(pin: string) {
    const answer = await saveSettings({ pin })
    await this.#done(answer, t('thank-you-card.settings.saved'))
    // refused, the window stands, with what was typed
    if (answer.success) {
      this.#settingPin = false
    }
  }

  async #print({ code, label }: OwnThankYouCard) {
    try {
      await printThankYouCardSheet({
        url: `${location.origin}/dk/${code}`,
        label,
        community: CONFIG.COMMUNITY_NAME,
        title: t('thank-you-card.name'),
        slogan: cardSlogan(t),
      })
    } catch (error) {
      toastError(String(error))
    }
  }

  #pinWindow() {
    const schema = v.object({ pin: v.pipe(v.string(), v.regex(/^\d{6}$/)) })
    const close = () => {
      this.#settingPin = false
    }
    return m(
      Modal,
      { title: t('thank-you-card.settings.pin-title'), onclose: close },
      m(
        Form<typeof schema>,
        {
          schema,
          onsubmit: ({ pin }) => this.#setPin(pin),
          submitBusyButton: m(BusyButton, { class: 'btn-gradido' }, t('form.save')),
          oncancel: close,
          buttonRowClass: 'justify-content-end gap-2 mt-3',
        },
        m(PinField<typeof schema.entries.pin>, {
          label: t('thank-you-card.settings.pin-title'),
          name: 'pin',
          schema: schema.entries.pin,
          autofocus: true,
          'data-test': 'thank-you-card-new-pin',
        }),
      ),
    )
  }

  #blockQuestion(id: number, cards: OwnThankYouCard[]) {
    const label = cards.find((card) => card.id === id)?.label
    return m(
      ConfirmModal,
      {
        title: t('thank-you-card.settings.block-confirm-title'),
        yes: t('thank-you-card.settings.block'),
        variant: 'danger',
        onyes: async () =>
          this.#done(
            await request(blockThankYouCard, { cardId: id }, blockThankYouCardSchema),
            t('thank-you-card.settings.blocked'),
          ),
        onclose: () => {
          this.#toBlock = undefined
        },
      },
      label &&
        m(
          'p.fw-bold.mb-2',
          { 'data-test': 'thank-you-card-block-card' },
          t('thank-you-card.settings.block-confirm-card', { label }),
        ),
      m('p.mb-0', t('thank-you-card.settings.block-confirm')),
    )
  }

  #pinButton(attrs: m.Attributes, words: string) {
    return m(
      'button.btn',
      {
        type: 'button',
        ...attrs,
        onclick: () => {
          this.#settingPin = true
        },
      },
      words,
    )
  }

  // the one moment anybody reads the rules: the feature is off until they are read
  #off() {
    return m(
      'div',
      { 'data-test': 'thank-you-card-off' },
      m('.small.text-muted.mb-2', t('thank-you-card.settings.not-set-up')),
      m('p.small', t('thank-you-card.settings.explain')),
      m('p.small.text-muted', t('thank-you-card.settings.explain-pin')),
      this.#pinButton(
        { class: 'btn-gradido', 'data-test': 'thank-you-card-enable' },
        t('thank-you-card.settings.enable'),
      ),
    )
  }

  #limitsForm(limits: ThankYouCardSettingsResult) {
    const schema = v.object({
      // positive is all the server asks of a limit
      maxPerPayment: amountSchema(Number.POSITIVE_INFINITY),
      maxPerDay: amountSchema(Number.POSITIVE_INFINITY),
    })
    return m(
      Form<typeof schema>,
      {
        schema,
        onsubmit: async ({ maxPerPayment, maxPerDay }) =>
          this.#done(
            // an amount travels as a string
            await saveSettings({
              maxPerPayment: String(maxPerPayment),
              maxPerDay: String(maxPerDay),
            }),
            t('thank-you-card.settings.saved'),
          ),
        submitBusyButton: m(BusyButton, { class: 'btn-gradido' }, t('form.save')),
        submitPlaceClass: 'mt-3 me-2',
        // the button that changes the PIN stands beside its own
        class: 'd-inline',
      },
      m(Field<typeof schema.entries.maxPerPayment>, {
        label: t('thank-you-card.settings.max-per-payment'),
        name: 'maxPerPayment',
        id: 'tyc-max-payment',
        inputmode: 'decimal',
        schema: schema.entries.maxPerPayment,
        defaultValue: limits.maxPerPayment,
      }),
      m(Field<typeof schema.entries.maxPerDay>, {
        label: t('thank-you-card.settings.max-per-day'),
        name: 'maxPerDay',
        id: 'tyc-max-day',
        inputmode: 'decimal',
        schema: schema.entries.maxPerDay,
        defaultValue: limits.maxPerDay,
      }),
    )
  }

  #paying(card: OwnThankYouCard) {
    return m(
      'div',
      { 'data-test': 'thank-you-card-active' },
      m('label.small', { for: 'tyc-label' }, t('thank-you-card.settings.label')),
      m('input.form-control#tyc-label', { value: card.label, disabled: true }),
      m(
        '.mt-3.d-flex.flex-wrap.gap-2',
        m(
          BusyButton,
          {
            class: 'btn-gradido',
            'data-test': 'thank-you-card-sheet',
            onclick: () => this.#print(card),
          },
          t('thank-you-card.settings.sheet'),
        ),
        m(
          'button.btn.btn-danger',
          {
            type: 'button',
            'data-test': 'thank-you-card-block',
            onclick: () => {
              this.#toBlock = card.id
            },
          },
          t('thank-you-card.settings.block'),
        ),
      ),
      m('.small.text-muted.mt-2', t('thank-you-card.settings.sheet-hint')),
    )
  }

  #newCardForm() {
    const label = t('thank-you-card.settings.label')
    const schema = v.object({ label: requiredFieldSchema(label) })
    return m(
      Form<typeof schema>,
      {
        schema,
        onsubmit: async (card) =>
          this.#done(
            await request(createThankYouCard, card, createThankYouCardSchema),
            t('thank-you-card.settings.created'),
          ),
        submitBusyButton: m(
          BusyButton,
          { class: 'btn-gradido', 'data-test': 'thank-you-card-create' },
          t('thank-you-card.settings.create'),
        ),
        submitPlaceClass: 'mt-3',
      },
      m(Field<typeof schema.entries.label>, {
        label,
        name: 'label',
        id: 'tyc-new-label',
        maxlength: LABEL_MAX_CHARS,
        schema: schema.entries.label,
        placeholder: t('thank-you-card.settings.label-placeholder'),
      }),
    )
  }

  #blockedList(cards: OwnThankYouCard[], anotherPays: boolean) {
    return m(
      '.mt-4',
      m('.small.text-muted.text-uppercase', t('thank-you-card.settings.earlier-cards')),
      cards.map(({ id, label, blockedAt }) =>
        m(
          '.d-flex.flex-wrap.justify-content-between.align-items-center.gap-2.py-2',
          { key: id },
          m('span', label),
          m(
            'span.d-flex.align-items-center.flex-wrap.gap-2',
            blockedAt &&
              m(
                'span.small.text-muted',
                t('thank-you-card.settings.blocked-on', { date: d(new Date(blockedAt), 'short') }),
              ),
            m(
              BusyButton,
              {
                class: 'btn-secondary',
                disabled: anotherPays,
                'data-test': `thank-you-card-unblock-${id}`,
                onclick: async () =>
                  this.#done(
                    await request(unblockThankYouCard, { cardId: id }, unblockThankYouCardSchema),
                    t('thank-you-card.settings.unblocked'),
                  ),
              },
              t('thank-you-card.settings.unblock'),
            ),
          ),
        ),
      ),
      anotherPays &&
        m('.small.text-muted.mt-1', t('thank-you-card.settings.unblock-needs-no-active')),
    )
  }

  #on(limits: ThankYouCardSettingsResult, cards: OwnThankYouCard[]) {
    const paying = cards.find((card) => !card.blockedAt)
    const blocked = cards.filter((card) => card.blockedAt)
    return m(
      'div',
      { 'data-test': 'thank-you-card-on' },
      m('.small.text-muted.mb-3', t('thank-you-card.settings.on')),
      this.#limitsForm(limits),
      this.#pinButton({ class: 'btn-secondary mt-3' }, t('thank-you-card.settings.change-pin')),
      m('hr'),
      m('.fw-bold.mb-2', t('thank-you-card.settings.your-card')),
      paying ? this.#paying(paying) : this.#newCardForm(),
      blocked.length > 0 && this.#blockedList(blocked, paying !== undefined),
      // last and alone: it undoes what all of the page is for
      m('hr.mt-4'),
      m(
        BusyButton,
        {
          class: 'btn-danger',
          'data-test': 'thank-you-card-disable',
          onclick: async () =>
            this.#done(
              await request(
                deleteThankYouCardSettings,
                {},
                booleanAnswer('deleteThankYouCardSettings'),
              ),
              t('thank-you-card.settings.disabled'),
            ),
        },
        t('thank-you-card.settings.disable'),
      ),
    )
  }

  #loaded() {
    if (!thankYouCard.value) {
      return undefined
    }
    const { thankYouCardSettings: limits, thankYouCards: cards } = thankYouCard.value
    return [
      limits ? this.#on(limits, cards) : this.#off(),
      this.#settingPin && this.#pinWindow(),
      this.#toBlock !== undefined && this.#blockQuestion(this.#toBlock, cards),
    ]
  }

  view() {
    return m(
      SettingsSection,
      { title: t('thank-you-card.name') },
      m(
        '.mb-5',
        m('.fw-bold.mb-1', t('thank-you-card.settings.title')),
        m(
          Placeholder,
          { type: PlaceholderType.Block, height: '12rem', waitFor: thankYouCard },
          this.#loaded(),
        ),
      ),
    )
  }
}
