// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { MESSAGE_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { ThemedSelect } from '@/components/ui/ThemedSelect'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { CreationGroupChoice } from '@/data/CreationGroupChoice'
import { supportTicketRefusal } from '@/data/SupportTicket.logic'
import { request } from '@/graphql/client'
import { creationGroupChoice } from '@/graphql/creationGroups'
import { createSupportTicket } from '@/graphql/supportTickets'
import { t } from '@/i18n'
import {
  createSupportTicketSchema,
  creationGroupChoiceSchema,
  supportTicketTextSchema,
} from '@/schema'

/**
 * A new support request: the group whose moderators read it, and the words. Sent, it leads to
 * the member's own requests; refused, the words stay.
 */
export class SupportForm implements m.ClassComponent {
  #group = new CreationGroupChoice()

  oninit() {
    request(creationGroupChoice, {}, creationGroupChoiceSchema).then((answer) => {
      if (answer.success) {
        this.#group.take(answer.value)
      }
    })
  }
  #sending = false
  // "Abbrechen": the field drawn anew, empty
  #fieldKey = 0

  view() {
    const schema = v.object({ text: supportTicketTextSchema() })
    const group = this.#group
    return m(
      '.support-form',
      m(
        Form<typeof schema>,
        {
          class: 'form-style p-3 bg-white app-box-shadow gradido-border-radius',
          schema,
          onsubmit: async ({ text }) => {
            this.#sending = true
            const answer = await request(
              createSupportTicket,
              { text, creationGroupTag: group.chosen || null },
              createSupportTicketSchema,
            )
            this.#sending = false
            if (!answer.success) {
              return toastError(supportTicketRefusal(answer.error.message))
            }
            toastSuccess(t('support.sent'))
            m.route.set('/support/my-requests')
          },
          submitBusyButton: m(
            BusyButton,
            { class: 'btn-gradido', 'data-test': 'support-send' },
            t('support.send'),
          ),
          aroundSubmit: (place) =>
            m(
              '.row.mt-4',
              m(
                '.col',
                m(
                  'button.btn.btn-secondary',
                  {
                    type: 'button',
                    disabled: this.#sending,
                    onclick: () => {
                      this.#fieldKey++
                    },
                  },
                  t('form.cancel'),
                ),
              ),
              m('.col.text-end', place),
            ),
        },
        m(
          'fieldset#support-creation-group-group.b-form-group.mb-4',
          m('legend.form-label.col-form-label.pt-0', t('contribution.creationGroup.label')),
          m(ThemedSelect<string>, {
            value: group.chosen,
            options: group.options,
            onchange: (tag) => {
              group.chosen = tag
            },
            'data-test': 'support-creation-group',
          }),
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
              placeholder: t('support.placeholder'),
              maxlength: MESSAGE_MAX_CHARS,
              disabled: this.#sending,
              schema: schema.entries.text,
            }),
          ]),
        ],
      ),
    )
  }
}
