// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode } from 'mithril'
import { icon } from '@/components/icon'
import { t } from '@/i18n'
import closeIcon from '~icons/mdi/close'
import imageIcon from '~icons/mdi/image'
import { AttachFile } from './AttachFile'
import classes from './Attachments.module.css'
import type { PictureDraft } from './PictureDraft'

interface Attrs {
  draft: PictureDraft
}

/**
 * What an answer or a note can carry beside its words, under their field, as in the wallet: a
 * picture -- chosen, or pasted where the form hands the paste to the draft -- and the way of a
 * file, through SwissTransfer.
 */
export class Attachments implements ClassComponent<Attrs> {
  private preview({ chosen, opening, held }: PictureDraft, clear: () => void) {
    return m('div', { class: classes.attached, 'data-test': 'attached-picture' }, [
      chosen && !opening
        ? m('img', {
            class: classes.picture,
            src: `data:image/jpeg;base64,${chosen.data}`,
            alt: '',
          })
        : m('span', { class: `${classes.picture} ${classes.waiting}` }),
      m('span.flex-grow-1', opening ? t('picture.preparing') : t('picture.word')),
      opening || held
        ? null
        : m(
            'button.btn.btn-sm.btn-link.text-body',
            {
              type: 'button',
              title: t('picture.remove'),
              'aria-label': t('picture.remove'),
              'data-test': 'remove-picture',
              onclick: clear,
            },
            icon(closeIcon, { 'aria-hidden': 'true' }),
          ),
    ])
  }

  view({ attrs: { draft } }: Vnode<Attrs>) {
    return m('.mt-2', [
      draft.chosen || draft.opening ? this.preview(draft, () => draft.clear()) : null,
      draft.problem
        ? m(
            'p.small.text-danger.mb-2',
            { role: 'alert', 'data-test': 'picture-problem' },
            draft.problem,
          )
        : null,
      m('.d-flex.flex-wrap.gap-2.align-items-center', [
        // a file field inside its label: the label opens it, the keyboard reaches it
        m(
          'label.btn.btn-sm.btn-outline-secondary.mb-0',
          { class: `${classes.pick} ${draft.held ? 'disabled' : ''}` },
          [
            m('input.visually-hidden', {
              type: 'file',
              accept: 'image/*',
              disabled: draft.held,
              'data-test': 'attach-picture',
              onchange: (event: Event) => {
                const field = event.target as HTMLInputElement
                const file = field.files?.[0]
                // the same file chosen again is a change again
                field.value = ''
                if (file) {
                  draft.open(file)
                }
              },
            }),
            icon(imageIcon, { 'aria-hidden': 'true' }),
            ` ${t('picture.attach')}`,
          ],
        ),
        m(AttachFile),
      ]),
    ])
  }
}
