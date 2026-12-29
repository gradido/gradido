// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode, type VnodeDOM } from 'mithril'
import { Modal } from '@/components/bootstrap/Modal'
import type { MessageImage } from '@/data/Contribution.schema'
import { t } from '@/i18n'
import classes from './MessagePicture.module.css'
import type { PictureQuery } from './pictureQueries'

interface Attrs {
  image: MessageImage
  /** what hands it out: the query of its thread */
  query: PictureQuery
  /** who sent it, by name */
  name: string
}

/**
 * The picture that goes with a message, with a note or with the words of a support request, asked for
 * once it is in sight and shown in the room its size gives it; a click shows it large.
 */
export class MessagePicture implements ClassComponent<Attrs> {
  private source?: string
  private state: 'waiting' | 'here' | 'missing' | 'failed' = 'waiting'
  private asking = false
  private large = false
  private watcher?: IntersectionObserver

  // a failure is no "not there": the picture is asked for again as it is opened, or there
  private async ask({ image, query }: Attrs) {
    if (this.asking || this.source || this.state === 'missing') {
      return
    }
    this.asking = true
    this.state = 'waiting'
    const answer = await query(image.imageUuid)
    this.asking = false
    if (answer.success) {
      this.source = answer.value ?? undefined
      this.state = this.source ? 'here' : 'missing'
    } else {
      this.state = 'failed'
    }
  }

  // what the large view shows: the picture, or why it is not there
  private enlarged(attrs: Attrs) {
    switch (this.state) {
      case 'waiting':
        return m('span.spinner-border', { role: 'status' })
      case 'missing':
        return t('picture.missing')
      case 'failed':
        return m('span', { role: 'alert' }, [
          `${t('picture.failed')} `,
          m(
            'button.btn.btn-link.p-0.align-baseline',
            {
              type: 'button',
              'data-test': 'message-picture-retry',
              onclick: () => this.ask(attrs),
            },
            t('remark.retry'),
          ),
        ])
      case 'here':
        return m('img.img-fluid', {
          src: this.source,
          width: attrs.image.width,
          height: attrs.image.height,
          alt: '',
          'data-test': 'message-picture-large',
        })
    }
  }

  oncreate({ dom, attrs }: VnodeDOM<Attrs>) {
    this.watcher = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        this.watcher?.disconnect()
        this.ask(attrs)
      }
    })
    this.watcher.observe(dom)
  }

  onremove() {
    this.watcher?.disconnect()
  }

  view({ attrs }: Vnode<Attrs>) {
    const { image, name } = attrs
    const { width, height } = image
    const style = { '--ratio': String(width / height), '--twice': `${width * 2}px` }
    const title = t('picture.of', { name })
    return m('div', { class: classes.place }, [
      this.state === 'missing'
        ? m(
            'div',
            {
              class: `${classes.picture} ${classes.missing}`,
              style,
              'data-test': 'message-picture-missing',
            },
            t('picture.missing'),
          )
        : m(
            'button',
            {
              type: 'button',
              class: classes.picture,
              style,
              title: t('picture.open'),
              'aria-label': t('picture.open'),
              'data-test': 'message-picture',
              onclick: () => {
                this.large = true
                this.ask(attrs)
              },
            },
            // its room from its size, so that nothing below it jumps as it comes
            m('img', {
              src: this.source,
              width,
              height,
              style: { aspectRatio: `${width} / ${height}` },
              alt: '',
            }),
          ),
      this.large
        ? m(
            Modal,
            {
              title,
              label: title,
              size: 'xl',
              centered: true,
              bodyClass: 'text-center',
              onclose: () => {
                this.large = false
              },
            },
            this.enlarged(attrs),
          )
        : null,
    ])
  }
}
