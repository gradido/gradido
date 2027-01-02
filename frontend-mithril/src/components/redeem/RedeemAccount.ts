// AI-GENERATED — not an architecture reference
import { memberAlias } from '@frontend/utils/gradidoAddress'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import * as v from 'valibot'
import { BASE_PATH } from '@/browser/basePath'
import { accountFields } from '@/components/fragments/accountFields'
import { BusyButton } from '@/components/ui/BusyButton'
import { Form } from '@/components/ui/form/Form'
import { t } from '@/i18n'
import { type AccountFieldsSchema, accountFieldsSchema, type MemberLink } from '@/schema'

export type AccountValues = v.InferOutput<AccountFieldsSchema>

export type RedeemAccountAttrs = {
  link: MemberLink
  /** the photo of a greeting that carries one, as the sheet showed it; null where none has come */
  picture: string | null
  onsubmit: (values: AccountValues) => Promise<unknown>
}

/**
 * "Konto anlegen", on the page a thank-you arrived on: whoever accepts it and has no account opens
 * one right here, and the page signs them in and books it. ⛔ The password stands in the form
 * alone: not in the address, not in a store, not in a message.
 */
export class RedeemAccount implements m.ClassComponent<RedeemAccountAttrs> {
  view({ attrs: { link, picture, onsubmit }, children }: m.CVnode<RedeemAccountAttrs>) {
    // a JavaScript file of the old wallet: typed as nothing in particular
    const sender = String(memberAlias(link.senderUser.alias, link.senderUser.gradidoID))
    const schema = accountFieldsSchema()
    return m(
      '.redeem-account',
      m(
        'p.alert.gradido-border-radius.redeem-account-strip',
        { 'data-test': 'redeem-thanks-strip' },
        this.#stripPicture(link, picture, sender),
        m('span', t('redeem-thanks.account-strip', { name: sender })),
      ),
      m(
        'h2.h4.redeem-thanks-title',
        { 'data-test': 'redeem-thanks-title' },
        t('redeem-thanks.account-title'),
      ),
      m('p.redeem-account-text', t('redeem-thanks.account-text')),
      m(
        Form<typeof schema>,
        {
          class: 'redeem-account-form',
          role: 'form',
          schema,
          onsubmit,
          submitBusyButton: m(
            BusyButton,
            {
              class: 'btn-gradido redeem-thanks-accept',
              'data-test': 'redeem-thanks-open-account',
            },
            t('redeem-thanks.accept'),
          ),
          submitPlaceClass: 'redeem-thanks-actions',
        },
        // the sentence under the passwords names who sees that the confirmation is missing
        accountFields(schema, t('site.signup.guarantorHint', { name: sender })),
      ),
      children,
    )
  }

  // the greeting's picture small, or the sender's face where the link has no picture of its own
  #stripPicture(link: MemberLink, picture: string | null, sender: string) {
    const size = { width: THANK_YOU_MOTIF_WIDTH, height: THANK_YOU_MOTIF_HEIGHT }
    if (link.greeting?.hasPicture) {
      return picture
        ? m('img.redeem-account-picture.is-photo', {
            src: picture,
            alt: t('thank-you-greeting.photo-of', { name: sender }),
            ...size,
          })
        : m('span.redeem-account-picture.is-photo', { 'aria-hidden': 'true' })
    }
    const motif = thankYouMotif(link.greeting?.motif, t)
    if (motif) {
      return m('img.redeem-account-picture', { src: BASE_PATH + motif.src, alt: '', ...size })
    }
    return link.senderAvatar
      ? m('img.redeem-account-face', {
          src: `data:image/jpeg;base64,${link.senderAvatar}`,
          alt: '',
          'aria-hidden': 'true',
          width: 48,
          height: 48,
        })
      : undefined
  }
}
