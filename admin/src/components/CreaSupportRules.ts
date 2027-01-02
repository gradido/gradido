// AI-GENERATED — not an architecture reference

import m, { type ClassComponent } from 'mithril'
import { CREA_SUPPORT_RULES_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { toastError, toastSuccess } from '@/components/Toasts'
import { creaSupportRulesSchema, type CreaSupportRules as Rules } from '@/data/CreaSettings.schema'
import { graphqlRequest } from '@/graphql/client'
import { creaSupportRules, setCreaSupportRules } from '@/graphql/crea.graphql'
import { d, t } from '@/i18n'

/**
 * The community's own rules for Crea's support letters, one text an administrator writes: tone,
 * fixed statements, answers to what is asked again and again. Nothing is saved before the stored
 * rules are read, and nothing over a text somebody else saved in between.
 */
export class CreaSupportRules implements ClassComponent {
  // what the server holds: undefined until read, null where there are none
  private stored: Rules | null | undefined
  private text = ''
  private saving = false

  async oninit() {
    const answer = await graphqlRequest(creaSupportRules)
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    this.stored = v.parse(
      v.object({ creaSupportRules: v.nullable(creaSupportRulesSchema) }),
      answer.value,
    ).creaSupportRules
    this.text = this.stored?.text ?? ''
  }

  private async save() {
    this.saving = true
    const answer = await graphqlRequest(setCreaSupportRules, {
      text: this.text,
      basedOn: this.stored?.id ?? 0,
    })
    this.saving = false
    if (!answer.success) {
      toastError(
        answer.error.messages.includes('CREA_SUPPORT_RULES_CHANGED')
          ? t('crea.settings.supportRulesChanged')
          : answer.error.message,
      )
      return
    }
    // the text stays as it is in the field: words typed meanwhile are not saved yet
    this.stored = v.parse(
      v.object({ setCreaSupportRules: creaSupportRulesSchema }),
      answer.value,
    ).setCreaSupportRules
    toastSuccess(t('crea.settings.supportRulesSaved'))
  }

  view() {
    const { stored } = this
    return [
      m('.h4.mb-1', t('crea.settings.sectionSupport')),
      m('small.text-muted.d-block.mb-3', t('crea.settings.sectionSupportHint')),
      m('.b-form-group.mb-3', [
        m('label.form-label', { for: 'crea-support-rules' }, t('crea.settings.supportRules')),
        m('textarea.form-control#crea-support-rules', {
          rows: 14,
          maxlength: CREA_SUPPORT_RULES_MAX_CHARS,
          disabled: stored === undefined,
          value: this.text,
          oninput: (event: Event) => {
            this.text = (event.target as HTMLTextAreaElement).value
          },
        }),
        m(
          'small.text-muted.d-block.mt-1',
          [
            t('crea.settings.supportRulesLength', {
              count: this.text.length,
              max: CREA_SUPPORT_RULES_MAX_CHARS,
            }),
            stored
              ? t('crea.settings.supportRulesSavedBy', {
                  date: d(new Date(stored.createdAt), 'shortTime'),
                  name: stored.createdByAlias ?? '–',
                })
              : null,
          ]
            .filter(Boolean)
            .join(' · '),
        ),
      ]),
      m(
        'button.btn.btn-md.btn-primary',
        {
          type: 'button',
          disabled: this.saving || stored === undefined || this.text === (stored?.text ?? ''),
          'data-test': 'support-rules-save',
          onclick: () => this.save(),
        },
        t('save'),
      ),
    ]
  }
}
