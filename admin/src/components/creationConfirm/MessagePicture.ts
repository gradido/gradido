// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode, type VnodeDOM } from 'mithril'
import * as v from 'valibot'
import { Modal } from '@/components/bootstrap/Modal'
import { type MessageImage, supportTicketImageSchema } from '@/data/SupportTicket.schema'
import { graphqlRequest } from '@/graphql/client'
import { adminSupportTicketImage } from '@/graphql/supportTickets.graphql'
import { t } from '@/i18n'
import classes from './MessagePicture.module.css'

interface Attrs {
  image: MessageImage
  /** who sent it, by name */
  name: string
}

/**
 * The picture that goes with the words of a support request, of a message or of a note, asked for
 * once it is in sight and shown in the room its size gives it; a click shows it large.
 */
export class MessagePicture implements ClassComponent<Attrs> {
  private source?: string
  private state: 'waiting' | 'here' | 'missing' | 'failed' = 'waiting'
  private asking = false
  private large = false
  private watcher?: IntersectionObserver

  // a failure is no "not there": the picture is asked for again as it is opened, or there
  private async ask({ imageUuid }: MessageImage) {
    if (this.asking || this.source || this.state === 'missing') {
      return
    }
    this.asking = true
    this.state = 'waiting'
    const answer = await graphqlRequest(adminSupportTicketImage, { imageUuid })
    this.asking = false
    if (answer.success) {
      const { adminSupportTicketImage: picture } = v.parse(supportTicketImageSchema, answer.value)
      this.source = picture ? `data:image/jpeg;base64,${picture}` : undefined
      this.state = picture ? 'here' : 'missing'
    } else {
      this.state = 'failed'
    }
  }

  // what the large view shows: the picture, or why it is not there
  private enlarged(image: MessageImage) {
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
              onclick: () => this.ask(image),
            },
            t('remark.retry'),
          ),
        ])
      case 'here':
        return m('img.img-fluid', {
          src: this.source,
          width: image.width,
          height: image.height,
          alt: '',
          'data-test': 'message-picture-large',
        })
    }
  }

  oncreate({ dom, attrs: { image } }: VnodeDOM<Attrs>) {
    this.watcher = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        this.watcher?.disconnect()
        this.ask(image)
      }
    })
    this.watcher.observe(dom)
  }

  onremove() {
    this.watcher?.disconnect()
  }

  view({ attrs: { image, name } }: Vnode<Attrs>) {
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
                this.ask(image)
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
            this.enlarged(image),
          )
        : null,
    ])
  }
}
