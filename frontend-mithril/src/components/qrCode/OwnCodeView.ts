// AI-GENERATED — not an architecture reference
import './OwnCodeView.css'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { qrCodePicture } from '@/browser/qrCode'
import { ToolHead } from '@/components/layout/dashboard/ToolHead'

export type OwnCodeViewAttrs = {
  title: string
  /** what the code says; no code where there is none */
  link?: string
  /** what stands above the code: the name a card carries */
  above?: m.Children
}

/**
 * A code of the member, large enough to be read off the phone held out to somebody; what it is
 * for stands below it, as children.
 */
export class OwnCodeView implements m.ClassComponent<OwnCodeViewAttrs> {
  view({ attrs: { title, link, above }, children }: m.Vnode<OwnCodeViewAttrs>) {
    return m(
      '.own-code-view',
      m(ToolHead, { title }),
      m(
        '.own-code-body',
        above,
        link
          ? m(
              '.own-code-frame',
              m('img.own-code-picture', {
                src: qrCodePicture(link),
                alt: title,
                'data-test': 'own-code-picture',
              }),
              m('img.own-code-coin', { src: `${BASE_PATH}/img/gdd-coin.png`, alt: '' }),
            )
          : undefined,
        children,
      ),
    )
  }
}
