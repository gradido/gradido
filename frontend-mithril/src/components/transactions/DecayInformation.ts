// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { TransactionTypeId } from 'shared/browser'
import { icon } from '@/components/ui/icon'
import { formatGddForView } from '@/components/ui/viewHelper'
import { d, t, timePassed } from '@/i18n'
import type { Booking } from '@/schema'
import dropletHalf from '~icons/bi/droplet-half'

/** What a booking was, in a word: "Gesendet". */
export function bookingKind(typeId: Booking['typeId']) {
  switch (typeId) {
    case TransactionTypeId.CREATION:
      return t('decay.types.creation')
    case TransactionTypeId.SEND:
      return t('decay.types.send')
    case TransactionTypeId.RECEIVE:
      return t('decay.types.receive')
  }
}

const LABEL = '.col-6.col-sm-6.col-md-6.col-lg-4'
const VALUE = '.col.offset-0.text-end.me-0'

function heading(text: string, selector = '.mb-3') {
  return m(selector, icon(dropletHalf, { class: 'me-2' }), m('b', text))
}

export type DecayInformationAttrs = { booking: Booking }

/**
 * How the decay of a booking came about. A booking from before the decay has none; the first
 * after it counts it from the day it began; every later one from the booking before.
 */
export class DecayInformation implements m.ClassComponent<DecayInformationAttrs> {
  view({ attrs: { booking } }: m.Vnode<DecayInformationAttrs>) {
    const { decay, typeId, amount } = booking
    return m(
      '.decay-information-box',
      !decay.start
        ? m(
            '.decayinformation-startblock',
            m('.mt-3.mb-3.text-center', m('b', t('decay.before_startblock_transaction'))),
          )
        : decay.start.getTime() === CONFIG.DECAY_START_TIME?.getTime()
          ? this.#startBlock(booking, decay.start)
          : m(
              '.decayinformation-long.px-1',
              heading(t('decay.calculation_decay')),
              m(
                '.row',
                m(
                  '.col',
                  this.#row(
                    t('decay.last_transaction'),
                    m('div', m('span', d(decay.start, 'long'))),
                  ),
                  this.#timePassedRow(decay.start, decay.end ?? booking.balanceDate),
                  this.#row(
                    t('decay.old_balance'),
                    formatGddForView(booking.previousBalance),
                    '.row.mt-2',
                  ),
                  this.#row(t('decay.decay'), formatGddForView(decay.decay), '.row.mt-0'),
                ),
              ),
              m(
                '.row',
                m(
                  '.col',
                  m('.row.mb-2', m(LABEL, bookingKind(typeId)), m(VALUE, formatGddForView(amount))),
                  this.#row(
                    t('decay.new_balance'),
                    m('b', formatGddForView(booking.balance)),
                    '.row.border-top.pt-2',
                  ),
                ),
              ),
            ),
    )
  }

  #startBlock({ decay, typeId, amount, balanceDate }: Booking, start: Date) {
    const sum = (label: string, value: m.Children) =>
      m('.row', m('.col-5.text-end', label), m('.col-7', value))
    return m(
      '.decayinformation-startblock',
      heading(t('decay.Starting_block_decay'), '.text-center.pb-3'),
      m(
        '.row',
        m(
          '.col-11.offset-1',
          m(
            '.row',
            m('.col-5', m('.text-end', m('div', t('decay.decay_introduced')))),
            m('.col-5', m('div', m('span', d(start, 'long')))),
          ),
          this.#timePassedRow(start, decay.end ?? balanceDate),
          sum(t('decay.decay'), formatGddForView(decay.decay)),
        ),
      ),
      m('hr.mt-3.mb-3'),
      m('.row', m('.col.text-center.pb-3', m('b', t('decay.calculation_total')))),
      m(
        '.row',
        m(
          '.col-11.offset-1',
          sum(bookingKind(typeId), formatGddForView(amount)),
          sum(t('decay.decay'), formatGddForView(decay.decay)),
          sum(t('decay.total'), m('b', formatGddForView(amount + decay.decay))),
        ),
      ),
    )
  }

  #row(label: string, value: m.Children, selector = '.row') {
    return m(selector, m(LABEL, m('div', label)), m(VALUE, value))
  }

  #timePassedRow(start: Date, end: Date) {
    return m('.duration-row', this.#row(t('decay.past_time'), m('span', timePassed(start, end))))
  }
}

export type DecayToNowAttrs = { decay: number; balance: number }

/** What decayed since the newest booking: the balance then, less the decay, is the balance now. */
export class DecayToNow implements m.ClassComponent<DecayToNowAttrs> {
  view({ attrs: { decay, balance } }: m.Vnode<DecayToNowAttrs>) {
    return m(
      '.decayinformation-decay',
      heading(t('decay.calculation_decay'), '.mb-3.d-flex.align-items-center'),
      m(
        '.row',
        m(
          '.col',
          m(
            '.row',
            m('.col-12.col-md-4.col-lg-4', m('div', t('decay.decay'))),
            m(
              '.col.offset-1.offset-md-0.offset-lg-0',
              m(
                'div',
                `${formatGddForView(balance - decay)} ${decay === 0 ? t('math.minus') : ''} ${formatGddForView(decay)} ${t('math.equal')} `,
                m('b', formatGddForView(balance)),
              ),
            ),
          ),
        ),
      ),
    )
  }
}
