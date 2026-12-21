import CONFIG from '@frontend/config'
import m from 'mithril'
import * as v from 'valibot'
import { AliasField } from '@/components/member/AliasField'
import { BusyButton } from '@/components/ui/BusyButton'
import { Form } from '@/components/ui/form/Form'
import { Modal } from '@/components/ui/Modal'
import { toastError } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { adoptAlias, updateAlias } from '@/graphql/alias'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import { aliasFieldSchema } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'
import classes from './AliasFirstChoice.module.css'

/**
 * Shown on the first logins to a member still holding the name the system built: keeping it is
 * how they take it, and picking another does the same with another word. Closed without either,
 * it waits for the next start.
 */
export class AliasFirstChoice implements m.ClassComponent {
  #choosing = false
  #typed = ''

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

  #choice(current: string) {
    const schema = v.object({ alias: aliasFieldSchema() })
    return m(
      Form<typeof schema>,
      {
        schema,
        class: `px-2 pt-3 ${classes.aliasFirstChoice}`,
        onsubmit: ({ alias }) => this.#save(alias),
        submitBusyButton: m(
          BusyButton,
          {
            class: 'btn-gradido',
            'data-test': 'alias-first-save',
            disabled: this.#typed === current,
          },
          t('form.save'),
        ),
        cancel: t('settings.username.first-back'),
        oncancel: () => {
          this.#choosing = false
        },
        buttonRowClass: 'justify-content-end gap-2 mt-4',
      },
      m('p.h5.mb-3.text-center', t('settings.username.first-choose-title')),
      m(AliasField, {
        schema: schema.entries.alias,
        current,
        isOwn: (alias) => alias === current,
        oninput: (typed) => {
          this.#typed = typed
        },
      }),
      m('.alias-address.mt-3', this.#address(this.#typed)),
      m('.small.text-muted.mt-1', t('settings.username.first-rules')),
    )
  }

  view() {
    const current = session.state.member?.alias ?? ''
    return m(
      Modal,
      {
        label: t('settings.username.first-title'),
        centered: true,
        onclose: () => session.closeFirstLoginWindow('alias'),
        'data-test': 'alias-first-choice',
        // the choice has its buttons in its form
        footer: this.#choosing
          ? undefined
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
        ? this.#choice(current)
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
