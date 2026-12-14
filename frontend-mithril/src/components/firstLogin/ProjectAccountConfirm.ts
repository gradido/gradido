import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { declareProjectAccount } from '@/graphql/firstCreation'
import { t } from '@/i18n'
import { declareProjectAccountSchema } from '@/schema/FirstCreation'

export type ProjectAccountConfirmAttrs = {
  oncancel: () => void
  /** after the account is a project account, kept so with the member */
  ondeclared?: () => void
}

// the same word however it is typed: case and accents aside
const comparable = (word: string) =>
  word.trim().normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()

/**
 * Switching creation off for an account that is a project: two steps, because only the support
 * can switch it on again. The question with what follows from it, then the word typed by hand:
 * a click that landed by accident gets past neither.
 */
export class ProjectAccountConfirm implements m.ClassComponent<ProjectAccountConfirmAttrs> {
  #wordStep = false
  #typed = ''
  #failed = ''

  async #declare(ondeclared?: () => void) {
    this.#failed = ''
    const answer = await request(declareProjectAccount, {}, declareProjectAccountSchema)
    if (!answer.success) {
      this.#failed = answer.error.message.includes('OPEN_CONTRIBUTIONS')
        ? t('settings.creationAccount.openContributions')
        : t('firstCreation.failed')
      return
    }
    // a project account creates nothing, a first creation neither
    session.updateMember({ creationAllowed: false, firstCreationEligible: false })
    ondeclared?.()
  }

  view({ attrs: { oncancel, ondeclared } }: m.CVnode<ProjectAccountConfirmAttrs>) {
    const word = t('settings.creationAccount.confirm.word')
    const matches = comparable(this.#typed) === comparable(word)
    const cancel = m(
      'button.btn.btn-secondary',
      {
        type: 'button',
        'data-test': 'project-account-confirm-cancel',
        onclick: () => {
          this.#wordStep = false
          this.#typed = ''
          this.#failed = ''
          oncancel()
        },
      },
      t('form.cancel'),
    )
    return m(
      '.project-account-confirm.px-2.pt-3',
      { 'data-test': 'project-account-confirm' },
      this.#wordStep
        ? m(
            'form',
            {
              onsubmit: (event: SubmitEvent) => {
                event.preventDefault()
              },
            },
            [
              m(
                'p',
                { 'data-test': 'project-account-confirm-type' },
                t('settings.creationAccount.confirm.typeWord', { word }),
              ),
              m('input.form-control', {
                value: this.#typed,
                placeholder: word,
                autocomplete: 'off',
                'data-test': 'project-account-confirm-word',
                oninput: (event: InputEvent & { target: HTMLInputElement }) => {
                  this.#typed = event.target.value
                },
              }),
              m('.d-flex.justify-content-end.gap-2.mt-4', [
                cancel,
                m(
                  BusyButton,
                  {
                    type: 'submit',
                    class: 'btn-danger',
                    disabled: !matches,
                    'data-test': 'project-account-confirm-declare',
                    onclick: () => this.#declare(ondeclared),
                  },
                  t('settings.creationAccount.confirm.declare'),
                ),
              ]),
              this.#failed
                ? m(
                    'p.text-danger.small.mt-3',
                    // the old wallet's name, which the specs share
                    { 'data-test': 'first-creation-project-failed' },
                    this.#failed,
                  )
                : null,
            ],
          )
        : [
            m('p.h5.mb-2', t('settings.creationAccount.confirm.declareTitle')),
            m(
              'p',
              { 'data-test': 'project-account-confirm-text' },
              t('settings.creationAccount.confirm.declareText'),
            ),
            m('.d-flex.justify-content-end.gap-2.mt-4', [
              cancel,
              m(
                'button.btn.btn-gradido',
                {
                  type: 'button',
                  'data-test': 'project-account-confirm-next',
                  onclick: () => {
                    this.#wordStep = true
                  },
                },
                t('settings.creationAccount.confirm.next'),
              ),
            ]),
          ],
    )
  }
}
