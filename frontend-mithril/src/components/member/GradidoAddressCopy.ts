// AI-GENERATED — not an architecture reference

import CONFIG from '@frontend/config'
import m from 'mithril'
import { copyText } from '@/browser/copyAndShare'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import copyIcon from '~icons/bi/copy'
import classes from './GradidoAddressCopy.module.css'

export type GradidoAddressCopyAttrs = {
  /** the user name of a member, or their Gradido ID */
  alias: string
  /**
   * false on the page behind the address itself (the public profile), where a link would lead
   * to the page one is on: there the whole address is the copy button
   */
  linked?: boolean
}

/**
 * The Gradido address of a member (`host/u/name`), shown without its scheme, linked and copied
 * with it: without one a phone does not offer to open it. The link opens a new tab, and a copy
 * button stands behind it (Bernd, 22.12.2026).
 */
export class GradidoAddressCopy implements m.ClassComponent<GradidoAddressCopyAttrs> {
  view({ attrs: { alias, linked = true } }: m.Vnode<GradidoAddressCopyAttrs>) {
    const link = new URL(`/u/${encodeURIComponent(alias)}`, CONFIG.COMMUNITY_URL)
    const copy = () =>
      copyText(link.href, t('gradidoid-copied-to-clipboard'), t('gradidoid-not-copied'))
    // Two parts that each stay whole: the community on one line, `/u/name` on the next where
    // both do not fit; only a part wider than the place breaks inside.
    const host = m(
      'span.address-part.d-inline-block.mw-100',
      { 'data-test': 'gradido-address-host' },
      link.host,
    )
    if (!linked) {
      return m(
        'button.copy-clipboard-button',
        {
          type: 'button',
          class: classes['copy-clipboard-button'],
          title: t('copy-to-clipboard'),
          'data-test': 'gradido-address-copy',
          onclick: copy,
        },
        host,
        // the icon in the second part, so that it never stands alone
        m(
          'span.address-part.d-inline-block.mw-100',
          { 'data-test': 'gradido-address-path' },
          `/u/${alias} `,
          icon(copyIcon),
        ),
      )
    }
    // Two links to the same page, one per part, and the copy button in the second part's flex
    // row, which keeps it beside `/u/name` however that line wraps. The community's link is for
    // the mouse only; keyboard and screen reader get one link, named with the whole address.
    const anchor = { href: link.href, target: '_blank', rel: 'noopener' }
    return m(
      'span.gradido-address',
      { class: classes['gradido-address'], 'data-test': 'gradido-address' },
      // the community as plain text in its link (the link is the box that stays whole), as in the
      // old wallet: an inline box inside would make the line a pixel higher
      m(
        'a.address-host-link',
        { ...anchor, tabindex: -1, 'aria-hidden': 'true' },
        m('span', { 'data-test': 'gradido-address-host' }, link.host),
      ),
      m(
        'span.address-rest',
        m(
          'a.address-link',
          {
            ...anchor,
            'aria-label': `${link.host}/u/${alias}`,
            'data-test': 'gradido-address-link',
          },
          m('span', { 'data-test': 'gradido-address-path' }, `/u/${alias}`),
        ),
        m(
          'button.address-copy',
          {
            type: 'button',
            title: t('copy-to-clipboard'),
            'aria-label': t('copy-to-clipboard'),
            'data-test': 'gradido-address-copy',
            onclick: copy,
          },
          icon(copyIcon),
        ),
      ),
    )
  }
}
