// AI-GENERATED — not an architecture reference
import './RecipientNotFound.css'
import { LINK_VALID_DAYS } from '@frontend/constants'
import { focusStepHeading } from '@frontend/utils/focusStepHeading'
import { isGradidoId } from '@frontend/utils/gradidoAddress'
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { t } from '@/i18n'

export type RecipientNotFoundAttrs = {
  identifier: string
  communityName: string
  isEmail: boolean
  canChooseCommunity: boolean
  onsendbyemail: () => Promise<unknown>
  onchange: () => void
}

/**
 * Nobody has the account that was named: the name word for word -- a typing error is found by
 * reading it again --, the ways on where there are some (another community, a link by mail), and
 * back into the form, where everything entered still stands.
 */
export class RecipientNotFound implements m.ClassComponent<RecipientNotFoundAttrs> {
  // the step before is gone with the button that was pressed: the heading says what happened
  oncreate({ dom }: m.VnodeDOM<RecipientNotFoundAttrs>) {
    const heading = dom.querySelector('h2')
    if (heading) {
      focusStepHeading(heading)
    }
  }

  view({ attrs }: m.Vnode<RecipientNotFoundAttrs>) {
    const { identifier, communityName: community, isEmail, canChooseCommunity } = attrs
    const title = isEmail
      ? t('form.recipient-not-found.title-email', { community })
      : isGradidoId(identifier)
        ? t('form.recipient-not-found.title-gradido-id', { community })
        : t('form.recipient-not-found.title-username', { community })
    return m(
      '.recipient-not-found',
      { 'data-test': 'recipient-not-found' },
      m(
        '.recipient-not-found-card.bg-white.app-box-shadow.gradido-border-radius.p-3.p-md-4',
        m(
          'h2.h4.recipient-not-found-title',
          { tabindex: -1, 'data-test': 'recipient-not-found-title' },
          title,
        ),
        m(
          'p.recipient-not-found-identifier.text-break',
          { 'data-test': 'recipient-not-found-identifier' },
          identifier,
        ),
        canChooseCommunity &&
          m(
            '.recipient-not-found-door',
            m(
              'p',
              { 'data-test': 'recipient-not-found-other-community' },
              isEmail
                ? t('form.recipient-not-found.other-community')
                : t('form.recipient-not-found.other-community-entry'),
            ),
            m(
              'button.btn.btn-outline-secondary.recipient-not-found-button',
              {
                type: 'button',
                'data-test': 'recipient-not-found-choose-community',
                onclick: attrs.onchange,
              },
              t('form.recipient-not-found.choose-community'),
            ),
          ),
        isEmail &&
          m(
            '.recipient-not-found-door',
            m(
              'p',
              { 'data-test': 'recipient-not-found-by-email' },
              t('form.recipient-not-found.by-email', { days: LINK_VALID_DAYS }, LINK_VALID_DAYS),
            ),
            m(
              BusyButton,
              {
                class: 'btn-gradido recipient-not-found-button',
                'data-test': 'recipient-not-found-send-by-email',
                onclick: attrs.onsendbyemail,
              },
              t('form.recipient-not-found.send-by-email'),
            ),
          ),
        // beside a door a line of text; where it is the only way, a button like the others
        m(
          '.recipient-not-found-back',
          m(
            'button.btn',
            {
              type: 'button',
              class: canChooseCommunity || isEmail ? 'btn-link' : 'btn-outline-secondary',
              'data-test': 'recipient-not-found-change',
              onclick: attrs.onchange,
            },
            isEmail
              ? t('form.recipient-not-found.change-address')
              : t('form.recipient-not-found.change-entry'),
          ),
        ),
      ),
    )
  }
}
