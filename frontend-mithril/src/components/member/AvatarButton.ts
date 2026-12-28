// AI-GENERATED — not an architecture reference
import { avatarLettering } from '@frontend/utils/avatarLettering'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { removeUserAvatar, setUserAvatar } from '@/graphql/pictures'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'
import type { Member } from '@/schema/Member'
import camera from '~icons/bi/camera-fill'
import classes from './AvatarButton.module.css'
import { AvatarCropper, type CroppedPicture } from './AvatarCropper'
import { MemberAvatar } from './MemberAvatar'

export type AvatarButtonAttrs = { member: Member }

/** The member's own face in the navbar, with the camera that offers to set or change it. */
export class AvatarButton implements m.ClassComponent<AvatarButtonAttrs> {
  #cropping = false

  async #save({ small, full }: CroppedPicture) {
    const answer = await request(
      setUserAvatar,
      { avatarSmall: small, avatarFull: full },
      booleanAnswer('setUserAvatar'),
    )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    session.updateMember({ avatar: small })
    this.#cropping = false
  }

  async #remove() {
    const answer = await request(removeUserAvatar, {}, booleanAnswer('removeUserAvatar'))
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    session.updateMember({ avatar: null })
    this.#cropping = false
    toastSuccess(t('avatar.removed'))
  }

  view({ attrs: { member } }: m.Vnode<AvatarButtonAttrs>) {
    const lettering = avatarLettering(member)
    return m(
      '.vue3-avatar',
      { class: classes.avatarButton },
      m(
        'button.avatar-button',
        {
          type: 'button',
          title: member.avatar ? t('avatar.change') : t('avatar.set'),
          style: { width: '61px', height: '61px' },
          onclick: () => {
            this.#cropping = true
          },
        },
        m(MemberAvatar, {
          size: 61,
          src: member.avatar ? `data:image/jpeg;base64,${member.avatar}` : undefined,
          initials: lettering.letters,
          colorSeed: lettering.colorSeed,
          quiet: !member.avatar,
        }),
        m('span.avatar-overlay', icon(camera)),
        m('span.avatar-badge', { class: member.avatar ? undefined : 'is-quiet' }, icon(camera)),
      ),
      this.#cropping &&
        m(AvatarCropper, {
          hasAvatar: member.avatar !== null,
          save: (picture) => this.#save(picture),
          remove: () => this.#remove(),
          onclose: () => {
            this.#cropping = false
          },
        }),
    )
  }
}
