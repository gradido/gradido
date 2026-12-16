// AI-GENERATED — not an architecture reference
import './MemberAvatar.css'
import { AVATAR_COLOR_PALETTE, avatarPaletteEntry } from '@frontend/utils/avatarColor'
import m from 'mithril'

export type MemberAvatarAttrs = m.Attributes & {
  /** in pixels */
  size: number
  initials: string
  /** a picture instead of the letters, as a data URI */
  src?: string
  /** where the colour comes from where that is not the letters shown */
  colorSeed?: string
  /** the colour as the server worked it out, for a member of whom only the alias travels */
  colorIndex?: number | null
  /** No picture yet, and the member can set one: pale, with a dashed ring. */
  quiet?: boolean
}

/**
 * The circle of a member: their picture, or their letters on their colour. Every other
 * attribute goes to the circle (`class`, `aria-hidden`).
 */
export class MemberAvatar implements m.ClassComponent<MemberAvatarAttrs> {
  view({
    attrs: { size, initials, src, colorSeed, colorIndex, quiet, ...circle },
  }: m.Vnode<MemberAvatarAttrs>) {
    const palette =
      AVATAR_COLOR_PALETTE[colorIndex ?? -1] ?? avatarPaletteEntry(colorSeed ?? initials)
    return m(
      '.app-avatar.d-flex.justify-content-center.align-items-center.rounded-circle',
      {
        ...circle,
        class: [circle.class, quiet && !src ? 'app-avatar-quiet' : ''].join(' '),
        style: {
          width: `${size}px`,
          height: `${size}px`,
          backgroundColor: src || quiet ? undefined : palette.bg,
          textTransform: 'uppercase',
        },
      },
      src
        ? m('img.app-avatar-image', { src, alt: '' })
        : m(
            'span.font-medium',
            {
              style: {
                fontSize: `${size * 0.4}px`,
                lineHeight: '1',
                color: quiet ? undefined : '#fff',
              },
            },
            initials,
          ),
    )
  }
}
