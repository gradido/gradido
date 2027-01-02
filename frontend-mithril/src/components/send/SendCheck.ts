// AI-GENERATED — not an architecture reference
import './SendCheck.css'
import { LINK_COMPOUND_INTEREST_FACTOR } from '@frontend/constants'
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { IconType, VariantIcon } from '@/components/ui/VariantIcon'
import { formatGddForView as gdd } from '@/components/ui/viewHelper'
import { t } from '@/i18n'
import dropletHalf from '~icons/bi/droplet-half'

export type SendCheckAttrs = {
  balance: number
  amount: number
  memo: string
  /** a transfer: who and where; a link has neither */
  recipient?: { name: string; community: string; picture?: m.Children }
  onback: () => void
  onsend: () => Promise<unknown>
}

/** A last look before it goes: what, to whom, and the balance afterwards. */
export class SendCheck implements m.ClassComponent<SendCheckAttrs> {
  #sending = false

  view({ attrs }: m.Vnode<SendCheckAttrs>) {
    const { balance, amount, memo, recipient } = attrs
    if (!recipient) {
      const blocked = amount * LINK_COMPOUND_INTEREST_FACTOR
      return m(
        '.transaction-confirm-link',
        m(
          '.bg-white.app-box-shadow.gradido-border-radius.p-3',
          m('.h3.mb-4', t('gdd_per_link.header')),
          m(
            '.row.mt-5',
            m('.col.offset-2', m('.mt-3.h5', t('form.memo')), m('div', memo)),
            m('.col-3', m('.small', t('send_gdd')), m('div', gdd(amount))),
          ),
          m(
            '.row.mt-5.pe-3.text-color-gdd-yellow.h3',
            m('.col-2.text-end', m(VariantIcon, { icon: IconType.dropletHalf, variant: 'gold' })),
            m('.col', t('advanced-calculation')),
          ),
          this.#line(t('form.current_available'), gdd(balance)),
          this.#line(m('strong', t('form.link_amount')), m('strong', gdd(-amount))),
          this.#line(t('decay.decay'), gdd(amount - blocked), true),
          this.#line(t('form.available_after'), gdd(balance - blocked)),
          m('.row.pe-6.mt-2', m('.col.offset-1', m('small', t('form.link_decay_description')))),
          this.#buttons(attrs, t('form.generate_now')),
        ),
      )
    }
    return m(
      '.transaction-confirm-send',
      m(
        '.bg-white.app-box-shadow.gradido-border-radius.p-3',
        m('.h3.mb-4', t('form.send_check')),
        m(
          '.row.mt-5',
          m(
            '.col-12',
            m(
              '.row.mt-3',
              m('.col.h5', t('form.recipientCommunity')),
              m('.col', recipient.community),
            ),
            m('.row', m('.col.h5', t('form.recipient')), m('.col', recipient.name)),
            m('.row', m('.col.h5', t('form.amount')), m('.col', gdd(amount))),
            m('.row', m('.col.h5', t('form.memo')), m('.col', memo)),
            recipient.picture &&
              m(
                '.row.mt-3',
                { 'data-test': 'confirm-send-picture' },
                m('.col.h5', t('send-picture.label')),
                m('.col', recipient.picture),
              ),
          ),
        ),
        m(
          '.row.mt-5.text-color-gdd-yellow.h3',
          m('.col-2.text-end', icon(dropletHalf)),
          m('.col', t('advanced-calculation')),
        ),
        this.#line(t('form.current_balance'), gdd(balance)),
        this.#line(m('strong', t('form.your_amount')), m('strong', gdd(-amount)), true),
        this.#line(t('form.new_balance'), gdd(balance - amount)),
        this.#buttons(attrs, t('form.send_now')),
      ),
    )
  }

  #line(label: m.Children, value: m.Children, underlined = false) {
    return m(
      '.row.pe-3',
      m('.col.offset-2', label),
      m('.col', { class: underlined ? 'borderbottom' : '' }, value),
    )
  }

  // "Zurück" is shut once it is on its way: a transfer is not called back by walking away
  #buttons({ onback, onsend }: SendCheckAttrs, send: string) {
    return m(
      '.row.mt-5',
      m(
        '.col-12.col-md-6.col-lg-6',
        m(
          'button.btn.btn-secondary.mb-3.mb-md-0.mb-lg-0',
          { type: 'button', disabled: this.#sending, onclick: onback },
          t('back'),
        ),
      ),
      m(
        '.col-12.col-md-6.col-lg-6.text-lg-end',
        m(
          BusyButton,
          {
            class: 'btn-gradido',
            onclick: async () => {
              this.#sending = true
              try {
                await onsend()
              } finally {
                this.#sending = false
              }
            },
          },
          send,
        ),
      ),
    )
  }
}
