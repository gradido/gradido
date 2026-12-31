// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode } from 'mithril'
import { boldShortcut } from '@/components/boldShortcut'
import { isPhone } from '@/viewport'
import { AttachMenu } from './AttachMenu'
import classes from './AttachMenu.module.css'
import { Attachments } from './Attachments'
import type { AttachmentsDraft } from './AttachmentsDraft'

interface Attrs {
  words: string
  onwords: (words: string) => void
  placeholder: string
  /** why the words cannot go, said below the field; '' where they can */
  problem: string
  /** what goes with the words; none for the text of a contribution */
  attachments?: AttachmentsDraft
  /** the id of the line the form says below the field, handed in as its child */
  describedBy?: string
  onfocus?: (event: FocusEvent) => void
}

let lastId = 0

/**
 * The field of a form under a thread, a contribution's or a support request's: the words, bold with
 * Ctrl/Cmd+B, why they cannot go, and what goes with them.
 */
export class MessageField implements ClassComponent<Attrs> {
  private readonly problemId = `message-field-${++lastId}-problem`

  view({ attrs, children }: Vnode<Attrs>) {
    const { words, onwords, placeholder, problem, attachments, describedBy, onfocus } = attrs
    return [
      m('div', { class: classes.row }, [
        attachments ? m(AttachMenu, { draft: attachments }) : null,
        m('textarea.form-control', {
          placeholder,
          rows: isPhone() ? 6 : 12,
          value: words,
          'aria-invalid': problem ? 'true' : undefined,
          'aria-describedby': problem ? this.problemId : describedBy,
          oninput: (event: Event) => onwords((event.target as HTMLTextAreaElement).value),
          onkeydown: (event: KeyboardEvent) => boldShortcut(event, onwords),
          onfocus,
        }),
      ]),
      problem
        ? m(
            'p.mt-1.mb-0.text-danger.small',
            { id: this.problemId, 'data-test': 'message-too-long' },
            problem,
          )
        : null,
      children,
      attachments ? m(Attachments, { draft: attachments }) : null,
    ]
  }
}
