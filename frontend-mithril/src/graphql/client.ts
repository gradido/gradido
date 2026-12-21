import CONFIG from '@frontend/config'
import { type DocumentNode, print } from 'graphql'
import m from 'mithril'
import type { Result } from 'shared/browser'
import * as v from 'valibot'
import { toastErrorAfterReload } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import { appOutdated } from '@/store/appOutdated'
import { passwordConfirmation } from '@/store/passwordConfirmation'

// What a GraphQL server answers with, whatever was asked.
const answerSchema = v.object({
  data: v.optional(v.unknown()),
  errors: v.optional(
    v.array(
      v.object({
        message: v.string(),
        extensions: v.optional(v.object({ code: v.optional(v.unknown()) })),
      }),
    ),
  ),
})

// The certificate of the session was revoked, or it ran out: the session is over, in both apps.
const REVOKED = '403.13 - Client certificate revoked'
// The device's long-lived sign-in does not reach this question: it takes the session of the hour.
// ⛔ One half of a contract with the backend (auth/LiteSession.ts): the pair moves together.
const PASSWORD_REQUIRED = '403.14 - Password confirmation required'

/**
 * Sends `document` to the backend as the member signed in, and reads the answer through `schema`:
 * what the caller uses of it, with defaults where the server may send null.
 *
 * Where the server wants the password first, the member is asked for it, and the question goes again.
 *
 * A failure the wallet is not to blame for -- no network, an error of the server, an answer that
 * does not fit -- is returned. A mistake of the caller throws: a variable `document` does not
 * declare.
 *
 * `background`: asked by the wallet on its own, not by the member (a poll): no redraw, and the
 * token's successor is not taken, so that an open tab does not keep the session alive.
 * `anonymous`: asked as nobody, whatever token lies on the device (the sign-in, a new account, a
 * forgotten password): with another member's token the server would judge the answer by their role.
 * `signingOut`: the sign-out's own question. A revoked certificate does not end the session here:
 * the sign-out ends it, and goes where it was told to (Session.logout).
 * `token`: the token to ask with in place of `session.validToken()`, which names only a token of
 * the member signed in here: the kept token whose member the server is to name
 * (Session.signInWithKeptToken).
 */
export async function request<const TSchema extends v.GenericSchema>(
  document: DocumentNode,
  variables: Record<string, unknown>,
  schema: TSchema,
  {
    background = false,
    anonymous = false,
    signingOut = false,
    token: askWith,
  }: { background?: boolean; anonymous?: boolean; signingOut?: boolean; token?: string } = {},
): Promise<Result<v.InferOutput<TSchema>>> {
  const declared = document.definitions.flatMap((definition) =>
    definition.kind === 'OperationDefinition'
      ? (definition.variableDefinitions ?? []).map(({ variable }) => variable.name.value)
      : [],
  )
  const unknown = Object.keys(variables).filter((name) => !declared.includes(name))
  if (unknown.length) {
    throw new Error(`the document declares no variable ${unknown.join(', ')}`)
  }
  // who asks: the session the answer belongs to
  const askingMemberId = session.getMember({ untilExpiry: true })?.gradidoID
  const bearer = anonymous ? undefined : (askWith ?? session.validToken())
  let answer: v.InferOutput<typeof answerSchema>
  let token: string | null
  try {
    ;({ answer, token } = await m.request({
      background,
      method: 'POST',
      url: CONFIG.GRAPHQL_URI,
      body: { query: print(document), variables },
      headers: {
        Authorization: bearer ? `Bearer ${bearer}` : '',
        clientTimezoneOffset: String(new Date().getTimezoneOffset()),
      },
      // with `extract` m.request leaves the status to us: GraphQL errors come with any of them
      extract: (xhr) => ({
        answer: v.parse(answerSchema, JSON.parse(xhr.responseText)),
        token: xhr.getResponseHeader('token'),
      }),
    }))
  } catch (error) {
    // no answer, none that is JSON, or JSON that is no GraphQL answer
    return { success: false, error: new Error(String(error)) }
  }
  if (signingOut) {
    return { success: true, value: null }
  }
  // The documents no longer fit the server's schema, in a tab open across a deploy:
  // AppOutdatedBar offers the reload.
  if (answer.errors?.some(({ extensions }) => extensions?.code === 'GRAPHQL_VALIDATION_FAILED')) {
    appOutdated.value = true
    // a question asked in the background draws nothing by itself
    m.redraw()
    return { success: false, error: new Error(`graphql validation failed, new version?`) }
  }
  const currentMemberId = session.getMember({ untilExpiry: true })?.gradidoID
  if (askingMemberId !== currentMemberId) {
    // the member changed in between: this answer is not for them
    return { success: false, error: new Error('logged in user changed or logged out') }
  }

  // a token renewed meanwhile, in another tab, is not the one revoked
  if (answer.errors?.[0]?.message === REVOKED && bearer && session.isKeptToken(bearer)) {
    // logout loads the page anew, at the sign-in: said there
    toastErrorAfterReload(t('error.session-expired'))
    session.revoke(bearer)
  } else if (token && !background) {
    session.updateToken(token, askingMemberId)
  }

  if (answer.errors?.[0]?.message === PASSWORD_REQUIRED && !background) {
    return (await passwordConfirmation.ask())
      ? request(document, variables, schema)
      : { success: false, error: new Error(t('lite.not-confirmed')) }
  }
  if (answer.errors) {
    return {
      success: false,
      error: new Error(answer.errors.map(({ message }) => message).join('\n')),
    }
  }
  const parsed = v.safeParse(schema, answer.data)
  if (!parsed.success) {
    return {
      success: false,
      error: new Error(`the answer does not fit:\n${v.summarize(parsed.issues)}`),
    }
  }
  // await new Promise(r => setTimeout(r, 2000))
  return { success: true, value: parsed.output }
}
