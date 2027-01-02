import Elysia, { status } from 'elysia'
import * as v from 'valibot'
import { AuthError, Result, VoidResult } from '../errorTypes'
import {
  AccountSettingsResult,
  accountSettingsResultSchema,
  BalanceResult,
  balanceResultSchema,
  ChangePasswordBody,
  ChangePasswordResult,
  CommunityContributionsResult,
  CommunityFactsResult,
  CommunityStatisticsResult,
  ContributionFormResult,
  ContributionsInProgressResult,
  ContributionsParameter,
  CreationGroupChoiceResult,
  changePasswordBodySchema,
  changePasswordResultSchema,
  communityContributionsResultSchema,
  communityFactsResultSchema,
  communityStatisticsResultSchema,
  contributionFormResultSchema,
  contributionsInProgressResultSchema,
  contributionsParameterSchema,
  creationGroupChoiceResultSchema,
  GdtBalanceResult,
  gdtBalanceResultSchema,
  LoginBody,
  LoginResult,
  LogoutBody,
  loginBodySchema,
  loginResultSchema,
  logoutBodySchema,
  logoutResultSchema,
  MemberResult,
  memberResultSchema,
  OpenCreationsResult,
  OptInParameter,
  OwnContributionsResult,
  openCreationsResultSchema,
  optInParameterSchema,
  optInResultSchema,
  ownContributionsResultSchema,
  ProjectBrandingBannerParameter,
  ProjectBrandingBannerResult,
  projectBrandingBannerParameterSchema,
  projectBrandingBannerResultSchema,
  ReachableCommunitiesResult,
  reachableCommunitiesResultSchema,
  SupportTicketMessagesResult,
  SupportTicketParameter,
  SupportTicketsPage,
  SupportTicketsResult,
  supportTicketMessagesResultSchema,
  supportTicketParameterSchema,
  supportTicketsPageSchema,
  supportTicketsResultSchema,
  ThankYouCardSettingsBody,
  ThankYouCardSettingsResult,
  TimezoneParameter,
  TransactionListParameter,
  thankYouCardSettingsBodySchema,
  thankYouCardSettingsResultSchema,
  timezoneParameterSchema,
  transactionListParameterSchema,
  VersionResult,
  versionSchema,
} from '../schema/api.schema'
import {
  TransactionListResult,
  transactionListParameterWireSchema,
  transactionListResultSchema,
} from '../schema/toWire.schema'

/** Who the session token names, and with `renew` its successor; null where the check fails: a 401. */
type Check<Member> = (
  token: string | undefined,
  renewToken: boolean,
) => Promise<Result<{ member: Member; renewedToken?: string }, AuthError>>

type ApiCalls<Member> = {
  version: () => VersionResult
  /** The project's banner; null where there is none, or no such project: a 404. */
  projectBrandingBanner: (
    params: ProjectBrandingBannerParameter,
  ) => Promise<ProjectBrandingBannerResult | null>
  /** Whether the code of a mailed link still sets a password; refused with the text to show. */
  optIn: (params: OptInParameter) => Promise<VoidResult>
  /** The member signed in, and their session token; refused with the text to show. */
  login: (body: LoginBody) => Promise<Result<{ token: string; member: LoginResult }>>
  /**
   * The check of a route that needs `rights`, made once where the route is defined: it throws for
   * a right it cannot check. It passes a member whose role holds every right.
   */
  authGuard: (rights: string[]) => Check<Member>
  /** The member the token is of. */
  verifyLogin: (member: Member) => Promise<MemberResult>
  logout: (member: Member, body: LogoutBody) => Promise<void>
  /** The member's balance as it stands now. */
  balance: (member: Member) => Promise<BalanceResult>
  /** The member's GDT sum, asked of the GDT server. */
  gdtBalance: (member: Member) => Promise<GdtBalanceResult>
  /** A page of the member's own contributions, those a moderator asked back first. */
  ownContributions: (
    member: Member,
    query: ContributionsParameter,
  ) => Promise<OwnContributionsResult>
  /** A page of the community's contributions of the months it shows. */
  communityContributions: (
    member: Member,
    query: ContributionsParameter,
  ) => Promise<CommunityContributionsResult>
  contributionsInProgress: (member: Member) => Promise<ContributionsInProgressResult>
  openCreations: (member: Member, query: TimezoneParameter) => Promise<OpenCreationsResult>
  contributionForm: (member: Member, query: TimezoneParameter) => Promise<ContributionFormResult>
  creationGroupChoice: (member: Member) => Promise<CreationGroupChoiceResult>
  communityFacts: () => Promise<CommunityFactsResult>
  communityStatistics: () => Promise<CommunityStatisticsResult>
  /** The communities Gradido can be sent to, asked by members and guests alike. */
  reachableCommunities: () => Promise<ReachableCommunitiesResult>
  /** The address, its change under way and the changes of the user name left. */
  accountSettings: (member: Member) => Promise<AccountSettingsResult>
  supportTickets: (member: Member, query: SupportTicketsPage) => Promise<SupportTicketsResult>
  supportTicketMessages: (
    member: Member,
    params: SupportTicketParameter,
  ) => Promise<SupportTicketMessagesResult>
  /**
   * A page of the member's booking list, with their balance and link counts, as the schema takes
   * it: the route's response check turns it into the wire form.
   */
  listTransactions: (
    member: Member,
    query: TransactionListParameter,
  ) => Promise<v.InferInput<typeof transactionListResultSchema>>
  /** A new password; refused with the text to show where the one in force is not given. */
  changePassword: (
    member: Member,
    body: ChangePasswordBody,
  ) => Promise<Result<ChangePasswordResult>>
  /** Changes what is given of the thank-you card's settings; refused with the text to show. */
  saveThankYouCardSettings: (
    member: Member,
    body: ThankYouCardSettingsBody,
  ) => Promise<Result<ThankYouCardSettingsResult>>
}

// what the wallet only reads, asked again and again: never kept by the browser or on the way
function noStore(set: { headers: Record<string, unknown> }) {
  set.headers['cache-control'] = 'no-store'
}

// `Member` is what `authGuard` passes to the routes: the wallet's type of the routes does not need it
export function apiRoutes<Member>(call: ApiCalls<Member>) {
  return (
    new Elysia({ prefix: '/api' })
      // public routes
      // Build version — lets a backend-only deploy be verified from outside (the frontend/
      // admin bundle hashes only track their own builds). Public, read-only, no secrets.
      .get('/version', () => call.version(), { response: versionSchema })
      // The banner of a project, for the sign-in and registration pages: public, no token read.
      .get(
        '/project-branding-banner/:alias',
        async ({ params }) =>
          (await call.projectBrandingBanner(params)) ?? status(404, 'Not Found'),
        {
          params: projectBrandingBannerParameterSchema,
          response: { 200: projectBrandingBannerResultSchema, 404: v.string() },
        },
      )
      // The link of a mail to set a password, asked before its form is shown: public.
      .get(
        '/opt-in/:code',
        async ({ params, set }) => {
          noStore(set)
          const checked = await call.optIn(params)
          return checked.success ? { valid: true as const } : status(404, checked.error.message)
        },
        {
          params: optInParameterSchema,
          response: { 200: optInResultSchema, 404: v.string() },
        },
      )
      // The communities Gradido can be sent to: public, as the GraphQL query (an inalienable
      // right): the redeem page asks it of a guest who has an account elsewhere.
      .get(
        '/reachable-communities',
        ({ set }) => {
          noStore(set)
          return call.reachableCommunities()
        },
        { response: reachableCommunitiesResultSchema },
      )
      // The sign-in: public, the answer carries the session token in the `token` header.
      .post(
        '/login',
        async ({ body, set }) => {
          noStore(set)
          const signedIn = await call.login(body)
          if (!signedIn.success) {
            return status(400, signedIn.error.message)
          }
          set.headers.token = signedIn.value.token
          return signedIn.value.member
        },
        {
          body: loginBodySchema,
          response: { 200: loginResultSchema, 400: v.string() },
        },
      )
      // The rights of a route, as `@Authorized([...])` gives them to a resolver: `{ rights: [...] }`.
      // As isAuthorized, the answer carries the token's successor in the `token` header. A route
      // the wallet asks on its own opts out with `{ rights: { rights: [...], renew: false } }`:
      // else an open tab keeps the session alive.
      .macro({
        rights: (options: string[] | { rights: string[] }) => {
          const { rights } = Array.isArray(options) ? { rights: options } : options

          const check = call.authGuard(rights)
          return {
            async resolve({ request, set }) {
              const passed = await check(
                request.headers.get('authorization')?.replace(/^Bearer /, ''),
                request.method === 'POST', // token refresh only on post requests, TODO: check if PUT and/or DELETE should join the club
              )
              if (!passed.success) {
                const { code, response } = passed.error.status
                return status(code, response)
              }
              if (passed.value?.renewedToken) {
                set.headers.token = passed.value?.renewedToken
              }
              return { member: passed.value?.member }
            },
          }
        },
      })
      // The member the token is of. A POST: the answer carries the token's successor.
      .post(
        '/verify-login',
        ({ member, set }) => {
          noStore(set)
          return call.verifyLogin(member)
        },
        {
          rights: ['VERIFY_LOGIN'],
          response: { 200: memberResultSchema, 401: v.string() },
        },
      )
      .post(
        '/logout',
        async ({ member, body, set }) => {
          noStore(set)
          await call.logout(member, body)
          return { signedOut: true as const }
        },
        {
          rights: ['LOGOUT'],
          body: logoutBodySchema,
          response: { 200: logoutResultSchema, 401: v.string() },
        },
      )
      // The member's balance, cheap enough to be asked for often: the token is checked, not
      // renewed. No GraphQL, no GDT, no counts.
      .get(
        '/balance',
        ({ member, set }) => {
          set.headers['cache-control'] = 'no-store'
          return call.balance(member)
        },
        {
          rights: { rights: ['BALANCE'] },
          response: { 200: balanceResultSchema, 401: v.string() },
        },
      )
      // The member's GDT sum, beside the balance on the pages that show both accounts: the token
      // is checked, not renewed.
      .get(
        '/gdt-balance',
        ({ member, set }) => {
          set.headers['cache-control'] = 'no-store'
          return call.gdtBalance(member)
        },
        {
          rights: { rights: ['GDT_BALANCE'] },
          response: { 200: gdtBalanceResultSchema, 401: v.string() },
        },
      )
      // The pages "Schöpfen" and "Support" read: every GET, so the token is checked, not renewed.
      .get(
        '/contributions/own',
        ({ member, query, set }) => {
          noStore(set)
          return call.ownContributions(member, query)
        },
        {
          rights: ['LIST_CONTRIBUTIONS', 'LIST_CREATION_GROUPS'],
          query: contributionsParameterSchema,
          response: { 200: ownContributionsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/contributions/community',
        ({ member, query, set }) => {
          noStore(set)
          return call.communityContributions(member, query)
        },
        {
          rights: ['LIST_ALL_CONTRIBUTIONS', 'LIST_CREATION_GROUPS'],
          query: contributionsParameterSchema,
          response: { 200: communityContributionsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/contributions/in-progress-count',
        ({ member, set }) => {
          noStore(set)
          return call.contributionsInProgress(member)
        },
        {
          rights: ['LIST_CONTRIBUTIONS'],
          response: { 200: contributionsInProgressResultSchema, 401: v.string() },
        },
      )
      .get(
        '/open-creations',
        ({ member, query, set }) => {
          noStore(set)
          return call.openCreations(member, query)
        },
        {
          rights: ['OPEN_CREATIONS'],
          query: timezoneParameterSchema,
          response: { 200: openCreationsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/contribution-form',
        ({ member, query, set }) => {
          noStore(set)
          return call.contributionForm(member, query)
        },
        {
          rights: ['OPEN_CREATIONS', 'LIST_CREATION_GROUPS', 'MANAGE_OWN_CREATION_GROUPS'],
          query: timezoneParameterSchema,
          response: { 200: contributionFormResultSchema, 401: v.string() },
        },
      )
      .get(
        '/creation-group-choice',
        ({ member, set }) => {
          noStore(set)
          return call.creationGroupChoice(member)
        },
        {
          rights: ['LIST_CREATION_GROUPS', 'MANAGE_OWN_CREATION_GROUPS'],
          response: { 200: creationGroupChoiceResultSchema, 401: v.string() },
        },
      )
      .get(
        '/community-facts',
        ({ set }) => {
          noStore(set)
          return call.communityFacts()
        },
        {
          rights: ['LIST_CREATION_GROUPS', 'SEARCH_ADMIN_USERS'],
          response: { 200: communityFactsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/community-statistics',
        ({ set }) => {
          noStore(set)
          return call.communityStatistics()
        },
        {
          rights: ['COMMUNITY_STATISTICS'],
          response: { 200: communityStatisticsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/account-settings',
        ({ member, set }) => {
          noStore(set)
          return call.accountSettings(member)
        },
        {
          rights: ['UPDATE_USER_INFOS', 'MANAGE_OWN_EMAIL'],
          response: { 200: accountSettingsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/support-tickets',
        ({ member, query, set }) => {
          noStore(set)
          return call.supportTickets(member, query)
        },
        {
          rights: ['USE_SUPPORT_TICKETS'],
          query: supportTicketsPageSchema,
          response: { 200: supportTicketsResultSchema, 401: v.string() },
        },
      )
      .get(
        '/support-tickets/:id/messages',
        ({ member, params, set }) => {
          noStore(set)
          return call.supportTicketMessages(member, params)
        },
        {
          rights: ['USE_SUPPORT_TICKETS'],
          params: supportTicketParameterSchema,
          response: { 200: supportTicketMessagesResultSchema, 401: v.string() },
        },
      )
      // The booking list ("Transaktionen"): every GET, so the token is checked, not renewed.
      .get(
        '/transactions',
        ({ member, query, set }) => {
          noStore(set)
          // Elysia types the answer as the schema's output; its response check makes it that
          return call.listTransactions(
            member,
            v.parse(transactionListParameterSchema, query),
          ) as Promise<TransactionListResult>
        },
        {
          rights: ['TRANSACTION_LIST'],
          query: transactionListParameterWireSchema,
          response: { 200: transactionListResultSchema, 401: v.string() },
        },
      )
      // A POST: the answer carries the token's successor. Not on the device's long-lived sign-in
      // (START_LITE_SESSION is no right of it): the wallet asks for the password first.
      .post(
        '/password',
        async ({ member, body, set }) => {
          noStore(set)
          const changed = await call.changePassword(member, body)
          return changed.success ? changed.value : status(400, changed.error.message)
        },
        {
          rights: ['UPDATE_USER_INFOS', 'START_LITE_SESSION'],
          body: changePasswordBodySchema,
          response: { 200: changePasswordResultSchema, 400: v.string(), 401: v.string() },
        },
      )
      .post(
        '/thank-you-card/settings',
        async ({ member, body, set }) => {
          noStore(set)
          const saved = await call.saveThankYouCardSettings(member, body)
          return saved.success ? saved.value : status(400, saved.error.message)
        },
        {
          rights: ['MANAGE_OWN_THANK_YOU_CARD'],
          body: thankYouCardSettingsBodySchema,
          response: { 200: thankYouCardSettingsResultSchema, 400: v.string(), 401: v.string() },
        },
      )
  )
}
export type ApiRoutes = ReturnType<typeof apiRoutes>
