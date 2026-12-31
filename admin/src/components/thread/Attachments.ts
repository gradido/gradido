// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode } from 'mithril'
import { icon } from '@/components/icon'
import { t } from '@/i18n'
import closeIcon from '~icons/mdi/close'
import classes from './Attachments.module.css'
import type { AttachmentsDraft } from './AttachmentsDraft'

interface Attrs {
  draft: AttachmentsDraft
}

let lastId = 0

/**
 * What a message or a note carries beside its words, under their field, as in the wallet: a picture
 * -- chosen behind the paperclip (AttachMenu), or pasted where the form hands the paste to the draft
 * -- and the link to a file, which SwissTransfer carries.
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
    return [
      draft.chosen || draft.opening ? this.preview(draft) : null,
      draft.problem
        ? m(
            'p.small.text-danger.mt-2.mb-0',
            { role: 'alert', 'data-test': 'picture-problem' },
            draft.problem,
          )
        : null,
      draft.linkShown ? this.linkField(draft) : null,
    ]
  }
}
