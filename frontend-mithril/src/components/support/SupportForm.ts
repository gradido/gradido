// AI-GENERATED — not an architecture reference
import { type PictureInput, pictureFailure } from '@frontend/utils/messagePicture'
import m from 'mithril'
import { MESSAGE_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { Attachments } from '@/components/thread/Attachments'
import { PictureDraft } from '@/components/thread/PictureDraft'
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
  #sending = false
  #matchingVisible = false
  readonly #picture = new PictureDraft()
  // "Abbrechen": the field drawn anew, empty
  #fieldKey = 0

  oninit() {
    this.#groupChoice.ensureLoaded()
  }

  view() {
    const schema = v.object({ text: supportTicketTextSchema() })
    const group = this.#group
    const loading = this.#groupChoice.isLoading()
    return m(
      '.support-form',
      { onpaste: this.#picture.onpaste },
      m(
        Form<typeof schema>,
        {
          class: 'form-style p-3 bg-white app-box-shadow gradido-border-radius',
          schema,
          onsubmit: async ({ text }) => {
            this.#sending = true
            this.#picture.held = true
            let image: PictureInput | null
            try {
              image = await this.#picture.input()
            } catch (error) {
              // the picture did not become small enough: nothing was sent
              this.#sending = false
              this.#picture.held = false
              return toastError(pictureFailure(t, error) ?? t('support.failed'))
            }
            const answer = await request(
              createSupportTicket,
              {
                text,
                creationGroupId: group.chosen,
                matchingVisible: this.#matchingVisible,
                image,
              },
              createSupportTicketSchema,
            )
            this.#sending = false
            this.#picture.held = false
            if (!answer.success) {
              return toastError(supportTicketRefusal(answer.error.message))
            }
            toastSuccess(t('support.sent'))
            m.route.set('/support/my-requests')
          },
          submitBusyButton: m(
            BusyButton,
            // not before the group is known; without one where its question failed
            {
              class: 'btn-gradido',
              'data-test': 'support-send',
              disabled: loading || this.#picture.opening,
            },
            t('support.send'),
          ),
          oncancel: () => {
            this.#fieldKey++
            this.#matchingVisible = false
            this.#picture.clear()
          },
        },
        m(
          'fieldset#support-creation-group-group.b-form-group.mb-4',
          m('legend.form-label.col-form-label.pt-0', t('contribution.creationGroup.label')),
          m(
            Placeholder,
            { type: PlaceholderType.Block, height: '2.5rem', waitFor: this.#groupChoice },
            m(ThemedSelect<number | null>, {
              value: group.chosen,
              options: group.options,
              onchange: (id) => {
                group.chosen = id
              },
              'data-test': 'support-creation-group',
            }),
          ),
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
              placeholder: t('support.placeholder'),
              maxlength: MESSAGE_MAX_CHARS,
              disabled: this.#sending,
              schema: schema.entries.text,
            }),
          ]),
        ],
        m(Attachments, { class: 'mt-2 mb-3', draft: this.#picture }),
        m(SupportMatchingTick, {
          id: 'support-matching',
          checked: this.#matchingVisible,
          held: this.#sending,
          onchange: (checked) => {
            this.#matchingVisible = checked
          },
        }),
      ),
    )
  }
}
