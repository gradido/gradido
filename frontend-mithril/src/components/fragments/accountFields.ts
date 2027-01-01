// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { emailField } from '@/components/ui/form/emailField'
import { Field } from '@/components/ui/form/Field'
import { NewPasswordFields } from '@/components/ui/form/NewPasswordFields'
import { RequiredCheckbox } from '@/components/ui/form/RequiredCheckbox'
import { t } from '@/i18n'
import type { AccountFieldsSchema } from '@/schema'

/**
 * The fields an account is opened with: name, address, consent -- and the password with the
 * sentence under it (`passwordHint`) where the guest chooses it at once.
 */
export function accountFields(schema: AccountFieldsSchema, passwordHint?: string) {
  const { firstname, lastname, email, newPassword } = schema.entries
  return [
    m(
      '.row',
      m(
        '.col-sm-12.col-md-6.mb-3',
        m(Field<typeof firstname>, {
          label: t('form.firstname'),
          name: 'firstname',
          id: 'registerFirstname',
          schema: firstname,
          placeholder: t('form.firstname'),
        }),
      ),
      m(
        '.col-sm-12.col-md-6.mb-3',
        m(Field<typeof lastname>, {
          label: t('form.lastname'),
          name: 'lastname',
          id: 'registerLastname',
          schema: lastname,
          placeholder: t('form.lastname'),
        }),
      ),
    ),
    m('.row', m('.col', emailField(email))),
    passwordHint === undefined
      ? undefined
      : [
          m(NewPasswordFields, { schema: newPassword.wrapped }),
          m(
            'p.text-muted.account-fields-hint',
            { 'data-test': 'register-guarantor-hint' },
            passwordHint,
          ),
        ],
    m(
      '.row',
      m(
        '.col-12.my-4',
        m(
          RequiredCheckbox,
          // balanced: in Open Sans "Ich stimme der Datenschutzerklärung zu." breaks after
          // "Datenschutzerklärung" on the usual iPhones, and "zu." stood alone
          { id: 'registerCheckbox', name: 'agree', class: 'gradido-global-text-balance' },
          // a text of the wallet's own, with the link to the privacy policy in it
          m('span.text-muted', m.trust(t('site.signup.agree'))),
        ),
      ),
    ),
  ]
}
