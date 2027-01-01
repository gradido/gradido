// AI-GENERATED — not an architecture reference
import { textWithLinks } from '@/components/fragments/textWithLinks'
import './TransactionLinkRow.css'
import m from 'mithril'
import { copyText, shareText } from '@/browser/copyAndShare'
import { qrCodePicture } from '@/browser/qrCode'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Dropdown } from '@/components/ui/Dropdown'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { formatGddForView } from '@/components/ui/viewHelper'
import { balance } from '@/data/Resource'
import { session } from '@/data/Session'
import { linkMailHref, linkText } from '@/data/TransactionLink.logic'
import { request } from '@/graphql/client'
import { deleteTransactionLink } from '@/graphql/transactionLinks'
import { d, t } from '@/i18n'
import type { TransactionLink } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'
import clipboard from '~icons/bi/clipboard'
import dropletHalf from '~icons/bi/droplet-half'
import envelope from '~icons/bi/envelope'
import qrCode from '~icons/bi/qr-code'
import share from '~icons/bi/share'
import threeDotsVertical from '~icons/bi/three-dots-vertical'
import trash from '~icons/bi/trash'

export type TransactionLinkRowAttrs = {
  link: TransactionLink
  /** the link is gone: the lists are to be asked for anew */
  ondeleted: () => void
}

/**
 * A link of the member's own: until when it can be redeemed, how much it holds and what it lost
 * to the decay, its memo whole. Its menu hands an open link on; every link can be deleted.
 */
export class TransactionLinkRow implements m.ClassComponent<TransactionLinkRowAttrs> {
  #window?: 'qrCode' | 'delete'

  async #delete({ link, ondeleted }: TransactionLinkRowAttrs) {
    const answer = await request(
      deleteTransactionLink,
      { id: link.id },
      booleanAnswer('deleteTransactionLink'),
    )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    toastSuccess(t('gdd_per_link.deleted'))
    // what the link held back is the member's again
    balance.ensureLoaded(undefined, 0)
    ondeleted()
  }

  view({ attrs }: m.Vnode<TransactionLinkRowAttrs>) {
    const { link } = attrs
    const open = link.validUntil > new Date()
    return m(
      '.transaction-link.mb-2',
      m(
        '.row.align-items-center.pt-2.pb-2',
        { class: open ? '' : 'light-gray-text' },
        m(
          '.col.min-w-0',
          m(
            '.fw-bold.min-w-0',
            { 'data-test': 'link-validity' },
            open ? t('gdd_per_link.validUntil') : t('gdd_per_link.expiredOn'),
          ),
          m('span.small', d(link.validUntil, 'short')),
          m('span.ms-4.small', d(link.validUntil, 'time')),
        ),
        m(
          '.col-auto',
          m('.fw-bold', { 'data-test': 'link-amount' }, formatGddForView(link.amount)),
          // an expired link holds nothing back any more; the empty line keeps the amount level
          open
            ? m(
                '.small',
                { 'data-test': 'link-decay' },
                icon(dropletHalf, { height: '13', class: 'mb-1' }),
                ` ${formatGddForView(link.amount - link.holdAvailableAmount)}`,
              )
            : m('.small', { 'aria-hidden': 'true' }, '\u00a0'),
        ),
        m('.col-auto.d-flex.justify-content-end.align-items-center', this.#menu(attrs, open)),
        m('.w-100'),
        m(
          '.col-12.mt-1.transaction-link-memo',
          { 'data-test': 'link-memo' },
          textWithLinks(link.memo),
        ),
      ),
      this.#windowView(attrs),
    )
  }

  #menu(attrs: TransactionLinkRowAttrs, open: boolean) {
    const { link } = attrs
    const sender = session.member?.alias ?? ''
    const entry = (iconSvg: string, words: string, more: Record<string, unknown>, tag = 'button') =>
      m(
        'li',
        { role: 'none' },
        m(
          `${tag}.dropdown-item`,
          {
            role: 'menuitem',
            tabindex: -1,
            type: tag === 'button' ? 'button' : undefined,
            ...more,
          },
          icon(iconSvg),
          ` ${words}`,
        ),
      )
    return m(
      Dropdown,
      {
        buttonClass: 'btn btn-secondary btn-sm dropdown-toggle transaction-link-menu-button',
        buttonContent: icon(threeDotsVertical),
        label: t('gdd_per_link.menu'),
        end: true,
      },
      open && [
        entry(clipboard, t('gdd_per_link.copy-link'), {
          onclick: () => copyText(link.link, t('gdd_per_link.link-copied')),
        }),
        entry(share, t('gdd_per_link.share'), {
          onclick: () => {
            const text = linkText(link, sender)
            return shareText(text, () => copyText(text, t('gdd_per_link.link-and-text-copied')))
          },
        }),
        // a real link: the browser opens the mail program from the tap itself
        entry(envelope, t('gdd_per_link.by-email'), { href: linkMailHref(link, sender) }, 'a'),
        entry(qrCode, t('qrCode'), { onclick: () => (this.#window = 'qrCode') }),
      ],
      entry(trash, t('delete'), { onclick: () => (this.#window = 'delete') }),
    )
  }

  #windowView(attrs: TransactionLinkRowAttrs) {
    const close = () => {
      this.#window = undefined
    }
    const { link } = attrs
    if (this.#window === 'qrCode') {
      return m(
        Modal,
        { title: t('qrCode'), centered: true, onclose: close, footer: m('em', link.link) },
        m('img.d-block.mx-auto.mw-100', { src: qrCodePicture(link.link), alt: t('qrCode') }),
      )
    }
    return (
      this.#window === 'delete' &&
      m(
        ConfirmModal,
        {
          title: t('gdd_per_link.delete-the-link'),
          yes: t('delete'),
          variant: 'danger',
          onyes: () => this.#delete(attrs),
          onclose: close,
        },
        m('em', link.link),
      )
    )
  }
}
