// AI-GENERATED — not an architecture reference
import './LinkMade.css'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import m from 'mithril'
import { copyText, shareText } from '@/browser/copyAndShare'
import { qrCodePicture } from '@/browser/qrCode'
import { downloadThankYouCheque, thankYouCheque } from '@/browser/thankYouCheque'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { toastError } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { type HandedLink, linkMailHref, linkText } from '@/data/TransactionLink.logic'
import { t } from '@/i18n'
import copy from '~icons/bi/copy'
import download from '~icons/bi/download'
import envelope from '~icons/bi/envelope'
import lock from '~icons/bi/lock'
import share from '~icons/bi/share'

export type LinkMadeAttrs = { link: HandedLink; onclose: () => void }

/**
 * The link that was made, to hand on: shared, by mail, copied, as a cheque or a QR code. Handing
 * it on is what this view is for, so the device's own share leads.
 */
export class LinkMade implements m.ClassComponent<LinkMadeAttrs> {
  // the cheque as shown is the one downloaded: drawn once for both
  #cheque?: string

  async oninit({ attrs: { link } }: m.Vnode<LinkMadeAttrs>) {
    try {
      this.#cheque = await thankYouCheque(link)
    } catch {
      // the download draws it anew, and says what went wrong
    }
    m.redraw()
  }

  async #download(link: HandedLink) {
    try {
      await downloadThankYouCheque(link, this.#cheque)
    } catch (error) {
      toastError(error instanceof Error ? error.message : String(error))
    }
  }

  view({ attrs: { link, onclose } }: m.Vnode<LinkMadeAttrs>) {
    const member = session.getMember()
    const text = linkText(link, String(memberAlias(member?.alias, member?.gradidoID)))
    const copyLink = () => copyText(link.link, t('gdd_per_link.link-copied'))
    const copyWithText = () => copyText(text, t('gdd_per_link.link-and-text-copied'))
    return m(
      '.transaction-result-link.bg-white.app-box-shadow.gradido-border-radius.p-5',
      m('.h3.fw-bold.mb-4', t('gdd_per_link.created')),
      m(
        '.clipboard-copy',
        m(
          '.mb-4',
          m(
            'button.btn.btn-gradido.w-100',
            {
              type: 'button',
              'data-test': 'shareButton',
              onclick: () => shareText(text, copyWithText),
            },
            icon(share, { class: 'me-2' }),
            ` ${t('gdd_per_link.share')}`,
          ),
          // a real link: the browser opens the mail program from the tap itself
          m(
            'a.btn.btn-outline-secondary.w-100.mt-2',
            {
              href: linkMailHref(link, String(memberAlias(member?.alias, member?.gradidoID))),
              role: 'link',
              'aria-describedby': 'clipboard-copy-email-hint',
              'data-test': 'emailButton',
            },
            icon(envelope, { class: 'me-2' }),
            ` ${t('gdd_per_link.by-email')}`,
          ),
          m(
            '#clipboard-copy-email-hint.share-hint.small.mt-2',
            { 'data-test': 'emailHint' },
            m('span', t('gdd_per_link.opens-mail-program')),
          ),
          m(
            '.share-hint.small.mt-2',
            { 'data-test': 'linkHint' },
            icon(lock, { class: 'share-hint-icon' }),
            m('span', t('gdd_per_link.link-hint')),
          ),
        ),
        this.#copyRow(t('gdd_per_link.copy-link'), link.link, copyLink, 'copyLink'),
        this.#copyRow(
          t('gdd_per_link.copy-link-with-text'),
          text,
          copyWithText,
          'copyLinkWithText',
          '.copy-link-text',
        ),
      ),
      m(
        '.mb-4',
        m(
          'label.cheque-label',
          t('thank-you-cheque.download'),
          ' ',
          // drawn anew where the preview did not come: one cheque for one tap
          m(
            BusyButton,
            {
              class: 'btn-sm btn-secondary cheque-icon',
              'data-test': 'downloadCheque',
              onclick: () => this.#download(link),
            },
            icon(download),
          ),
        ),
        this.#cheque &&
          m(
            '.text-center',
            m('img.cheque-preview.pointer', {
              src: this.#cheque,
              alt: t('thank-you-cheque.download'),
              onclick: () => this.#download(link),
            }),
          ),
      ),
      m('label.fw-bold', t('qrCode')),
      m(
        '.text-center',
        m('div', m('img.mw-100', { src: qrCodePicture(link.link), alt: t('qrCode') })),
        m(
          'div',
          m(
            'button.btn.btn-gradido.mt-4',
            { type: 'button', 'data-test': 'close-btn', onclick: onclose },
            t('form.close'),
          ),
        ),
      ),
    )
  }

  #copyRow(label: string, words: string, onclick: () => unknown, dataTest: string, more = '') {
    return m(
      '.mb-4',
      m(
        'label.copy-label',
        label,
        ' ',
        m(
          'button.btn.btn-sm.btn-secondary.copy-icon',
          { type: 'button', 'data-test': `${dataTest}Button`, onclick },
          icon(copy),
        ),
      ),
      m(
        `.copy-link-card${more}.pointer.text-center.gradido-border-radius.p-3`,
        { 'data-test': dataTest, onclick },
        words,
      ),
    )
  }
}
