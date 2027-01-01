import './GdtRow.css'
import m from 'mithril'
import { iconBadge } from '@/components/fragments/badges'
import { collapseArrow } from '@/components/fragments/collapseArrow'
import { Collapse } from '@/components/ui/Collapse'
import { IconType } from '@/components/ui/VariantIcon'
import { formatGdtForView } from '@/components/ui/viewHelper'
import { d, n, t } from '@/i18n'
import type { GdtEntry } from '@/schema'

export type GdtRowAttrs = { entry: GdtEntry }

/** A GDT entry: when, what for, how much; a click opens how it was worked out. */
export class GdtRow implements m.ClassComponent<GdtRowAttrs> {
  #open = false

  #toggle() {
    this.#open = !this.#open
  }

  view({ attrs: { entry } }: m.Vnode<GdtRowAttrs>) {
    const typeView = this.#viewForType(entry)
    const collapseId = `gdt-collapse-${entry.id}`
    return m(
      '.gdt-transaction-list',
      m(
        '.list-group.bg-white.app-box-shadow.gradido-border-radius.p-3.mb-3',
        {
          onclick: () => this.#toggle(),
        },
        m(
          '.row.align-items-center',
          m(
            '.col-3.col-md-2.col-lg-2',
            iconBadge(typeView.icon, {
              variant: '4',
              badge: 'text-bg-light rounded-circle gradido-global-color-accent',
              size: '4em',
            }),
          ),
          m(
            '.col',
            m(
              'div',
              m('span.small', d(entry.date, 'short')),
              m('span.small.ms-3', d(entry.date, 'time')),
            ),
            m('div', typeView.description),
            m('.small', typeView.detail),
          ),
          m(
            '.col-8.col-sm-8.col-md-3.col-lg-3.offset-3.offset-md-0.offset-lg-0',
            m('.small.mb-2', t('gdt.credit')),
            m('.fw-bold', formatGdtForView(typeView.credit)),
          ),
          m(
            '.col-12.col-md-1.col-lg-1.text-end',
            collapseArrow(this.#open, () => this.#toggle(), t('gdt.calculation'), collapseId),
          ),
        ),
        m(
          Collapse,
          { open: this.#open, id: collapseId, class: 'mt-2' },
          m(
            '.gdt-transaction-collapse.py-4.mb-4.gradido-no-border',
            m(
              '.row.gdt-list-collapse-header-text.mb-3',
              m('.col.collapse-headline', m('b', typeView.headline)),
            ),
            m(
              '.row.gdt-list-collapse-box--all',
              m(
                '.col-12.col-md-4.col-lg-4',
                typeView.calculation?.map(([label]) => m('div', label)),
              ),
              m(
                '.col.offset-1.offset-md-0.offset-lg-0',
                typeView.calculation?.map(([, sum]) => m('div', sum)),
              ),
            ),
          ),
        ),
      ),
    )
  }

  // what each kind of entry says, closed and opened
  #viewForType({ gdtEntryType, amount, comment, factor, gdt }: GdtEntry) {
    switch (gdtEntryType) {
      case 'ELOPAGE_PUBLISHER':
        return {
          icon: IconType.personCheck,
          description: t('gdt.recruited-member'),
          detail: '5%',
          credit: amount,
          headline: t('gdt.publisher'),
        }
      case 'GLOBAL_MODIFICATOR':
        return {
          icon: IconType.gift,
          description: t('gdt.gdt-received'),
          detail: comment,
          credit: gdt,
          headline: t('gdt.conversion-gdt-euro'),
          calculation: [
            [t('gdt.raise'), `${n(factor * 100)} %`],
            [
              t('gdt.conversion'),
              `${formatGdtForView(amount)} * ${n(factor * 100)} % = ${formatGdtForView(gdt)}`,
            ],
          ],
        }
      default:
        return {
          icon: IconType.heart,
          description: comment,
          detail: `${n(amount, 'decimal')} €`,
          credit: gdt,
          headline: t('gdt.calculation'),
          calculation: [
            [t('gdt.factor'), t('gdt.perEuro', { factor: n(factor) })],
            [
              t('gdt.formula'),
              `${n(amount, 'decimal')} € * ${n(factor)} GDT / € = ${formatGdtForView(gdt)}`,
            ],
          ],
        }
    }
  }
}
