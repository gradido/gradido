// AI-GENERATED — not an architecture reference
import './ThankYouPhoto.css'
import { THANK_YOU_MOTIF_HEIGHT, THANK_YOU_MOTIF_WIDTH } from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import type { Resource } from '@/data/Resource'
import { t } from '@/i18n'

export type ThankYouPhotoAttrs = {
  /** from `greetingPhoto` or `transferPhoto` */
  photo: Resource<string | null, undefined>
  alt: string
  class?: string
  /** a photo that is gone says so in its room */
  saysMissing?: boolean
}

/** The photo of a greeting or a transfer in the room of a motif, asked for once it is in sight. */
export class ThankYouPhoto implements m.ClassComponent<ThankYouPhotoAttrs> {
  #watcher?: IntersectionObserver

  oncreate({ dom, attrs: { photo } }: m.VnodeDOM<ThankYouPhotoAttrs>) {
    this.#watcher = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        this.#watcher?.disconnect()
        // one that failed before is asked for again, once its wait is over
        photo.ensureLoaded(undefined, photo.hasErrors() ? 0 : undefined)
      }
    })
    this.#watcher.observe(dom)
  }

  onremove() {
    this.#watcher?.disconnect()
  }

  view({ attrs }: m.Vnode<ThankYouPhotoAttrs>) {
    const source = attrs.photo.value
    if (source) {
      return m('img.thank-you-photo', {
        class: attrs.class,
        src: source,
        alt: attrs.alt,
        width: THANK_YOU_MOTIF_WIDTH,
        height: THANK_YOU_MOTIF_HEIGHT,
        'data-test': 'thank-you-greeting-photo',
      })
    }
    const missing = source === null
    return m(
      'span.thank-you-photo.is-waiting',
      {
        class: [attrs.class, missing ? 'is-missing' : ''].join(' '),
        'data-test': 'thank-you-greeting-photo-room',
      },
      missing &&
        attrs.saysMissing &&
        m('span.thank-you-photo-missing', t('chatThread.imageMissing')),
    )
  }
}
