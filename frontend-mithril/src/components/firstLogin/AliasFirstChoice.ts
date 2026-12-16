import CONFIG from '@frontend/config'
import m from 'mithril'
import { aliasSchema } from 'shared/browser'
import * as v from 'valibot'
import { BusyButton } from '@/components/ui/BusyButton'
import { Modal } from '@/components/ui/Modal'
import { toastError } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { adoptAlias, checkUsername, updateAlias } from '@/graphql/alias'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'
import classes from './AliasFirstChoice.module.css'

// the line under the field, by what is known of the name typed
const STATUS = {
  invalid: ['text-danger', () => t('settings.username.first-invalid')],
  'check-failed': ['text-warning', () => t('settings.username.first-check-failed')],
  taken: ['text-danger', () => t('settings.username.first-taken')],
  free: ['text-success', () => t('settings.username.first-free')],
  checking: ['text-muted', () => t('settings.username.first-checking')],
} as const

// how long typing rests before the server is asked whether the name is free
const CHECK_AFTER_MS = 300
// the field's form: the save button in the window's footer belongs to it, so Enter clicks it
const FORM_ID = 'alias-first-form'

// the rules of a name, the reserved words among them: what breaks one is not asked after
function fitsAlias(typed: string) {
  return v.is(aliasSchema, typed)
}

/**
 * Shown on the first logins to a member still holding the name the system built: keeping it is
 * how they take it, and picking another does the same with another word. Closed without either,
 * it waits for the next start.
 */
export class AliasFirstChoice implements m.ClassComponent {
  #choosing = false
  #typed = ''
  // the server's word on `#typed`: free, taken, or null where it could not say
  #free?: boolean | null
  #checkTimer?: ReturnType<typeof setTimeout>

  onremove() {
    clearTimeout(this.#checkTimer)
  }

  #type(typed: string) {
    clearTimeout(this.#checkTimer)
    this.#typed = typed
    this.#free = undefined
    if (!fitsAlias(typed) || typed === session.state.member?.alias) {
      return
    }
    this.#checkTimer = setTimeout(async () => {
      const answer = await request(
        checkUsername,
        { username: typed },
        booleanAnswer('checkUsername'),
      )
      // the answer to the word that stands there now
      if (this.#typed === typed) {
        this.#free = answer.success ? answer.value.checkUsername : null
      }
    }, CHECK_AFTER_MS)
  }

  async #keep() {
    const answer = await request(adoptAlias, {}, booleanAnswer('adoptAlias'))
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    session.updateMember({ aliasSettled: true })
  }

  async #save(alias: string) {
    const answer = await request(updateAlias, { alias }, booleanAnswer('updateUserInfos'))
    if (!answer.success) {
      // the one refusal a member can bring about on purpose: a taken name while the check failed
      const { message } = answer.error
      return toastError(
        message.includes('already in use') ? t('settings.username.first-taken') : message,
      )
    }
    session.updateMember({ alias, aliasSettled: true })
  }

  // the address the name is for, as the community's host names it
  #address(alias: string) {
    return [`${new URL(CONFIG.COMMUNITY_URL).host}/u/ `, m('b', alias)]
  }

  // the line under the field: what is wrong with the name, or what the server says of it
  #status(typed: string, current: string) {
    if (!typed || typed === current) {
      return null
    }
    let key: keyof typeof STATUS = 'checking'
    if (!fitsAlias(typed)) {
      key = 'invalid'
    } else if (this.#free === null) {
      key = 'check-failed'
    } else if (this.#free !== undefined) {
      key = this.#free ? 'free' : 'taken'
    }
    const [variant, text] = STATUS[key]
    return m('span', { class: variant, 'data-test': `alias-first-${key}` }, text())
  }

  view() {
    const current = session.state.member?.alias ?? ''
    const typed = this.#typed
    const fits = fitsAlias(typed) && typed !== current
    // a check that could not run hands the decision to the server, which says why it refuses
    const canSave = fits && (this.#free === true || this.#free === null)
    let fieldState = ''
    if (typed && typed !== current) {
      fieldState = !fits
        ? 'is-invalid'
        : this.#free === true
          ? 'is-valid'
          : this.#free === false
            ? 'is-invalid'
            : ''
    }
    return m(
      Modal,
      {
        label: t('settings.username.first-title'),
        centered: true,
        onclose: () => session.closeFirstLoginWindow('alias'),
        'data-test': 'alias-first-choice',
        footer: this.#choosing
          ? [
              m(
                'button.btn.btn-secondary',
                {
                  type: 'button',
                  'data-test': 'alias-first-back',
                  onclick: () => {
                    this.#choosing = false
                    this.#type('')
                  },
                },
                t('settings.username.first-back'),
              ),
              m(
                BusyButton,
                {
                  class: 'btn-gradido',
                  type: 'submit',
                  form: FORM_ID,
                  disabled: !canSave,
                  'data-test': 'alias-first-save',
                  onclick: () => this.#save(typed),
                },
                t('form.save'),
              ),
            ]
          : [
              m(
                'button.btn.btn-secondary',
                {
                  type: 'button',
                  'data-test': 'alias-first-other',
                  onclick: () => {
                    this.#choosing = true
                    this.#typed = current
                  },
                },
                t('settings.username.first-other'),
              ),
              m(
                BusyButton,
                {
                  class: 'btn-gradido',
                  'data-test': 'alias-first-keep',
                  onclick: () => this.#keep(),
                },
                t('settings.username.first-keep'),
              ),
            ],
      },
      this.#choosing
        ? m(
            'form.px-2.pt-3',
            {
              id: FORM_ID,
              class: classes.aliasFirstChoice,
              // Enter clicks the save button, which saves, and only while it is not locked
              onsubmit: (event: SubmitEvent) => event.preventDefault(),
            },
            [
              m('p.h5.mb-3.text-center', t('settings.username.first-choose-title')),
              m('label.form-label', { for: 'alias-first-input' }, t('form.username')),
              m('input.form-control', {
                id: 'alias-first-input',
                class: fieldState,
                value: typed,
                oninput: (event: InputEvent & { target: HTMLInputElement }) =>
                  this.#type(event.target.value),
                'data-test': 'alias-first-input',
              }),
              m('.alias-first-status.small.mt-2', this.#status(typed, current)),
              m('.alias-address.mt-3', this.#address(typed)),
              m('.small.text-muted.mt-1', t('settings.username.first-rules')),
            ],
          )
        : m('.text-center.px-2.pt-3', { class: classes.aliasFirstChoice }, [
            m('p.h5.mb-3', t('settings.username.first-title')),
            m('p.mb-0', t('settings.username.first-intro')),
            m('.my-3', [
              m('.alias-proposal', { 'data-test': 'alias-proposal' }, current),
              m('.alias-address', this.#address(current)),
            ]),
            m('p.small.text-muted.mb-0', t('settings.username.first-hint')),
          ]),
    )
  }
}
