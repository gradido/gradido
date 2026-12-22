// AI-GENERATED — not an architecture reference
import m from 'mithril'
import type { MemberAvatarAttrs } from '@/components/member/MemberAvatar'
import { Modal } from '@/components/ui/Modal'
import { request } from '@/graphql/client'
import { keptPictureFull, memberAvatarFull } from '@/graphql/pictures'
import { t } from '@/i18n'
import { keptPictureFullSchema, memberAvatarFullSchema } from '@/schema/Picture'
import type { Pictured } from '@/store/pictures'
import classes from './AvatarZoom.module.css'

type Shown = {
  /** the small picture this device holds: shown at once */
  small: string
  /** whose picture it is, for a screen reader */
  label: string
  /** the full size, once it is there */
  full?: string
}

/**
 * The one face shown large, whichever circle was clicked -- a window to each circle would be one
 * to each message.
 */
class AvatarZoomState {
  shown?: Shown

  /**
   * Shows the face of `pictured` large: the small one at once, sharpened as the full size
   * arrives; the member's own picture of them where they keep one (`kept`). A failure says
   * nothing: the small picture is the honest answer while the large cannot be had.
   */
  async open({ gradidoID, communityUuid }: Pictured, small: string, label: string, kept: boolean) {
    const shown: Shown = { small, label }
    this.shown = shown
    const variables = { ref: { gradidoID, communityUuid } }
    const answer = kept
      ? await request(keptPictureFull, variables, keptPictureFullSchema).then(
          (picture) => picture.success && picture.value.keptPictureFull,
        )
      : await request(memberAvatarFull, variables, memberAvatarFullSchema).then(
          (picture) => picture.success && picture.value.memberAvatarFull,
        )
    // into this opening's own object: closed meanwhile, or another face opened, it shows nowhere
    shown.full = answer || undefined
  }

  close() {
    this.shown = undefined
  }
}

export const avatarZoom = new AvatarZoomState()

/**
 * What makes the face of `pictured`, called `name`, open large on a click; nothing where it shows
 * no picture: letters large promise nothing.
 */
export function zoomOf(
  pictured: Pictured,
  { source, kept }: { source?: string; kept: boolean },
  name: string | null,
): MemberAvatarAttrs['zoom'] {
  if (!source) {
    return undefined
  }
  // what the button says, and what the picture opened is called
  const [label, picture] = kept
    ? name
      ? [t('keptPicture.zoom-open', { name }), t('keptPicture.title', { name })]
      : [t('keptPicture.zoom-open-plain'), t('keptPicture.mine')]
    : name
      ? [t('avatar.zoom-open', { name }), t('avatar.zoom-picture', { name })]
      : [t('avatar.zoom-open-plain'), t('avatar.zoom-picture-plain')]
  return { label, open: () => avatarZoom.open(pictured, source, picture, kept) }
}

/**
 * The face opened, large and round, without a head or buttons: a click on it or beside it, or
 * Escape, closes it. The full size lies over the small one: it sharpens, it does not blink.
 * Drawn once, by the layout.
 */
export class AvatarZoom implements m.ClassComponent {
  view() {
    const { shown } = avatarZoom
    return (
      shown &&
      m(
        Modal,
        {
          onclose: () => avatarZoom.close(),
          centered: true,
          label: shown.label,
          contentClass: classes.avatarZoomContent,
          bodyClass: classes.avatarZoomBody,
        },
        m(
          'button',
          {
            type: 'button',
            class: classes.avatarZoomCloser,
            'aria-label': t('form.close'),
            onclick: () => avatarZoom.close(),
          },
          m('span', { class: classes.avatarZoomStage }, [
            m('img', { class: classes.avatarZoomImage, src: shown.small, alt: shown.label }),
            shown.full &&
              m('img', {
                class: classes.avatarZoomImage,
                src: shown.full,
                alt: '',
                'data-test': 'member-avatar-zoom-full',
              }),
          ]),
        ),
      )
    )
  }
}
