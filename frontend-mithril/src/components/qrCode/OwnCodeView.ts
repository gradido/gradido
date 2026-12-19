// AI-GENERATED — not an architecture reference
import './OwnCodeView.css'
import m from 'mithril'
import { qrCodePicture } from '@/browser/qrCode'
import { ToolHead } from '@/components/layout/dashboard/ToolHead'

export type OwnCodeViewAttrs = {
  title: string
  /** what the code says */
  link: string
}

/**
 * A code of the member, large enough to be read off the phone held out to somebody; what it is
 * for stands below it, as children.
 */
export class OwnCodeView implements m.ClassComponent<OwnCodeViewAttrs> {
  #picture?: string

  async oninit({ attrs: { link } }: m.Vnode<OwnCodeViewAttrs>) {
    this.#picture = await qrCodePicture(link)
    m.redraw()
  }

  view({ attrs: { title }, children }: m.Vnode<OwnCodeViewAttrs>) {
    return m(
      '.own-code-view',
      m(ToolHead, { title }),
      m(
        '.own-code-body',
        this.#picture &&
          m('img.own-code-picture', {
            src: this.#picture,
            alt: title,
            'data-test': 'own-code-picture',
          }),
        children,
      ),
    )
  }
}
