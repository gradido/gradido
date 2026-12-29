// AI-GENERATED — not an architecture reference
import { type PictureInput, pictureFailure } from '@frontend/utils/messagePicture'
import m from 'mithril'
import * as v from 'valibot'
import { Attachments } from '@/components/thread/Attachments'
import type { PictureDraft } from '@/components/thread/PictureDraft'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { ThemedSelect } from '@/components/ui/ThemedSelect'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import {
  type ContributionDraft,
  contributionDay,
  contributionDraft,
  dateInputValue,
  earliestContributionDate,
  GDD_PER_HOUR,
  hoursOf,
  monthKey,
} from '@/data/Contribution.logic'
import { CreationGroupChoice } from '@/data/CreationGroupChoice'
import { Resource } from '@/data/Resource'
import { request } from '@/graphql/client'
import {
  createContribution,
  createContributionMessage,
  updateContribution,
} from '@/graphql/contributions'
import { d, t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import {
  amountSchema,
  type CommunityContribution,
  contributionDateSchema,
  contributionFormSchema,
  contributionMemoSchema,
  createContributionMessageSchema,
  createContributionSchema,
  fileLinkSchema,
  type OpenCreation,
  openCreationsSchema,
  updateContributionSchema,
} from '@/schema'
import classes from './ContributionForm.module.css'
import openClasses from './OpenCreationsAmount.module.css'

export type ContributionFormAttrs = {
  /** the contribution to change; none for a new one */
  contribution?: CommunityContribution
  /** what is typed, kept by the page: written as it is typed */
  draft: ContributionDraft
  /** the picture chosen for a new one, kept by the page as well; a change takes none */
  picture?: PictureDraft
  /** after a change, and where the change is given up */
  ondone?: () => void
}

/**
 * The form of a contribution, with what may still be created above it: a new one, or a change
 * of one not yet confirmed. A new one ends in thanks and a way back to a new form.
 */
export class ContributionForm implements m.ClassComponent<ContributionFormAttrs> {
  // what may still be created: last month, this month
  #open?: [number, number]
  #group?: CreationGroupChoice
  // a change: the group its contribution came with, sent again only where another is chosen,
  // so a second one a moderator gave it stays
  #groupBefore: number | null = null
  #submitted = false
  // the field for a link to a file stands once the hint to SwissTransfer was opened
  #fileLinkShown = false
  // a new form: its fields drawn anew
  #formKey = 0

  // the contribution to change; none for a new one
  #contribution?: CommunityContribution
  #form = new Resource(() => this.#askForm(this.#contribution))

  oninit({ attrs: { contribution } }: m.Vnode<ContributionFormAttrs>) {
    this.#contribution = contribution
    this.#form.ensureLoaded()
  }

  #reset({ draft, picture, contribution }: ContributionFormAttrs) {
    Object.assign(draft, contributionDraft(contribution))
    this.#fileLinkShown = false
    picture?.clear()
    this.#formKey++
  }

  // what is open, and the group field, in one question; a change starts with its own group
  async #askForm(contribution?: CommunityContribution) {
    const answer = await restRequest(
      (headers) =>
        restClient.api['contribution-form'].get({
          headers,
          query: { timezoneOffset: new Date().getTimezoneOffset() },
        }),
      contributionFormSchema,
    )
    if (!answer.success) {
      return answer
    }
    this.#group = new CreationGroupChoice()
    this.#group.take(answer.value)
    if (contribution) {
      const tag = contribution.creationGroups[0]?.tag
      this.#groupBefore = answer.value.creationGroups.find((group) => group.tag === tag)?.id ?? null
      this.#group.chosen = this.#groupBefore
    }
    this.#takeOpen(answer.value.openCreations, contribution)
    return answer
  }

  async #loadOpen() {
    const answer = await restRequest(
      (headers) =>
        restClient.api['open-creations'].get({
          headers,
          query: { timezoneOffset: new Date().getTimezoneOffset() },
        }),
      openCreationsSchema,
    )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    this.#takeOpen(answer.value)
  }

  #takeOpen(months: OpenCreation[], contribution?: CommunityContribution) {
    // a change may use again what its contribution takes of its month
    const changedMonth = contribution && contributionDay(contribution.contributionDate).slice(0, 7)
    const [lastMonth, thisMonth] = months
      .slice(-2)
      .map(({ year, month, amount }) =>
        contribution && monthKey(year, month) === changedMonth
          ? amount + contribution.amount
          : amount,
      )
    this.#open = [lastMonth, thisMonth]
  }

  // the hours as the table writes them: 2 decimals at most, no trailing zero
  #hours(amount: number) {
    return `${hoursOf(amount)} ${t('h')}`
  }

  #month(date: Date, open: number, now: Date) {
    return m(
      '.row.fw-bold',
      { class: date < now ? 'pt-3' : '' },
      m('.col', d(date, 'monthAndYear')),
      m('.col.d-none.d-md-inline', open > 0 ? t('contribution.submit') : t('maxReached')),
      m(
        '.col.d-none.d-md-inline.text-center.text-gold',
        { class: openClasses['text-gold'] },
        this.#hours(1000 - open),
      ),
      m('.col.text-center.text-green', { class: openClasses['text-green'] }, this.#hours(open)),
    )
  }

  /** What may still be created last month and this month, and what was handed in for each. */
  #openCreationsTable(lastMonth: number, thisMonth: number, now: Date) {
    return m(
      '.bg-white.app-box-shadow.gradido-border-radius.p-3',
      m(
        '.ps-3',
        m(
          '.row.small',
          m('.col', t('time.months')),
          m('.col.d-none.d-md-inline', t('status')),
          m('.col.d-none.d-md-inline.text-center', t('submitted')),
          m('.col.text-center', t('openHours')),
        ),
        this.#month(earliestContributionDate(now), lastMonth, now),
        this.#month(now, thisMonth, now),
      ),
    )
  }

  // the thanks after a new contribution, with the way back to a new form
  #thanks() {
    return m(
      '.bg-white.app-box-shadow.gradido-border-radius.p-3',
      m(
        '.p-4',
        { 'data-test': 'success-message' },
        `${t('form.thx')} `,
        m('hr'),
        ` ${t('contribution.submitted')}`,
      ),
      m(
        '.text-center.mt-5',
        m(
          'button.btn.btn-gradido',
          {
            type: 'button',
            'data-test': 'success-message-button',
            onclick: () => {
              this.#submitted = false
            },
          },
          t('form.close'),
        ),
      ),
    )
  }

  /**
   * What `hours` are worth, for the field below them and for what is sent: a change whose hours
   * stand as they came keeps its amount, which a moderator may have set to more than two decimals
   * of an hour.
   */
  #amountOf(hours: number, contribution: CommunityContribution | undefined) {
    return contribution && hours === Number(hoursOf(contribution.amount).toFixed(2))
      ? String(contribution.amount)
      : (hours * GDD_PER_HOUR).toFixed(2)
  }

  // the link and the picture go as the first message of the thread, which is the member's and the
  // moderation's alone; the contribution is filed by then, and the form must not send it a second
  // time
  async #attach(contributionId: number, message: string, image: PictureInput | null) {
    const answer = await request(
      createContributionMessage,
      { contributionId, message, image },
      createContributionMessageSchema,
    )
    if (!answer.success) {
      toastError(t('fileTransfer.notAttached'))
    }
  }

  async #submit(
    {
      contributionDate,
      memo,
      hours,
      fileLink,
    }: { contributionDate: string; memo: string; hours: number; fileLink?: string },
    attrs: ContributionFormAttrs,
  ) {
    const { contribution, picture, ondone } = attrs
    const amount = this.#amountOf(hours, contribution)
    const chosen = this.#group?.chosen ?? null
    const creationGroupIds = chosen ? [chosen] : []
    let image: PictureInput | null = null
    try {
      image = (await picture?.input()) ?? null
    } catch (error) {
      // the picture did not become small enough: nothing was sent
      return toastError(pictureFailure(t, error) ?? t('support.failed'))
    }
    const answer = contribution
      ? await request(
          updateContribution,
          {
            contributionId: contribution.id,
            amount,
            memo,
            contributionDate,
            // not sent: the groups stay
            creationGroupIds: chosen === this.#groupBefore ? undefined : creationGroupIds,
          },
          updateContributionSchema,
        )
      : await request(
          createContribution,
          { amount, memo, contributionDate, creationGroupIds },
          createContributionSchema,
        )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    if (contribution) {
      toastSuccess(t('contribution.updated'))
      return ondone?.()
    }
    if ((fileLink || image) && 'createContribution' in answer.value) {
      await this.#attach(answer.value.createContribution.id, fileLink ?? '', image)
    }
    this.#reset(attrs)
    this.#submitted = true
    await this.#loadOpen()
  }

  // the group the contribution goes to
  #groupField() {
    const group = this.#group
    return (
      group &&
      m(
        'fieldset#contribution-creation-group-group.b-form-group.mb-4',
        m('legend.form-label.col-form-label.pt-0', t('contribution.creationGroup.label')),
        m(ThemedSelect<number | null>, {
          value: group.chosen,
          options: group.options,
          onchange: (id) => {
            group.chosen = id
          },
          'data-test': 'contribution-creation-group',
        }),
        m('small.text-body-secondary.form-text', t('contribution.creationGroup.help')),
      )
    )
  }

  // a picture and a file for the moderation: not in the words, which the whole community reads
  #attachments(draft: ContributionDraft, picture: PictureDraft) {
    const linkShown = this.#fileLinkShown || draft.fileLink
    return m(
      '.mb-4',
      m(Attachments, {
        draft: picture,
        lastStep: t('fileTransfer.stepField'),
        onhint: () => {
          this.#fileLinkShown = true
        },
      }),
      linkShown &&
        m(
          '.mt-3',
          m(Field, {
            label: t('fileTransfer.field'),
            name: 'fileLink',
            placeholder: 'https://',
            schema: fileLinkSchema(),
            defaultValue: draft.fileLink,
            oninput: (_link, typed) => {
              draft.fileLink = typed
            },
          }),
        ),
      (linkShown || picture.chosen) &&
        m(
          '.form-text',
          { 'data-test': 'contribution-attachment-hint' },
          t('fileTransfer.fieldHint'),
        ),
    )
  }

  // the amount the hours stand for, read only
  #amountField(amount: string) {
    return m(
      '.b-form-group',
      { role: 'group' },
      m('label.form-label.d-block', { for: 'amount-input-field' }, t('form.amount')),
      m('input#amount-input-field.form-control', {
        name: 'amount',
        type: 'text',
        readonly: true,
        value: amount,
      }),
    )
  }

  view({ attrs }: m.Vnode<ContributionFormAttrs>) {
    const { contribution, draft, picture, ondone } = attrs
    if (!this.#open) {
      return m(Placeholder, {
        type: PlaceholderType.Block,
        height: '20rem',
        waitFor: this.#form,
      })
    }
    const now = new Date()
    const [lastMonth, thisMonth] = this.#open
    const table = this.#openCreationsTable(lastMonth, thisMonth, now)
    if (this.#submitted) {
      return [table, m('.mb-3'), this.#thanks()]
    }
    const min = dateInputValue(earliestContributionDate(now))
    const today = dateInputValue(now)
    // the month of the day chosen, as the date input holds it, against the device's
    const isThisMonth = draft.date.slice(0, 7) === today.slice(0, 7)
    const max = isThisMonth ? thisMonth : lastMonth
    const noOpenCreation =
      thisMonth <= 0 && lastMonth <= 0
        ? t('contribution.noOpenCreation.allMonth')
        : draft.date && max <= 0
          ? isThisMonth
            ? t('contribution.noOpenCreation.thisMonth')
            : t('contribution.noOpenCreation.lastMonth')
          : undefined
    const schema = v.object({
      contributionDate: contributionDateSchema(min, today),
      memo: contributionMemoSchema(),
      hours: amountSchema(hoursOf(max), 'hours'),
      fileLink: v.optional(fileLinkSchema()),
    })
    // what the hours typed are worth, also past what is open: the hours' field says they cannot be
    // sent. Where no hours can be read, as before anything is typed, nothing.
    const hours = v.safeParse(amountSchema(Number.POSITIVE_INFINITY, 'hours'), draft.hours)
    const amount = hours.success ? this.#amountOf(hours.output, contribution) : '0'
    return [
      table,
      m('.mb-3'),
      m(
        '.contribution-form',
        { onpaste: picture?.onpaste },
        m(
          Form<typeof schema>,
          {
            key: this.#formKey,
            class: `form-style p-3 bg-white app-box-shadow gradido-border-radius ${classes.form}`,
            schema,
            onsubmit: async (values) => {
              if (picture) {
                picture.held = true
              }
              await this.#submit(values, attrs)
              if (picture) {
                picture.held = false
              }
            },
            submitBusyButton: m(
              BusyButton,
              {
                class: 'btn-gradido',
                'data-test': 'button-submit',
                disabled: picture?.opening,
              },
              contribution ? t('form.change') : t('contribution.submit'),
            ),
            oncancel: () => {
              this.#reset(attrs)
              ondone?.()
            },
            // nothing open: nothing to send, nor to give up
            buttonRowClass: noOpenCreation ? 'd-none' : 'justify-content-between mt-5',
          },
          m(Field, {
            label: t('contribution.selectDate'),
            name: 'contributionDate',
            type: 'date',
            class: 'mb-4 bg-248',
            min,
            max: today,
            schema: schema.entries.contributionDate,
            defaultValue: draft.date,
            oninput: (date) => {
              draft.date = date ? String(date) : ''
            },
          }),
          noOpenCreation
            ? m('.p-3', { 'data-test': 'contribution-message' }, noOpenCreation)
            : m(
                'div',
                this.#groupField(),
                m(Field, {
                  label: t('contribution.activity'),
                  name: 'memo',
                  textarea: true,
                  rows: 4,
                  placeholder: t('contribution.yourActivity'),
                  schema: schema.entries.memo,
                  defaultValue: draft.memo,
                  oninput: (_memo, typed) => {
                    draft.memo = typed
                  },
                }),
                // said where the words are written; without a duration, which could change
                m(
                  '.form-text.mb-3',
                  { 'data-test': 'contribution-memo-publication-hint' },
                  t('contribution.memoIsPublic'),
                ),
                picture && this.#attachments(draft, picture),
                // small numbers both: side by side, on a phone as well
                m(
                  '.row',
                  m(
                    '.col-6',
                    m(Field, {
                      label: t('form.hours'),
                      name: 'hours',
                      placeholder: '0.01',
                      inputmode: 'decimal',
                      schema: schema.entries.hours,
                      defaultValue: draft.hours,
                      oninput: (_hours, typed) => {
                        draft.hours = typed
                      },
                    }),
                  ),
                  m('.col-6', this.#amountField(amount)),
                ),
              ),
        ),
      ),
    ]
  }
}
