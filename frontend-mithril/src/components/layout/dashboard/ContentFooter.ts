import CONFIG from '@frontend/config'
import m from 'mithril'
import { locale, t } from '@/i18n'
import classes from './ContentFooter.module.css'

function link(href: string, text: string) {
  return m('li.nav-item', m('a.nav-link.c-grey', { href, target: '_blank', rel: 'noopener' }, text))
}

/** Under every page for members: the version, and the community's links. */
export class ContentFooter implements m.ClassComponent {
  view() {
    return m(
      'footer.footer.m-4.p-4.bg-transparent',
      { class: classes.footer },
      m(
        '.row.align-items-center.mt-4.justify-content-lg-between',
        m(
          '.col',
          m(
            '.copyright.text-center.text-lg-center.text-muted',
            `${t('footer.copyright.year', { year: new Date().getFullYear() })} `,
            m(
              'a.fw-bold.ms-1',
              { href: `https://gradido.net/${locale}`, target: '_blank' },
              // never broken at its hyphen: `wbr` gives the line its place after the bar
              m('span.text-nowrap', t('footer.copyright.link')),
            ),
            m('span.separator-start.ms-2.ps-2.d-none.d-lg-inline', { 'aria-hidden': 'true' }),
            m('wbr'),
            m(
              // balanced where even a line of its own is too narrow for the version (measured 10.11.2026:
              // French below 300px, Greek, Russian and Turkish at 260px), so that the number does
              // not stand alone on the second line
              'span.copyright-version.gradido-global-text-balance.d-block.d-lg-inline',
              m(
                'a',
                {
                  href: `https://github.com/gradido/gradido/commit/${CONFIG.BUILD_COMMIT}`,
                  target: '_blank',
                },
                t('footer.app_version', { version: CONFIG.APP_VERSION }),
              ),
            ),
          ),
        ),
      ),
      m(
        '.row.align-items-center.justify-content-lg-between',
        m(
          '.col',
          m(
            'ul.nav.nav-footer.justify-content-center',
            link(`https://gradido.net/${locale}/impressum/`, t('footer.imprint')),
            link(`https://gradido.net/${locale}/datenschutz/`, t('footer.privacy_policy')),
            link(
              locale === 'de'
                ? 'https://docs.google.com/document/d/1jZp-DiiMPI9ZPNXmjsvOQ1BtnfDFfx8BX7CDmA8KKjY/edit?usp=sharing'
                : 'https://docs.google.com/document/d/1kcX1guOi6tDgnFHD9tf7fB_MneKTx-0nHJxzdN8ygNs/edit?usp=sharing',
              t('footer.whitepaper'),
            ),
            link(`mailto:${CONFIG.COMMUNITY_SUPPORT_MAIL}`, t('navigation.support')),
            CONFIG.DLT_ACTIVE
              ? link(`${CONFIG.COMMUNITY_URL}/inspector`, t('footer.inspector'))
              : undefined,
          ),
        ),
      ),
    )
  }
}
