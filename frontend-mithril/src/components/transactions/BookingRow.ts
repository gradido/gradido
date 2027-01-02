// AI-GENERATED — not an architecture reference

import { iconBadge } from '@/components/fragments/badges'
import { collapseArrow } from '@/components/fragments/collapseArrow'
import { textWithLinks } from '@/components/fragments/textWithLinks'
import './BookingRow.css'
import { avatarLettering } from '@frontend/utils/avatarLettering'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import { TransactionTypeId } from 'shared/browser'
import { BASE_PATH } from '@/browser/basePath'
import { ThankYouPhoto } from '@/components/greeting/ThankYouPhoto'
import { zoomOf } from '@/components/member/AvatarZoom'
import { LIST_AVATAR_SIZE, MemberAvatar } from '@/components/member/MemberAvatar'
import { Collapse } from '@/components/ui/Collapse'
import { IconType, VariantIcon } from '@/components/ui/VariantIcon'
import { formatGddForView } from '@/components/ui/viewHelper'
import { session } from '@/data/Session'
import { d, t } from '@/i18n'
import type { Booking } from '@/schema'
import { faceOf, greetingPhoto, transferPhoto } from '@/store/pictures'
import { bookingKind, DecayInformation } from './DecayInformation'

export type BookingRowAttrs = { booking: Booking }

/**
 * A booking: who it was with, when, what and how much, the memo on one line. A click opens the
 * memo whole and how the decay came about; the name is a button of its own, for the contact
 * window, which opens nothing until the conversations come (todo.md, step 15).
 */
export class BookingRow implements m.ClassComponent<BookingRowAttrs> {
  #open = false

  #toggle() {
    this.#open = !this.#open
  }

  view({ attrs: { booking } }: m.Vnode<BookingRowAttrs>) {
    const { id, typeId, linkedUser, memo, balanceDate } = booking
    const creation = typeId === TransactionTypeId.CREATION
    const pictured = { ...linkedUser, avatarUpdatedAt: linkedUser.avatarUpdatedAt ?? null }
    const face = creation ? undefined : faceOf(pictured)
    const lettering = avatarLettering(linkedUser)
    return m(
      '.pointer.mb-3.bg-white.app-box-shadow.gradido-border-radius.p-3.test-list-group-item',
      m(
        '.gdd-transaction',
        {
          id: `transaction-${id}`,
          'data-transaction-id': `transaction-${id}`,
          onclick: () => this.#toggle(),
        },
        m(
          '.row.align-items-center.gdd-transaction-row',
          { style: { '--transaction-face': `${LIST_AVATAR_SIZE}px` } },
          m(
            '.col-auto',
            face
              ? m(MemberAvatar, {
                  size: LIST_AVATAR_SIZE,
                  initials: lettering.letters,
                  colorSeed: lettering.colorSeed,
                  colorIndex: lettering.colorIndex,
                  src: face.source,
                  zoom: zoomOf(pictured, face, linkedUser.alias),
                })
              : iconBadge(IconType.gift, {
                  variant: 'white',
                  badge: 'text-bg-success rounded-5',
                  size: `${LIST_AVATAR_SIZE}px`,
                }),
          ),
          m(
            '.col.min-w-0',
            m(
              '.d-flex.align-items-center.gap-2',
              creation
                ? m('.fw-bold.min-w-0', linkedUser.alias)
                : m(
                    '.gdd-transaction-name.fw-bold.min-w-0',
                    m(
                      '.gdd-transaction-list-item-name',
                      m(
                        'button.gdd-transaction-list-item-open',
                        {
                          type: 'button',
                          'data-test': 'member-name-open',
                          onclick: (event: MouseEvent) => event.stopPropagation(),
                        },
                        linkedUser.alias,
                      ),
                    ),
                  ),
            ),
            !creation &&
              linkedUser.communityName &&
              m(
                '.small.text-muted',
                { 'data-test': 'transaction-community' },
                linkedUser.communityName,
              ),
            m('span.small', d(balanceDate, 'short')),
            m('span.ms-4.small', d(balanceDate, 'time')),
          ),
          m('.w-100.d-md-none'),
          m(
            '.col.col-md-3.col-lg-3.transaction-amount-col',
            m('.small.mb-2', bookingKind(typeId)),
            m(
              '.fw-bold',
              {
                class:
                  typeId === TransactionTypeId.RECEIVE
                    ? 'gradido-global-color-accent'
                    : typeId === TransactionTypeId.SEND
                      ? 'text-140'
                      : '',
                'data-test': 'transaction-amount',
              },
              formatGddForView(booking.amount),
            ),
            this.#wayOf(booking),
          ),
          m(
            '.col-auto.d-flex.justify-content-end.align-items-center.transaction-arrow-col',
            collapseArrow(
              this.#open,
              () => this.#toggle(),
              t('decay.calculation_decay'),
              `transaction-collapse-${id}`,
            ),
          ),
          memo && [
            m('.w-100'),
            m(
              '.col-12.mt-1.transaction-memo-col',
              m(
                '.transaction-memo',
                {
                  class: this.#open ? '' : 'transaction-memo-clamped',
                  'data-test': 'transaction-memo',
                  // opened, the memo is to be marked and copied, not to close the row
                  onclick: (event: MouseEvent) => this.#open && event.stopPropagation(),
                },
                this.#open && this.#picture(booking),
                textWithLinks(memo),
              ),
            ),
          ],
        ),
        m(
          Collapse,
          { open: this.#open, id: `transaction-collapse-${id}`, class: 'pb-4 pt-3' },
          m(DecayInformation, { booking }),
        ),
      ),
    )
  }

  // The picture of the greeting the booking was made from, or of the transfer, above the memo of
  // the opened row: a greeting's photo by the id of its link, a transfer's by this booking's.
  #picture({ id, typeId, linkId, linkedUser, greeting, picture }: Booking) {
    const shown = greeting ?? picture
    const motif = shown?.hasPicture ? null : thankYouMotif(shown?.motif, t)
    if (!shown?.hasPicture && !motif) {
      return undefined
    }
    const member = session.getMember()
    const sender =
      typeId === TransactionTypeId.SEND
        ? memberAlias(member?.alias, member?.gradidoID)
        : memberAlias(linkedUser.alias, linkedUser.gradidoID)
    return m(
      '.transaction-picture',
      { 'data-test': 'transaction-picture' },
      motif
        ? m('img.transaction-picture-image', {
            src: BASE_PATH + motif.src,
            alt: motif.name,
            width: THANK_YOU_MOTIF_WIDTH,
            height: THANK_YOU_MOTIF_HEIGHT,
          })
        : m(ThankYouPhoto, {
            photo: greeting && linkId ? greetingPhoto(linkId) : transferPhoto(id),
            class: 'transaction-picture-image',
            alt: t('thank-you-greeting.photo-of', { name: String(sender) }),
          }),
    )
  }

  // how the gradidos came: by a greeting, a link, or a card, by its name where the payer gave it one
  #wayOf({ linkId, greeting, thankYouCardLabel, viaThankYouCard }: Booking) {
    const way = (words: string, icon: IconType, dataTest: string | undefined) =>
      m(
        '.small',
        { 'data-test': dataTest },
        `${words} `,
        m(VariantIcon, { icon, variant: 'muted', class: 'm-mb-1' }),
      )
    if (linkId && greeting) {
      return way(t('via_greeting'), IconType.balloonHeart, 'via-greeting')
    }
    if (linkId) {
      return way(t('via_link'), IconType.link45deg, undefined)
    }
    if (thankYouCardLabel) {
      return way(thankYouCardLabel, IconType.cards, 'transaction-via-card')
    }
    return viaThankYouCard && way(t('via_card'), IconType.cards, 'transaction-via-card')
  }
}
