// the swing of the drawing's parts, by their ids
import { BASE_PATH } from '@/browser/basePath'
import './NotFound.css'
import m from 'mithril'
import { backOrOverview } from '@/browser/back'
import { t } from '@/i18n'
import drawing from './NotFound.svg?raw'

/** What every address the wallet does not know shows: a drawing, and the way back. */
export class NotFound implements m.ClassComponent {
  view() {
    return m(
      'div',
      m(
        '.header.py-1.py-lg-1.pt-lg-3',
        m(
          '.container',
          m(
            '.header-body.text-center.mb-3',
            // the drawing leads back as well
            m(
              'a',
              {
                href: `${BASE_PATH}/overview`,
                'aria-label': t('back'),
                onclick: (event: MouseEvent) => {
                  event.preventDefault()
                  backOrOverview()
                },
              },
              m('.container', m('.row', m('.col-sm-12.col-md-12.mt-5.mb-5', m.trust(drawing)))),
            ),
          ),
        ),
      ),
      m(
        '.text-center',
        m('button.btn.btn-light.test-back', { type: 'button', onclick: backOrOverview }, t('back')),
      ),
    )
  }
}
