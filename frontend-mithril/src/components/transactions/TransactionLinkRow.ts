// AI-GENERATED — not an architecture reference
import { textWithLinks } from '@/components/fragments/textWithLinks'
import './TransactionLinkRow.css'
import { saveChatImageFile } from '@frontend/utils/chatImageSave'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { copyPicture, copyText, shareText, takesPicture } from '@/browser/copyAndShare'
import { greetingPicture } from '@/browser/greetingPicture'
import { qrCodePicture } from '@/browser/qrCode'
import { downloadThankYouCheque } from '@/browser/thankYouCheque'
import {
  type GreetingLink,
  greetingMailPicture,
  greetingPictureOf,
  greetingSheetFile,
  printGreetingSheet,
} from '@/browser/thankYouGreeting'
import { ThankYouPhoto } from '@/components/greeting/ThankYouPhoto'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Dropdown } from '@/components/ui/Dropdown'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { formatGddForView } from '@/components/ui/viewHelper'
import { linkDraft } from '@/data/linkDraft'
import { balance } from '@/data/Resource'
import { session } from '@/data/Session'
import { linkMailHref, linkText } from '@/data/TransactionLink.logic'
import { request } from '@/graphql/client'
import { deleteTransactionLink } from '@/graphql/transactionLinks'
import { d, t } from '@/i18n'
import type { TransactionLink } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'
import { greetingPhoto } from '@/store/pictures'
import clipboard from '~icons/bi/clipboard'
import download from '~icons/bi/download'
import dropletHalf from '~icons/bi/droplet-half'
import envelope from '~icons/bi/envelope'
import files from '~icons/bi/files'
import image from '~icons/bi/image'
import printer from '~icons/bi/printer'
import qrCode from '~icons/bi/qr-code'
import share from '~icons/bi/share'
import threeDotsVertical from '~icons/bi/three-dots-vertical'
import trash from '~icons/bi/trash'

export type TransactionLinkRowAttrs = {
  link: TransactionLink
  /** the link is gone: the lists are to be asked for anew */
  ondeleted: () => void
}

type OwnGreetingLink = GreetingLink & { id: number }

// the small photo a greeting of the list shows, where it carries one
async function smallPhoto(linkId: number) {
  const photo = greetingPhoto(linkId)
  await photo.ensureLoaded(undefined, photo.hasErrors() ? 0 : undefined)
  return photo.value ?? null
}

/**
 * A link of the member's own: until when it can be redeemed, how much it holds and what it lost
 * to the decay, a greeting's picture and for whom, its memo whole. Its menu hands an open link
 * on, a greeting on paper too; every link can be made once more, and deleted.
 */
export class TransactionLinkRow implements m.ClassComponent<TransactionLinkRowAttrs> {
  #window?: 'qrCode' | 'delete'
  // made as the menu opens: the copy has to happen within the tap on the mail entry
  #mailPicture?: Promise<Blob>
  // a sheet or a cheque is drawn on a canvas: one at a time, a tap in the reopened menu meanwhile
  // draws nothing
  #drawing = false

  #prepareMailPicture(link: OwnGreetingLink) {
    if (this.#mailPicture || !takesPicture()) {
      return
    }
    this.#mailPicture = (link.greeting.hasPicture ? smallPhoto(link.id) : Promise.resolve(null))
      .then((photo) => greetingPictureOf(link.greeting, photo))
      .then((picture) => (picture ? greetingMailPicture(picture) : Promise.reject()))
    // a picture that could not be made is no picture in the mail, and no error
    this.#mailPicture.catch(() => {
      this.#mailPicture = undefined
    })
  }

  // the sheet with the large photo, where the server has one: the small one is for the screen
  async #draw(work: () => Promise<unknown>, failed: (error: unknown) => string) {
    if (this.#drawing) {
      return
    }
    this.#drawing = true
    try {
      await work()
    } catch (error) {
      toastError(failed(error))
    } finally {
      this.#drawing = false
    }
  }

  #paper(link: OwnGreetingLink, work: (photo: string | null) => Promise<unknown>) {
    return this.#draw(
      async () => {
        let large: string | null = null
        try {
          if (link.greeting.hasPicture) {
            large = await greetingPicture(new URL(link.link).pathname.split('/').pop() ?? '')
          }
          await work(large ?? (link.greeting.hasPicture ? await smallPhoto(link.id) : null))
        } finally {
          if (large) {
            URL.revokeObjectURL(large)
          }
        }
      },
      () => t('thank-you-greeting.paper.failed'),
    )
  }

  async #saveSheet(link: GreetingLink, photo: string | null) {
    const file = await greetingSheetFile(link, photo)
    // a share sheet that wants a tap of its own is not waited for: the file is downloaded
    if ((await saveChatImageFile(file)) === 'again') {
      await saveChatImageFile(file, { computer: true })
    }
  }

  #duplicate({ id, amount, memo, greeting }: TransactionLink) {
    linkDraft.put({ id, amount, memo, greeting })
    m.route.set(greeting ? '/thank-you-greeting' : '/send', greeting ? undefined : { art: 'link' })
  }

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
    balance.askAnew()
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
          '.col-12.mt-1',
          link.greeting && this.#greetingMark(link.id, link.greeting),
          m('.transaction-link-memo', { 'data-test': 'link-memo' }, textWithLinks(link.memo)),
        ),
      ),
      this.#windowView(attrs),
    )
  }

  #greetingMark(linkId: number, greeting: NonNullable<TransactionLink['greeting']>) {
    const member = session.getMember()
    const photo = greeting.hasPicture ? greetingPhoto(linkId) : undefined
    const motif = thankYouMotif(greeting.motif, t)
    return m(
      '.transaction-link-greeting',
      { 'data-test': 'link-greeting' },
      photo
        ? m(ThankYouPhoto, {
            photo,
            class: 'transaction-link-greeting-motif',
            alt: t('thank-you-greeting.photo-of', {
              name: String(memberAlias(member?.alias, member?.gradidoID)),
            }),
          })
        : motif &&
            m('img.transaction-link-greeting-motif', {
              src: BASE_PATH + motif.src,
              alt: motif.name,
              width: THANK_YOU_MOTIF_WIDTH,
              height: THANK_YOU_MOTIF_HEIGHT,
            }),
      m(
        'span.transaction-link-greeting-label',
        { 'data-test': 'link-greeting-label' },
        greeting.recipientName
          ? t('thank-you-greeting.list.for', { name: greeting.recipientName })
          : t('thank-you-greeting.name'),
        ' ',
        photo?.value === null &&
          m(
            'span.transaction-link-greeting-missing',
            { 'data-test': 'link-greeting-photo-missing' },
            t('chatThread.imageMissing'),
          ),
      ),
    )
  }

  #menu(attrs: TransactionLinkRowAttrs, open: boolean) {
    const { link } = attrs
    const sender = session.member?.alias ?? ''
    const { greeting } = link
    const greetingLink = greeting && { ...link, greeting }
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
        entry(
          envelope,
          t('gdd_per_link.by-email'),
          {
            href: linkMailHref(link, sender),
            oncreate: () => greetingLink && this.#prepareMailPicture(greetingLink),
            onclick: () => {
              // the clipboard may refuse: the mail goes without the picture
              this.#mailPicture && copyPicture(this.#mailPicture).catch(() => undefined)
            },
          },
          'a',
        ),
        greetingLink && [
          entry(printer, t('thank-you-greeting.paper.print'), {
            onclick: () =>
              this.#paper(greetingLink, (photo) => printGreetingSheet(greetingLink, photo)),
          }),
          entry(image, t('thank-you-greeting.paper.save'), {
            onclick: () =>
              this.#paper(greetingLink, (photo) => this.#saveSheet(greetingLink, photo)),
          }),
        ],
        entry(download, t('thank-you-cheque.download'), {
          onclick: () =>
            this.#draw(
              () => downloadThankYouCheque(link),
              (error) => (error instanceof Error ? error.message : String(error)),
            ),
        }),
        entry(qrCode, t('qrCode'), { onclick: () => (this.#window = 'qrCode') }),
      ],
      entry(files, t('gdd_per_link.duplicate'), { onclick: () => this.#duplicate(link) }),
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
