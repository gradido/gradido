// AI-GENERATED — not an architecture reference
import m from 'mithril'
import * as v from 'valibot'
import { AliasChange } from '@/components/settings/AliasChange'
import { CreationAccount } from '@/components/settings/CreationAccount'
import { EmailChange } from '@/components/settings/EmailChange'
import { PasswordChange } from '@/components/settings/PasswordChange'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { toastSuccess } from '@/components/ui/Toasts'
import { accountSettings } from '@/data/Resource'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import { firstNameFieldSchema, lastNameFieldSchema } from '@/schema'

/** Settings > my account: the names, the address, the password, a person or a project. */
export class Account implements m.ClassComponent {
  #firstName = session.state.member?.firstName ?? ''
  #lastName = session.state.member?.lastName ?? ''

  oninit() {
    accountSettings.ensureLoaded(undefined, 0)
  }

  #nameForm() {
    const schema = v.object({
      firstName: firstNameFieldSchema(),
      lastName: lastNameFieldSchema(),
    })
    const { member } = session.state
    const changed =
      this.#firstName !== (member?.firstName ?? '') || this.#lastName !== (member?.lastName ?? '')
    return m(
      Form<typeof schema>,
      {
        schema,
        onsubmit: async (names) => {
          if (await session.saveMember(names)) {
            toastSuccess(t('settings.name.change-success'))
          }
        },
        submitBusyButton: m(
          BusyButton,
          { class: 'btn-primary', 'data-test': 'submit-userdata', disabled: !changed },
          t('form.save'),
        ),
        submitPlaceClass: changed ? 'w-100 mt-3 text-center' : 'w-100 mt-3 invisible',
      },
      m(
        '.row.mt-3',
        m(
          '.col-12.col-md-6',
          m(Field<typeof schema.entries.firstName>, {
            label: t('form.firstname'),
            name: 'firstName',
            schema: schema.entries.firstName,
            defaultValue: this.#firstName,
            placeholder: t('settings.name.enterFirstname'),
            oninput: (_name, typed) => {
              this.#firstName = typed
            },
            keptLines: 1,
            'data-test': 'firstname',
          }),
        ),
        m(
          '.col-12.col-md-6',
          m(Field<typeof schema.entries.lastName>, {
            label: t('form.lastname'),
            name: 'lastName',
            schema: schema.entries.lastName,
            defaultValue: this.#lastName,
            placeholder: t('settings.name.enterLastname'),
            oninput: (_name, typed) => {
              this.#lastName = typed
            },
            keptLines: 1,
            'data-test': 'lastname',
          }),
        ),
      ),
    )
  }

  view() {
    return m(
      SettingsSection,
      { title: t('settings.menu.account') },
      m(
        '.row',
        m('.col-12.col-md-6.mb-3.mb-md-0', m(AliasChange)),
        m('.col-12.col-md-6', m(EmailChange)),
      ),
      m('hr'),
      this.#nameForm(),
      m('hr'),
      m(PasswordChange),
      m('hr'),
      m(CreationAccount),
    )
  }
}
