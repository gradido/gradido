// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Field } from '@/components/ui/form/Field'
import { TypeAhead } from '@/data/TypeAhead'
import { checkUsername } from '@/graphql/alias'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import type { aliasFieldSchema } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

// whether the server has the name free; null where it could not say
async function isFree(alias: string) {
  const answer = await request(checkUsername, { username: alias }, booleanAnswer('checkUsername'))
  return answer.success ? answer.value.checkUsername : null
}

export type AliasFieldAttrs = {
  /** the key of the value in what the form sends is `alias` */
  schema: ReturnType<typeof aliasFieldSchema>
  /** the name the member has */
  current: string
  /** Whether a name is the member's own already: the server is not asked for it. */
  isOwn: (alias: string) => boolean
  /** what stands in the field, at every key */
  oninput: (typed: string) => void
}

/**
 * The field a member chooses their user name in. A name that keeps the rules is asked of the
 * server once the typing rests, and the form stays locked until it said that the name is free. A
 * question that failed leaves the decision to the server, which says why it refuses.
 */
export class AliasField implements m.ClassComponent<AliasFieldAttrs> {
  readonly #check = new TypeAhead(isFree)

  onremove() {
    this.#check.stop()
  }

  // what the server says of the name; that it is taken the field says
  #status(isOwn: AliasFieldAttrs['isOwn']) {
    const { input, answer: free, isAsking } = this.#check
    // nothing asked, or the member took it since
    if (input === undefined || isOwn(input)) {
      return undefined
    }
    if (isAsking) {
      return m('span.text-muted', t('settings.username.first-checking'))
    }
    if (free === null) {
      return m('span.text-warning', t('settings.username.first-check-failed'))
    }
    return free ? m('span.text-success', t('settings.username.first-free')) : undefined
  }

  view({ attrs: { schema, current, isOwn, oninput } }: m.CVnode<AliasFieldAttrs>) {
    return m(Field<typeof schema>, {
      label: t('form.username'),
      name: 'alias',
      schema,
      defaultValue: current,
      placeholder: t('form.username-placeholder'),
      autocomplete: 'off',
      clearable: true,
      pending: this.#check.isAsking,
      refusal: this.#check.answer === false ? t('form.validation.username-unique') : undefined,
      status: this.#status(isOwn),
      // the longest rule takes two
      keptLines: 2,
      oninput: (alias, typed) => {
        this.#check.type(alias === undefined || isOwn(alias) ? undefined : alias)
        oninput(typed)
      },
    })
  }
}
