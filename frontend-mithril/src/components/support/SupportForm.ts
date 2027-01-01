// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { MESSAGE_MAX_CHARS, withFileLink } from 'shared/browser'
import * as v from 'valibot'
import { Attachments, withClip } from '@/components/thread/Attachments'
import { AttachmentsDraft } from '@/components/thread/AttachmentsDraft'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { ThemedSelect } from '@/components/ui/ThemedSelect'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { CreationGroupChoice } from '@/data/CreationGroupChoice'
import { Resource } from '@/data/Resource'
import { supportTicketRefusal } from '@/data/SupportTicket.logic'
import { request } from '@/graphql/client'
import { createSupportTicket } from '@/graphql/supportTickets'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import {
  createSupportTicketSchema,
  creationGroupChoiceSchema,
  supportTicketTextSchema,
} from '@/schema'
import { SupportMatchingTick } from './SupportMatchingTick'

/**
 * A new support request: the group whose moderators read it, and the words. Sent, it leads to
 * the member's own requests; refused, the words stay.
 */
export class SupportForm implements m.ClassComponent {
  #group = new CreationGroupChoice()
  #groupChoice = new Resource(async () => {
    const answer = await restRequest(
      (headers) => restClient.api['creation-group-choice'].get({ headers }),
      creationGroupChoiceSchema,
    )
    if (answer.success) {
      this.#group.take(answer.value)
    }
    return answer
  })
  #matchingVisible = false
  readonly #attachments = new AttachmentsDraft()
  // "Abbrechen": the field drawn anew, empty
  #fieldKey = 0

  oninit() {
    this.#groupChoice.ensureLoaded()
  }

  view() {
    const attachments = this.#attachments
    const wordsMax = attachments.wordsMax(MESSAGE_MAX_CHARS)
    const schema = v.object({
      text: v.pipe(
        supportTicketTextSchema(),
        v.maxLength(wordsMax, t('form.validation.memo.max', { max: wordsMax })),
      ),
    })
    const group = this.#group
    const loading = this.#groupChoice.isLoading()
    return m(
      '.support-form',
      { onpaste: attachments.onpaste },
      m(
        Form<typeof schema>,
        {
          class: 'form-style p-3 bg-white app-box-shadow gradido-border-radius',
          schema,
          onsubmit: ({ text }) =>
            attachments.send(async (image) => {
              const answer = await request(
                createSupportTicket,
                {
                  text: withFileLink(text, attachments.link),
                  creationGroupId: group.chosen,
                  matchingVisible: this.#matchingVisible,
                  image,
                },
                createSupportTicketSchema,
              )
              if (!answer.success) {
                return toastError(supportTicketRefusal(answer.error.message))
              }
              toastSuccess(t('support.sent'))
              m.route.set('/support/my-requests')
            }),
          submitBusyButton: m(
            BusyButton,
            // not before the group is known; without one where its question failed
            {
              class: 'btn-gradido',
              'data-test': 'support-send',
              disabled: loading || !attachments.ready,
            },
            t('support.send'),
          ),
          oncancel: () => {
            this.#fieldKey++
            this.#matchingVisible = false
            attachments.clear()
          },
        },
        m(
          'fieldset#support-creation-group-group.b-form-group.mb-4',
          m('legend.form-label.col-form-label.pt-0', t('contribution.creationGroup.label')),
          m(Placeholder, {
            type: PlaceholderType.Block,
            height: '2.5rem',
            waitFor: this.#groupChoice,
            content: () =>
              m(ThemedSelect<number | null>, {
                value: group.chosen,
                options: group.options,
                onchange: (id) => {
                  group.chosen = id
                },
                'data-test': 'support-creation-group',
              }),
          }),
          !loading &&
            m(
              'small.text-body-secondary.form-text',
              group.label
                ? t('support.readBy.group', { group: group.label })
                : t('support.readBy.none'),
            ),
        ),
        // a keyed fragment of its own: a key among unkeyed siblings is refused, and on the field
        // it would reach the textarea
        [
          m.fragment({ key: this.#fieldKey }, [
            m(Field, {
              label: t('support.question'),
              name: 'text',
              textarea: true,
              rows: 4,
              around: (field) => withClip(attachments, field),
              placeholder: t('support.placeholder'),
              maxlength: wordsMax,
              disabled: attachments.held,
              schema: schema.entries.text,
            }),
          ]),
        ],
        m(Attachments, { class: 'mb-3', draft: attachments }),
        m(SupportMatchingTick, {
          id: 'support-matching',
          checked: this.#matchingVisible,
          held: attachments.held,
          onchange: (checked) => {
            this.#matchingVisible = checked
          },
        }),
      ),
    )
  }
}
