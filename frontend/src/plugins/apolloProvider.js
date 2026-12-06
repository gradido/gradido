import CONFIG from '../config'
import { store } from '@/store/store'
import router from '../routes/router'
import i18n from '../i18n'
import { createHttpLink, ApolloLink, ApolloClient, InMemoryCache } from '@apollo/client/core'
import { onError } from '@apollo/client/link/error'
import { fromPromise } from '@apollo/client/link/utils'
import { provideApolloClient } from '@vue/apollo-composable'
import { registerApolloCacheClear } from '@/plugins/apolloCache'
import { APOLLO_TYPE_POLICIES } from '@/plugins/apolloCachePolicies'
import { isSchemaMismatch, markAppOutdated } from '@/composables/useAppOutdated'
import {
  confirmPassword,
  PASSWORD_CONFIRMATION_REQUIRED,
} from '@/composables/usePasswordConfirmation'
import { hourRuns } from '@/routes/guards'
import { readLiteToken } from '@/utils/liteToken'

const httpLink = createHttpLink({ uri: CONFIG.GRAPHQL_URI })

// The certificate of the session was revoked, or it ran out (backend isAuthorized).
const REVOKED = '403.13 - Client certificate revoked'

// A tab kept open across a deploy still sends the documents its bundle was built with. The
// server validates a document in full before running it, so a renamed field kills the whole
// operation -- the member cannot file a contribution and no retry helps, because the bundle
// is fixed until the page is reloaded. Raise a flag so AppOutdatedBar can offer that reload.
// The decision itself lives in useAppOutdated, where it is testable without Apollo.
const outdatedLink = onError((failure) => {
  if (isSchemaMismatch(failure)) {
    markAppOutdated()
  }
})

// A right the device's long-lived sign-in leaves to the password (backend LITE_RIGHTS): the
// member confirms it in a window, and the question goes again, now with the session of the hour
// (authLink). Only a question the member asked: one the wallet asked on its own
// (`renewSession: false`), or one a page asks by itself beside what the member came for
// (`passwordWindow: false`: the state of the thank-you card in the settings menu, an address
// change under way), fails as it is, without a window nobody expects. Where the member does not
// confirm, the answer stays the refusal, in words.
// ⛔ The question goes again only for the member it was asked for: signed out meanwhile and
// somebody else signed in, it would go with their token -- a transfer filled in by one member,
// sent from the account of the next.
const passwordLink = onError(({ graphQLErrors, operation, forward, response }) => {
  const asksForPassword = graphQLErrors?.some(
    (error) => error.message === PASSWORD_CONFIRMATION_REQUIRED,
  )
  const { renewSession, passwordWindow, sentFor } = operation.getContext()
  if (!asksForPassword || renewSession === false || passwordWindow === false) return
  // the member the question went out for (authLink), not whoever is signed in when it is refused
  const { member, community } = sentFor ?? {
    member: store.gradidoID,
    community: store.communityUuid,
  }
  return fromPromise(confirmPassword()).flatMap((confirmed) => {
    if (confirmed && store.gradidoID === member && store.communityUuid === community) {
      // with the new hour: not with the long-lived sign-in a question at the hour's end went with
      // (`hourOver`, authLink), which would be refused once more
      operation.setContext({ hourOver: false })
      return forward(operation)
    }
    response.errors = response.errors.map((error) =>
      error.message === PASSWORD_CONFIRMATION_REQUIRED
        ? { ...error, message: i18n.global.t('lite.not-confirmed') }
        : error,
    )
    return fromPromise(Promise.resolve(response))
  })
})

// The session of the hour refused at the server while this device still counts it (authLink,
// `hourOver`): the question goes once more, with the long-lived sign-in. Once only.
const hourRanOutLink = onError(({ operation, forward }) => {
  const { hourOver, askedAgain } = operation.getContext()
  if (!hourOver || askedAgain) return
  operation.setContext({ askedAgain: true })
  return forward(operation)
})

const authLink = new ApolloLink((operation, forward) => {
  // Who is signed in as the question goes out: the session its answer belongs to. A member is
  // named by the pair -- the id alone is unique within one community only.
  const { gradidoID: member, communityUuid: community } = store
  // The session of the hour while it runs by this device's clock, and the server has not said
  // otherwise (`hourOver`, below); after it, the device's long-lived sign-in where it keeps the
  // member signed in ("Angemeldet bleiben", utils/liteToken.js); else the token that ran out,
  // which the server refuses (403.13, below).
  const withHour = hourRuns(store) && !operation.getContext().hourOver
  const token = withHour ? store.token : (readLiteToken(member) ?? store.token)
  operation.setContext({
    // the member the question goes out for, kept where it is asked again (passwordLink)
    sentFor: operation.getContext().sentFor ?? { member, community },
    headers: {
      // `anonymous`: the sign-in, a new account, a forgotten password -- asked as nobody: with
      // another member's token left on the device the server would judge the answer by their role
      Authorization:
        token && token.length > 0 && !operation.getContext().anonymous ? `Bearer ${token}` : '',
      clientTimezoneOffset: new Date().getTimezoneOffset(),
      // a question the member did not cause is no use of the long-lived sign-in (isAuthorized)
      ...(operation.getContext().renewSession === false ? { 'renew-session': 'false' } : {}),
    },
  })
  return forward(operation).map((response) => {
    if (response.errors && response.errors[0].message === REVOKED) {
      // The hour ran out at the server while this device still counted it: a question sent in its
      // last seconds that arrived after them. Where the device keeps the member signed in, nobody
      // is signed out -- the link outside asks again with the long-lived sign-in (hourRanOutLink).
      if (withHour && store.gradidoID === member && readLiteToken(member)) {
        operation.setContext({ hourOver: true })
        return response
      }
      response.errors[0].message = i18n.global.t('error.session-expired')
      store.logout(null)
      if (router.currentRoute.path !== '/login') router.push('/login')
      return response
    }
    // Every answer carries a fresh token, and taking it moves the idle logout ten minutes on.
    // A question the member did not cause -- the chat's beat, a list asked again because a
    // message arrived -- says `renewSession: false` and leaves the session clock where it was:
    // otherwise a tab left open would never be signed out.
    const context = operation.getContext()
    const newToken = context.response.headers.get('token')
    // ⛔ An answer renews the session it was asked in, and no other. A question may still be
    // under way when its session ends -- the member signs out, or somebody else signs in --, and
    // its answer carries a fresh token of the session that is over. So the token is taken while
    // the member who asked is the one in the store. The answer to a sign-in begins a session
    // and is taken whatever the store holds by then -- but the password window's
    // (`confirmsPassword`, PasswordConfirmation): it signs in again the member who asked, and
    // nobody who signed in since.
    const sameMember = store.gradidoID === member && store.communityUuid === community
    const signsIn = Boolean(response.data?.login) && !context.confirmsPassword
    const sameSession = sameMember || signsIn
    if (newToken && context.renewSession !== false && sameSession) {
      store.setToken(newToken)
    }
    return response
  })
})

export const apolloClient = new ApolloClient({
  link: ApolloLink.from([outdatedLink, passwordLink, hourRanOutLink, authLink, httpLink]),
  cache: new InMemoryCache({
    possibleTypes: {
      QueryLinkResult: ['TransactionLink', 'ContributionLink'],
    },
    typePolicies: APOLLO_TYPE_POLICIES,
  }),
})

provideApolloClient(apolloClient)

// Handed to the store, which cannot import this file - see apolloCache.js.
registerApolloCacheClear(() => apolloClient.clearStore())
