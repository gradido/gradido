// AI-GENERATED — not an architecture reference
import { avatarLettering } from '@frontend/utils/avatarLettering'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import type { Member } from '@/schema/Member'
import camera from '~icons/bi/camera-fill'
import classes from './AvatarButton.module.css'
import { MemberAvatar } from './MemberAvatar'

export type AvatarButtonAttrs = { member: Member }

/**
 * The member's own face in the navbar, with the camera that offers to set or change it.
 * shortcut: the face does nothing yet; setting a picture comes with step 10
 */
export class AvatarButton implements m.ClassComponent<AvatarButtonAttrs> {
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
    )
  }
}
