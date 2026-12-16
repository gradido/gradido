// AI-GENERATED — not an architecture reference
import m from 'mithril'
import * as v from 'valibot'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { ThemedSelect } from '@/components/ui/ThemedSelect'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import {
  dateInputValue,
  earliestContributionDate,
  GDD_PER_HOUR,
  hoursOf,
} from '@/data/Contribution.logic'
import { CreationGroupChoice } from '@/data/CreationGroupChoice'
import { request } from '@/graphql/client'
import { createContribution, newContribution, updateContribution } from '@/graphql/contributions'
import { openCreations } from '@/graphql/openCreations'
import { d, t } from '@/i18n'
import {
  amountSchema,
  type CommunityContribution,
  contributionDateSchema,
  contributionMemoSchema,
  createContributionSchema,
  newContributionSchema,
  type OpenCreation,
  openCreationsSchema,
  updateContributionSchema,
} from '@/schema'
import classes from './ContributionForm.module.css'
import openClasses from './OpenCreationsAmount.module.css'

export type ContributionFormAttrs = {
  /** the contribution to change; none for a new one */
  contribution?: CommunityContribution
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
  // none for a change: it keeps the contribution's groups
  #group?: CreationGroupChoice
  #date = ''
  #amount = ''
  #submitted = false
  // a new form: its fields drawn anew
  #formKey = 0

  oninit({ attrs: { contribution } }: m.Vnode<ContributionFormAttrs>) {
    this.#reset(contribution)
    if (contribution) {
      this.#loadOpen(contribution)
    } else {
      this.#loadNew()
    }
  }

  #reset(contribution?: CommunityContribution) {
    this.#date = contribution ? contribution.contributionDate.toISOString().slice(0, 10) : ''
    this.#amount = contribution ? String(contribution.amount) : String(GDD_PER_HOUR)
    this.#formKey++
  }

  // the form of a new contribution: what is open, and its group field, in one question
  async #loadNew() {
    const answer = await request(newContribution, {}, newContributionSchema)
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    this.#group = new CreationGroupChoice()
    this.#group.take(answer.value)
    this.#takeOpen(answer.value.openCreations)
  }

  async #loadOpen(contribution?: CommunityContribution) {
    const answer = await request(openCreations, {}, openCreationsSchema)
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    this.#takeOpen(answer.value, contribution)
  }

  #takeOpen(months: OpenCreation[], contribution?: CommunityContribution) {
    // a change may use again what its contribution takes of its month
    const day = contribution?.contributionDate
    const [lastMonth, thisMonth] = months
      .slice(-2)
      .map(({ year, month, amount }) =>
        day && day.getFullYear() === year && day.getMonth() === month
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

  async #submit(
    { contributionDate, memo }: { contributionDate: string; memo: string },
    contribution: CommunityContribution | undefined,
    ondone: (() => void) | undefined,
  ) {
    const answer = contribution
      ? await request(
          updateContribution,
          { contributionId: contribution.id, amount: this.#amount, memo, contributionDate },
          updateContributionSchema,
        )
      : await request(
          createContribution,
          {
            amount: this.#amount,
            memo,
            contributionDate,
            creationGroups: this.#group?.chosen ? [this.#group.chosen] : [],
          },
          createContributionSchema,
        )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    if (contribution) {
      toastSuccess(t('contribution.updated'))
      return ondone?.()
    }
    this.#reset()
    this.#submitted = true
    await this.#loadOpen()
  }

  // the group a new contribution goes to; none for a change
  #groupField() {
    const group = this.#group
    return (
      group &&
      m(
        'fieldset#contribution-creation-group-group.b-form-group.mb-4',
        m('legend.form-label.col-form-label.pt-0', t('contribution.creationGroup.label')),
        m(ThemedSelect<string>, {
          value: group.chosen,
          options: group.options,
          onchange: (tag) => {
            group.chosen = tag
          },
          'data-test': 'contribution-creation-group',
        }),
        m('small.text-body-secondary.form-text', t('contribution.creationGroup.help')),
      )
    )
  }

  // the amount the hours stand for, read only
  #amountField() {
    return m(
      '.b-form-group',
      { role: 'group' },
      m('label.form-label.d-block', { for: 'amount-input-field' }, t('form.amount')),
      m('input#amount-input-field.form-control.mt-3', {
        name: 'amount',
        type: 'text',
        placeholder: String(GDD_PER_HOUR),
        readonly: true,
        value: this.#amount,
      }),
    )
  }

  view({ attrs: { contribution, ondone } }: m.Vnode<ContributionFormAttrs>) {
    if (!this.#open) {
      return null
    }
    const now = new Date()
    const [lastMonth, thisMonth] = this.#open
    const table = this.#openCreationsTable(lastMonth, thisMonth, now)
    if (this.#submitted) {
      return [table, m('.mb-3'), this.#thanks()]
    }
    const chosen = this.#date ? new Date(this.#date) : undefined
    const isThisMonth =
      chosen?.getMonth() === now.getMonth() && chosen.getFullYear() === now.getFullYear()
    const max = isThisMonth ? thisMonth : lastMonth
    const noOpenCreation =
      thisMonth <= 0 && lastMonth <= 0
        ? t('contribution.noOpenCreation.allMonth')
        : chosen && max <= 0
          ? isThisMonth
            ? t('contribution.noOpenCreation.thisMonth')
            : t('contribution.noOpenCreation.lastMonth')
          : undefined
    const min = dateInputValue(earliestContributionDate(now))
    const today = dateInputValue(now)
    const schema = v.object({
      contributionDate: contributionDateSchema(min, today),
      memo: contributionMemoSchema(),
      hours: amountSchema(hoursOf(max), 'hours'),
    })
    return [
      table,
      m('.mb-3'),
      m(
        '.contribution-form',
        m(
          Form<typeof schema>,
          {
            key: this.#formKey,
            class: `form-style p-3 bg-white app-box-shadow gradido-border-radius ${classes.form}`,
            schema,
            onsubmit: (values) => this.#submit(values, contribution, ondone),
            submitBusyButton: m(
              BusyButton,
              { class: 'btn-gradido', 'data-test': 'button-submit' },
              contribution ? t('form.change') : t('contribution.submit'),
            ),
            aroundSubmit: (place) =>
              !noOpenCreation &&
              m(
                '.row.mt-5',
                m(
                  '.col',
                  m(
                    'button.btn.btn-secondary',
                    {
                      type: 'reset',
                      'data-test': 'button-cancel',
                      onclick: (event: Event) => {
                        event.preventDefault()
                        this.#reset(contribution)
                        ondone?.()
                      },
                    },
                    t('form.cancel'),
                  ),
                ),
                m('.col.text-end.mt-lg-0', place),
              ),
          },
          m(Field, {
            label: t('contribution.selectDate'),
            name: 'contributionDate',
            type: 'date',
            class: 'mb-4 bg-248',
            min,
            max: today,
            schema: schema.entries.contributionDate,
            defaultValue: this.#date,
            oninput: (date) => {
              this.#date = date ? String(date) : ''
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
                  defaultValue: contribution?.memo,
                }),
                // said where the words are written; without a duration, which could change
                m(
                  '.form-text.mb-3',
                  { 'data-test': 'contribution-memo-publication-hint' },
                  t('contribution.memoIsPublic'),
                ),
                m(Field, {
                  label: t('form.hours'),
                  name: 'hours',
                  placeholder: '0.01',
                  inputmode: 'decimal',
                  schema: schema.entries.hours,
                  defaultValue: contribution ? hoursOf(contribution.amount).toFixed(2) : undefined,
                  oninput: (typed) => {
                    this.#amount = typed
                      ? (Number(typed) * GDD_PER_HOUR).toFixed(2)
                      : String(GDD_PER_HOUR)
                  },
                }),
                this.#amountField(),
              ),
        ),
      ),
    ]
  }
}
