// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import box from '~icons/bi/box-seam'
import heart from '~icons/bi/heart-fill'
import search from '~icons/bi/search'

export type MatchingInfoAttrs = { tab: string }

/** Beside the matching: what the kinds of entry are, what it is for, where it stands. */
export class MatchingInfo implements m.ClassComponent<MatchingInfoAttrs> {
  // a kind of entry: its symbol in its colour, its word and what it means
  #kind(glyph: string, color: string, word: string, description: string) {
    return m(
      'li.d-flex.align-items-baseline.gap-2.mb-1',
      icon(glyph, { style: `color: ${color}` }),
      m('span', m('strong', word), ' — ', description),
    )
  }

  view({ attrs: { tab } }: m.Vnode<MatchingInfoAttrs>) {
    if (tab === 'entries') {
      return m(
        '.text-dark',
        m('h3', t('matching.info.entries.heading')),
        m('p', t('matching.info.entries.text')),
        m(
          'ul.list-unstyled',
          this.#kind(
            heart,
            '#f00',
            t('matching.type.interesse.word'),
            t('matching.type.interesse.desc'),
          ),
          this.#kind(
            box,
            '#10b981',
            t('matching.type.angebot.word'),
            t('matching.type.angebot.desc'),
          ),
          this.#kind(
            search,
            '#4658ff',
            t('matching.type.gesuch.word'),
            t('matching.type.gesuch.desc'),
          ),
        ),
        m('p', t('matching.info.entries.paused')),
      )
    }
    if (tab === 'about') {
      return m(
        '.text-dark',
        m('h3', t('matching.info.about.heading')),
        m('p', t('matching.info.about.p1')),
        m('p', t('matching.info.about.p2')),
      )
    }
    if (tab === 'position') {
      return m(
        '.text-dark',
        m('h3', t('matching.info.position.heading')),
        m('p', t('matching.info.position.p1')),
        m('p', t('matching.info.position.p2')),
      )
    }
    return undefined
  }
}
