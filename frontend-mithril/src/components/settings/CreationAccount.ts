// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { ProjectAccountConfirm } from '@/components/member/ProjectAccountConfirm'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Modal } from '@/components/ui/Modal'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { requestCreationRight } from '@/graphql/firstCreation'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'
import classes from './CreationAccount.module.css'

type Account = 'person' | 'project'

/**
 * A person, who creates, or a project, which only receives. The two ways differ: a project the
 * member declares themselves, after typing a word; to be a person again is asked of the support,
 * and the choice stays where it is until they have switched it.
 */
export class CreationAccount implements m.ClassComponent {
  // the other account, while the member is asked whether they mean it
  #wanted?: Account
  #hint = ''

  async #askSupport() {
    this.#hint = ''
    const answer = await request(requestCreationRight, {}, booleanAnswer('requestCreationRight'))
    if (answer.success) {
      this.#hint = t('settings.creationAccount.requested')
    } else if (answer.error.message.includes('RATE_LIMITED')) {
      this.#hint = t('settings.creationAccount.rateLimited')
    } else {
      toastError(
        answer.error.message.includes('MAIL_FAILED')
          ? t('settings.creationAccount.mailFailed')
          : answer.error.message,
      )
    }
    // after the button of a window that is closed by now
    m.redraw()
  }

  #question() {
    const close = () => {
      this.#wanted = undefined
    }
    return this.#wanted === 'project'
      ? m(
          Modal,
          {
            label: t('settings.creationAccount.confirm.declareTitle'),
            centered: true,
            noCloseBeside: true,
            onclose: close,
          },
          m(ProjectAccountConfirm, {
            oncancel: close,
            ondeclared: () => {
              close()
              toastSuccess(t('settings.creationAccount.declared'))
            },
          }),
        )
      : m(
          ConfirmModal,
          {
            title: t('settings.creationAccount.confirm.requestTitle'),
            yes: t('settings.creationAccount.confirm.send'),
            onyes: () => this.#askSupport(),
            onclose: close,
          },
          t('settings.creationAccount.confirm.requestText'),
        )
  }

  view() {
    const account: Account = session.state.member?.creationAllowed === false ? 'project' : 'person'
    const labels = {
      person: t('settings.creationAccount.person'),
      project: t('settings.creationAccount.project'),
    }
    return m(
      '.mt-4',
      {
        role: 'radiogroup',
        'aria-labelledby': 'creation-account-title',
        'data-test': 'creation-account',
      },
      m('.mb-2#creation-account-title', t('settings.creationAccount.title')),
      (['person', 'project'] as const).map((value) => {
        const id = `creation-account-${value}`
        return m(
          '.form-check',
          m('input.form-check-input', {
            id,
            type: 'radio',
            name: 'creation-account',
            value,
            // as the account is, not as it is wished
            checked: value === account,
            onchange: () => {
              this.#wanted = value
            },
          }),
          m('label.form-check-label', { for: id }, labels[value]),
        )
      }),
      this.#hint
        ? m(
            '.mt-3.p-3.gradido-border-radius',
            { class: classes.hint, role: 'status', 'data-test': 'creation-account-hint' },
            this.#hint,
          )
        : undefined,
      this.#wanted ? this.#question() : undefined,
    )
  }
}
