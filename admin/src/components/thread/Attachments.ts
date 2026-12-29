// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode } from 'mithril'
import { icon } from '@/components/icon'
import { t } from '@/i18n'
import closeIcon from '~icons/mdi/close'
import imageIcon from '~icons/mdi/image'
import { AttachFile } from './AttachFile'
import classes from './Attachments.module.css'
import type { AttachmentsDraft } from './AttachmentsDraft'

interface Attrs {
  draft: AttachmentsDraft
}

let lastId = 0

/**
 * What a message or a note can carry beside its words, under their field, as in the wallet: a
 * picture -- chosen, or pasted where the form hands the paste to the draft -- and the link to a
 * file, which SwissTransfer carries.
 */
export class Attachments implements ClassComponent<Attrs> {
  private readonly id = `attachments-${++lastId}`

  private preview(draft: AttachmentsDraft) {
    const { chosen, opening, held } = draft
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
              onclick: () => draft.clearPicture(),
            },
            icon(closeIcon, { 'aria-hidden': 'true' }),
          ),
    ])
  }

  private linkField(draft: AttachmentsDraft) {
    const { linkProblem } = draft
    return m('.mt-2', { class: classes.link }, [
      m('label.form-label.small.mb-1', { for: `${this.id}-link` }, t('fileTransfer.field')),
      m('input.form-control', {
        id: `${this.id}-link`,
        type: 'text',
        name: 'fileLink',
        inputmode: 'url',
        autocomplete: 'off',
        placeholder: 'https://',
        value: draft.fileLink,
        disabled: draft.held,
        'aria-invalid': linkProblem ? 'true' : undefined,
        'aria-describedby': linkProblem ? `${this.id}-link-problem` : undefined,
        oninput: (event: Event) => {
          draft.fileLink = (event.target as HTMLInputElement).value
        },
        // Enter after the link sends nothing: the buttons of the form do
        onkeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter') {
            event.preventDefault()
          }
        },
      }),
      linkProblem
        ? m(
            'p.mt-1.mb-0.small.text-danger',
            { id: `${this.id}-link-problem`, 'data-test': 'file-link-problem' },
            linkProblem,
          )
        : null,
    ])
  }

  view({ attrs: { draft } }: Vnode<Attrs>) {
    return m('.mt-2', [
      draft.chosen || draft.opening ? this.preview(draft) : null,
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
        m(AttachFile, { draft }),
      ]),
      draft.linkShown ? this.linkField(draft) : null,
    ])
  }
}
