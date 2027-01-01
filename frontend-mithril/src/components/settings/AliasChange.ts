// AI-GENERATED — not an architecture reference
import './AliasChange.css'
import m from 'mithril'
import * as v from 'valibot'
import { AliasField } from '@/components/member/AliasField'
import { BusyButton } from '@/components/ui/BusyButton'
import { Form } from '@/components/ui/form/Form'
import { Modal } from '@/components/ui/Modal'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { accountSettings } from '@/data/Resource'
import { session } from '@/data/Session'
import { updateAlias } from '@/graphql/alias'
import { request } from '@/graphql/client'
import { d, t } from '@/i18n'
import { type AccountSettings, aliasFieldSchema } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

/**
 * The member's user name, with how often it may still be changed this year. A change is asked
 * for once more, the old name beside the new one: a name given up stays the member's own, and
 * coming back to one costs no change.
 */
export class AliasChange implements m.ClassComponent {
  #typed = session.state.member?.alias ?? ''
  #confirming = false

  get #status() {
    return accountSettings.value?.aliasStatus
  }

  // without regard to case, as the server holds a name
  #isOwn(alias: string) {
    return this.#status?.ownAliases.some((own) => own.toLowerCase() === alias.toLowerCase())
  }

  #blockedText() {
    const at = this.#status?.nextChangeAt
    return t('settings.username.quota-blocked', { date: at ? d(at, 'short') : '' })
  }

  async #change() {
    const alias = this.#typed
    const answer = await request(updateAlias, { alias }, booleanAnswer('updateUserInfos'))
    this.#confirming = false
    await accountSettings.askAnew()
    if (answer.success) {
      session.updateMember({ alias })
      toastSuccess(t('settings.username.change-success'))
    } else {
      // spent meanwhile, on another device
      toastError(
        answer.error.message.includes('ALIAS_QUOTA_EXHAUSTED')
          ? this.#blockedText()
          : answer.error.message,
      )
    }
  }

  #question(current: string) {
    const left = (this.#status?.changesLeft ?? 1) - 1
    const close = () => {
      this.#confirming = false
    }
    return m(
      Modal,
      {
        label: t('settings.username.confirm-title'),
        centered: true,
        onclose: close,
        'data-test': 'confirm-username-modal',
        footer: [
          m(
            'button.btn.btn-md.btn-secondary',
            { type: 'button', 'data-test': 'confirm-cancel', onclick: close },
            t('form.cancel'),
          ),
          m(
            BusyButton,
            {
              class: 'btn-md btn-gradido',
              'data-test': 'confirm-change',
              onclick: () => this.#change(),
            },
            t('form.change'),
          ),
        ],
      },
      m(
        '.text-center.px-2.pt-3',
        m('p.mb-0', t('settings.username.confirm-title')),
        m(
          '.username-change.d-flex.align-items-center.justify-content-center.my-3',
          m('span.username-old', { 'data-test': 'confirm-old' }, current),
          m('span.username-arrow', '→'),
          m('span.username-new', { 'data-test': 'confirm-new' }, this.#typed),
        ),
        this.#isOwn(this.#typed)
          ? m(
              'p.small.mb-0.text-success',
              { 'data-test': 'confirm-free' },
              t('settings.username.confirm-free'),
            )
          : m(
              'p.small.text-muted.mb-0',
              t('settings.username.confirm-reserved', { name: current }),
              m('br'),
              left === 0
                ? m(
                    'span.confirm-last',
                    { 'data-test': 'confirm-last' },
                    t('settings.username.confirm-last'),
                  )
                : m(
                    'span',
                    { 'data-test': 'confirm-left' },
                    t('settings.username.confirm-left', {}, left),
                  ),
            ),
      ),
    )
  }

  view() {
    const current = session.state.member?.alias ?? ''
    const status = this.#status
    const schema = v.object({ alias: aliasFieldSchema() })
    const changed = this.#typed !== current
    // none left costs nothing where the member comes back to a name of their own
    const takeable = this.#isOwn(this.#typed) || (status && status.changesLeft > 0)
    return m(
      '#username-form',
      m(
        Form<typeof schema>,
        {
          schema,
          onsubmit: () => {
            this.#confirming = true
          },
          submitBusyButton: m(
            BusyButton,
            {
              class: 'btn-success',
              'data-test': 'submit-username-button',
              disabled: !changed || !takeable,
            },
            t('form.save'),
          ),
          // keeps its place beside the line while there is nothing to save
          submitPlaceClass: changed ? '' : 'invisible',
          class: 'd-flex flex-wrap align-items-center gap-2',
        },
        m(
          '.w-100',
          m(AliasField, {
            schema: schema.entries.alias,
            current,
            isOwn: (alias) => alias === current || this.#isOwn(alias) === true,
            oninput: (typed) => {
              this.#typed = typed
            },
          }),
        ),
        m(
          '.col',
          m(Placeholder<AccountSettings>, {
            type: PlaceholderType.Line,
            width: '14rem',
            waitFor: accountSettings,
            content: ({ aliasStatus }) =>
              aliasStatus.changesLeft === 0
                ? m(
                    'small.text-danger',
                    { 'data-test': 'username-quota-blocked' },
                    this.#blockedText(),
                  )
                : m(
                    'small.text-muted',
                    { 'data-test': 'username-quota-left' },
                    t('settings.username.quota-left', {}, aliasStatus.changesLeft),
                  ),
          }),
        ),
      ),
      this.#confirming ? this.#question(current) : undefined,
    )
  }
}
