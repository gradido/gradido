// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { Resource } from '@/data/Resource'
import { d, t } from '@/i18n'
import type { MessageImage } from '@/schema'
import close from '~icons/mdi/close'
import classes from './MessagePicture.module.css'
import { messageWords } from './messageWords'
import type { PictureQuery } from './pictureQueries'

export type MessagePictureAttrs = {
  image: MessageImage
  /** what hands it out: the query of its thread */
  query: PictureQuery
  /** who sent it, as the large view names them -- "Du" for the member's own -- and by name */
  who: string
  name: string
  at: Date
  caption: string
  class?: string
}

/**
 * The picture that goes with a message of a thread, or with the words of a support request, asked
 * for once it is in sight and shown in the room its size gives it; a tap shows it large.
 */
export class MessagePicture implements m.ClassComponent<MessagePictureAttrs> {
  // a picture never changes: it is asked for once
  readonly #picture: Resource<string | null>
  #large = false
  #watcher?: IntersectionObserver

  constructor({ attrs: { query } }: m.Vnode<MessagePictureAttrs>) {
    this.#picture = new Resource(query, { maxAge: Number.POSITIVE_INFINITY })
  }

  oncreate({ dom, attrs: { image } }: m.VnodeDOM<MessagePictureAttrs>) {
    this.#watcher = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        this.#watcher?.disconnect()
        this.#picture.ensureLoaded(undefined, { imageUuid: image.imageUuid })
      }
    })
    this.#watcher.observe(dom)
  }

  onremove() {
    this.#watcher?.disconnect()
  }

  #view({ image, who, name, at, caption }: MessagePictureAttrs, source?: string) {
    const onclose = () => {
      this.#large = false
    }
    return m(
      Modal,
      {
        label: t('chatThread.imageViewTitle', { name }),
        fullscreen: true,
        contentClass: classes.large,
        bodyClass: classes['large-body'],
        'data-test': 'chat-image-view',
        onclose,
      },
      m(
        'div',
        { class: classes.bar },
        m('div', { class: classes.who }, who, m('small', `${d(at, 'short')}, ${d(at, 'time')}`)),
        m(
          'button',
          {
            type: 'button',
            class: classes.close,
            'aria-label': t('form.close'),
            title: t('form.close'),
            'data-test': 'chat-image-view-close',
            autofocus: true,
            onclick: onclose,
          },
          icon(close),
        ),
      ),
      // a press beside the picture closes it, as beside any window
      m(
        'div',
        {
          class: classes.stage,
          // dark in both modes
          'data-bs-theme': 'dark',
          onclick: (event: MouseEvent) => {
            if (event.target === event.currentTarget) {
              onclose()
            }
          },
        },
        m(
          Placeholder,
          {
            type: PlaceholderType.Block,
            width: `min(80vw, ${image.width}px)`,
            height: `min(60vh, ${image.height}px)`,
            waitFor: this.#picture,
          },
          source
            ? m('img', { src: source, alt: '', 'data-test': 'chat-image-view-picture' })
            : m('p', t('chatThread.imageMissing')),
        ),
      ),
      caption && m('div', { class: classes.caption }, messageWords(caption, 'DIALOG')),
    )
  }

  view({ attrs }: m.Vnode<MessagePictureAttrs>) {
    const { width, height } = attrs.image
    const source = this.#picture.value ?? undefined
    const style = { '--ratio': String(width / height), '--twice': `${width * 2}px` }
    const missing = this.#picture.value !== undefined && !source
    return m(
      'div',
      { class: `${classes.place} ${attrs.class ?? ''}` },
      missing
        ? m(
            'div',
            {
              class: `${classes.picture} ${classes.missing}`,
              style,
              'data-test': 'chat-bubble-image-missing',
            },
            t('chatThread.imageMissing'),
          )
        : m(
            'button',
            {
              type: 'button',
              class: classes.picture,
              style,
              'aria-label': t('chatThread.imageOpen'),
              title: t('chatThread.imageOpen'),
              'data-test': 'chat-bubble-image',
              onclick: () => {
                this.#large = true
                // one that did not come is asked for once more
                if (!source) {
                  this.#picture.ensureLoaded(0, { imageUuid: attrs.image.imageUuid })
                }
              },
            },
            // its room from its size, so that nothing below it jumps as it comes
            m('img', {
              src: source,
              width,
              height,
              style: { aspectRatio: `${width} / ${height}` },
              alt: '',
              'data-test': 'chat-bubble-image-picture',
            }),
          ),
      this.#large && this.#view(attrs, source),
    )
  }
}
