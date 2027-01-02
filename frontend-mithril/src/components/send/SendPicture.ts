// AI-GENERATED — not an architecture reference
import './SendPicture.css'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { type GreetingPhoto, PictureChoice } from '@/components/greeting/PictureChoice'
import { t } from '@/i18n'

/** The picture to go with a transfer: a motif or a photo of the member's own. */
export type SendPictureValue = { motif: string } | { photo: GreetingPhoto }

export type SendPictureAttrs = {
  picture: SendPictureValue | null
  /** to another community: no picture travels there yet */
  foreign: boolean
  onchange: (picture: SendPictureValue | null) => void
}

/** What a picture as chosen shows: its source and name. */
export function sendPictureShown(picture: SendPictureValue | null) {
  if (!picture) {
    return null
  }
  if ('photo' in picture) {
    return { src: picture.photo.preview, name: t('thank-you-greeting.picture.own') }
  }
  const motif = thankYouMotif(picture.motif, t)
  return motif && { src: BASE_PATH + motif.src, name: motif.name }
}

/**
 * "Bild dazu": a button, then the choice in place; once chosen, the picture small with "Anderes
 * Bild" and "Entfernen". The choice stays drawn once opened, only hidden: its editor is a window
 * that closes with a movement of its own, at the very press that ends the choice.
 */
export class SendPicture implements m.ClassComponent<SendPictureAttrs> {
  #open = false
  #everOpen = false
  // the button the focus goes to at the next draw: the one the choice left in place
  #focus?: 'send-picture-other' | 'send-picture-choose' | 'send-picture-open'

  onupdate({ dom }: m.VnodeDOM<SendPictureAttrs>) {
    if (this.#focus) {
      const target = dom.querySelector<HTMLElement>(`[data-test="${this.#focus}"]`)
      ;(this.#focus === 'send-picture-open'
        ? target?.querySelector<HTMLElement>('button, input')
        : target
      )?.focus()
      this.#focus = undefined
    }
  }

  #close(onchange: SendPictureAttrs['onchange'], picture: SendPictureValue | null) {
    onchange(picture)
    this.#open = false
    this.#focus = picture ? 'send-picture-other' : 'send-picture-choose'
  }

  // the picture of `room()` in greeting/PictureChoice.ts, smaller: a third one makes one function
  // of them, with the size
  #icon() {
    return m(
      'svg',
      {
        viewBox: '0 0 24 24',
        width: 20,
        height: 20,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.7,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true',
      },
      m('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 2.5 }),
      m('circle', { cx: 8.5, cy: 10, r: 1.6 }),
      m('path', { d: 'M4 17l5-4.5 3.5 3 3-2.5 4.5 4' }),
    )
  }

  #openChoice() {
    this.#open = true
    this.#everOpen = true
    this.#focus = 'send-picture-open'
  }

  view({ attrs: { picture, foreign, onchange } }: m.Vnode<SendPictureAttrs>) {
    if (foreign) {
      return m(
        'p.send-picture-home-only',
        { 'data-test': 'send-picture-home-only' },
        t('send-picture.home-only'),
      )
    }
    const shown = sendPictureShown(picture)
    return m(
      '.send-picture',
      { role: 'group', 'aria-labelledby': 'send-picture-label', 'data-test': 'send-picture' },
      m('#send-picture-label.send-picture-label', t('send-picture.label')),
      this.#open
        ? null
        : shown
          ? m(
              '.send-picture-chosen',
              { 'data-test': 'send-picture-chosen' },
              m('img.send-picture-thumb', {
                src: shown.src,
                alt: shown.name,
                width: THANK_YOU_MOTIF_WIDTH,
                height: THANK_YOU_MOTIF_HEIGHT,
                'data-test': 'send-picture-thumb',
              }),
              m(
                '.send-picture-actions',
                m(
                  'button.send-picture-link',
                  {
                    type: 'button',
                    'aria-expanded': 'false',
                    'data-test': 'send-picture-other',
                    onclick: () => this.#openChoice(),
                  },
                  t('send-picture.other'),
                ),
                m(
                  'button.send-picture-link',
                  {
                    type: 'button',
                    'data-test': 'send-picture-remove',
                    onclick: () => this.#close(onchange, null),
                  },
                  t('send-picture.remove'),
                ),
              ),
            )
          : m(
              'button.send-picture-choose',
              {
                type: 'button',
                'aria-expanded': 'false',
                'data-test': 'send-picture-choose',
                onclick: () => this.#openChoice(),
              },
              this.#icon(),
              m('span', t('avatar.choose-image')),
            ),
      this.#everOpen &&
        m(
          '.send-picture-open',
          { hidden: !this.#open, 'data-test': 'send-picture-open' },
          m(PictureChoice, {
            motif: picture && 'motif' in picture ? picture.motif : null,
            photo: picture && 'photo' in picture ? picture.photo : null,
            onmotif: (motif) => motif && this.#close(onchange, { motif }),
            onphoto: (photo) => this.#close(onchange, { photo }),
          }),
          m(
            'button.send-picture-link.send-picture-none',
            {
              type: 'button',
              'data-test': 'send-picture-none',
              onclick: () => this.#close(onchange, null),
            },
            t('send-picture.none'),
          ),
        ),
    )
  }
}
