// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { OwnCodeView } from '@/components/qrCode/OwnCodeView'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { thankYouCard } from '@/data/Resource'
import { t } from '@/i18n'
import type { ThankYouCards } from '@/schema'

/**
 * The member's own thank-you card, on the screen: label, code and community, in the order the
 * paper has them. The code is what the printed card shows; the PIN, the limits and the blocking
 * after three wrong PINs protect it. Where there is no card, the way to one.
 */
export class MyThankYouCard implements m.ClassComponent {
  oninit() {
    thankYouCard.ensureLoaded(undefined, 0)
  }

  view() {
    return m(Placeholder<ThankYouCards>, {
      type: PlaceholderType.Block,
      height: '380px',
      waitFor: thankYouCard,
      content: ({ thankYouCardSettings, thankYouCards }) => {
        const card = thankYouCards.find(({ blockedAt }) => !blockedAt)
        const title = t('pageTitle.my-thank-you-card')
        if (!card) {
          return m(
            OwnCodeView,
            { title },
            m(
              'div',
              m(
                'p.mt-3',
                thankYouCardSettings
                  ? t('my-codes.thank-you-card.no-card')
                  : t('my-codes.thank-you-card.not-set-up'),
              ),
              m(
                m.route.Link,
                { href: '/settings/thank-you-card', class: 'btn btn-gradido' },
                t('my-codes.thank-you-card.to-settings'),
              ),
            ),
          )
        }
        return m(
          OwnCodeView,
          {
            title,
            link: `${location.origin}/dk/${card.code}`,
            above: m('.fs-4.mb-3', { 'data-test': 'my-thank-you-card-label' }, card.label),
          },
          m(
            '.small.text-muted.mt-2',
            { 'data-test': 'my-thank-you-card-community' },
            CONFIG.COMMUNITY_NAME,
          ),
          // big: the one sentence read while the phone is held out to a stranger
          m('.fs-5.mt-4', t('my-codes.thank-you-card.hint')),
        )
      },
    })
  }
}
