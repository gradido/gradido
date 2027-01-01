// AI-GENERATED — not an architecture reference
import './GreetingDone.css'
import { saveChatImageFile } from '@frontend/utils/chatImageSave'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import { copyPicture, copyText, shareText, takesPicture } from '@/browser/copyAndShare'
import {
  type GreetingLink,
  greetingMailPicture,
  greetingPictureOf,
  greetingSheetFile,
  printGreetingSheet,
} from '@/browser/thankYouGreeting'
import { BusyButton } from '@/components/ui/BusyButton'
import { toastError } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { linkMailHref, linkText } from '@/data/TransactionLink.logic'
import { d, t } from '@/i18n'

export type GreetingDoneAttrs = {
  link: GreetingLink
  /** the photo as it was cut, where the greeting carries one */
  photo: string | null
  onanother: () => void
}

/**
 * The greeting is made: its picture, the ways to hand the link on -- the device's share sheet,
 * a mail with the picture in the clipboard, the link alone, the card on paper -- and the sentence
 * that goes with the link.
 */
export class GreetingDone implements m.ClassComponent<GreetingDoneAttrs> {
  // made at once: the copy has to happen within the tap on the mail button
  #mailPicture?: Promise<Blob>
  #copyRefused = false
  #paperBusy = false
  // the share sheet asked for a tap of its own: the file waits for it
  #waitingFile?: File

  oninit({ attrs: { link, photo } }: m.Vnode<GreetingDoneAttrs>) {
    const picture = greetingPictureOf(link.greeting, photo)
    if (picture && takesPicture()) {
      this.#mailPicture = greetingMailPicture(picture)
      // a picture that could not be made is no picture in the mail, and no error
      this.#mailPicture.catch(() => {
        this.#mailPicture = undefined
      })
    }
  }

  async #paper(work: () => Promise<unknown>) {
    if (this.#paperBusy) {
      return
    }
    this.#paperBusy = true
    try {
      await work()
    } catch {
      toastError(t('thank-you-greeting.paper.failed'))
    } finally {
      this.#paperBusy = false
      m.redraw()
    }
  }

  #save(link: GreetingLink, photo: string | null) {
    return this.#paper(async () => {
      const file = this.#waitingFile ?? (await greetingSheetFile(link, photo))
      const outcome = await saveChatImageFile(file)
      this.#waitingFile = outcome === 'again' ? file : undefined
    })
  }

  view({ attrs: { link, photo, onanother } }: m.Vnode<GreetingDoneAttrs>) {
    const member = session.getMember()
    const sender = String(memberAlias(member?.alias, member?.gradidoID))
    const { greeting } = link
    const text = linkText(link, sender)
    const picture = greetingPictureOf(greeting, photo)
    const name = greeting.recipientName
    return m(
      '.thank-you-greeting-done',
      { 'data-test': 'thank-you-greeting-done' },
      m(
        '.tyg-done-head.page-text',
        picture
          ? m('img.tyg-done-motif', {
              src: picture,
              alt: greeting.hasPicture
                ? t('thank-you-greeting.photo-of', { name: sender })
                : thankYouMotif(greeting.motif, t)?.name,
              width: THANK_YOU_MOTIF_WIDTH,
              height: THANK_YOU_MOTIF_HEIGHT,
              'data-test': greeting.hasPicture
                ? 'thank-you-greeting-done-photo'
                : 'thank-you-greeting-done-motif',
            })
          : undefined,
        m(
          '.tyg-done-head-text',
          m(
            'h2.h4.mb-1.tyg-done-title',
            { tabindex: -1, 'data-test': 'thank-you-greeting-done-title' },
            name
              ? t('thank-you-greeting.done.title-for', { name })
              : t('thank-you-greeting.done.title'),
          ),
          m(
            '.tyg-done-muted.small',
            { 'data-test': 'thank-you-greeting-done-waits' },
            t('thank-you-greeting.done.waits-until', { date: d(link.validUntil, 'short') }),
          ),
        ),
      ),
      m(
        '.tyg-done-card.bg-white.app-box-shadow.gradido-border-radius',
        m(
          'button.btn.btn-md.btn-gradido.tyg-done-button',
          {
            type: 'button',
            'data-test': 'thank-you-greeting-share',
            onclick: () =>
              shareText(text, () => copyText(text, t('thank-you-greeting.share.copied'))),
          },
          t('gdd_per_link.share'),
        ),
        m(
          'a.btn.btn-md.btn-outline-secondary.tyg-done-button',
          {
            href: linkMailHref(link, sender),
            role: 'link',
            'aria-describedby': 'tyg-done-email-hint',
            'data-test': 'thank-you-greeting-email',
            onclick: () => {
              // the clipboard may refuse: the mail goes without the picture
              this.#mailPicture && copyPicture(this.#mailPicture).catch(() => undefined)
            },
          },
          t('gdd_per_link.by-email'),
        ),
        m(
          'p#tyg-done-email-hint.tyg-done-email-hint.tyg-done-muted.mb-0',
          { 'data-test': 'thank-you-greeting-email-hint' },
          [
            t('gdd_per_link.opens-mail-program'),
            picture && takesPicture() ? t('gdd_per_link.picture-in-clipboard') : undefined,
          ]
            .filter(Boolean)
            .join(' '),
        ),
        m(
          'button.btn.btn-md.btn-outline-secondary.tyg-done-button',
          {
            type: 'button',
            disabled: this.#copyRefused,
            'data-test': 'thank-you-greeting-copy',
            onclick: async () => {
              this.#copyRefused = !(await copyText(link.link, t('gdd_per_link.link-copied')))
              m.redraw()
            },
          },
          t('gdd_per_link.copy-link'),
        ),
        m(
          '.tyg-done-paper',
          { role: 'group', 'aria-labelledby': 'tyg-done-paper-title' },
          m(
            '#tyg-done-paper-title.tyg-done-paper-title',
            { 'data-test': 'thank-you-greeting-paper-title' },
            t('thank-you-greeting.paper.title'),
          ),
          // one sheet at a time: the other button waits, the pressed one spins
          m(
            BusyButton,
            {
              class: 'btn-md btn-outline-secondary tyg-done-button',
              disabled: this.#paperBusy,
              'data-test': 'thank-you-greeting-print',
              onclick: () => this.#paper(() => printGreetingSheet(link, photo)),
            },
            t('thank-you-greeting.paper.print'),
          ),
          m(
            BusyButton,
            {
              class: 'btn-md btn-link tyg-done-save',
              disabled: this.#paperBusy,
              'data-test': 'thank-you-greeting-save',
              onclick: () => this.#save(link, photo),
            },
            this.#waitingFile ? t('chatThread.imageSaveAgain') : t('thank-you-greeting.paper.save'),
          ),
          m(
            'p.tyg-done-paper-hint.tyg-done-muted.mb-0',
            { 'data-test': 'thank-you-greeting-paper-hint' },
            t('thank-you-greeting.paper.hint'),
          ),
        ),
      ),
      m(
        '.tyg-done-sentence.page-text',
        m('.tyg-done-label', t('thank-you-greeting.done.sentence-lead')),
        m('blockquote.tyg-done-quote', { 'data-test': 'thank-you-greeting-share-text' }, text),
        m(
          'p.tyg-done-muted.small.mb-0',
          { 'data-test': 'thank-you-greeting-edit-hint' },
          t('thank-you-greeting.done.edit-hint'),
        ),
      ),
      m(
        '.tyg-done-foot.tyg-done-muted.small.page-text',
        m(
          'p',
          { 'data-test': 'thank-you-greeting-link-hint' },
          greeting.hasPicture
            ? t('thank-you-greeting.done.link-hint-photo')
            : t('thank-you-greeting.done.link-hint'),
        ),
        m(
          'p.mb-0',
          { 'data-test': 'thank-you-greeting-find-again' },
          t('thank-you-greeting.done.find-again', {
            transactions: t('navigation.transactions'),
            links: t('gdd_per_link.links_sum'),
          }),
        ),
      ),
      m(
        '.tyg-done-another',
        m(
          'button.btn.btn-md.btn-outline-secondary',
          { type: 'button', 'data-test': 'thank-you-greeting-another', onclick: onanother },
          t('thank-you-greeting.done.another'),
        ),
      ),
    )
  }
}
