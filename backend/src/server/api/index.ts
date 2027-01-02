import { usersRepro } from 'database'
import { apiRoutes as apiRoutesConstruct } from 'shared'
import { checkOptInCode } from '@/graphql/resolver/UserResolver'
import { getOpenCreations } from '@/graphql/resolver/util/creations'
import { accountSettings } from './accountSettings'
import { authGuard } from './authGuard'
import { balance } from './balance'
import { communityFacts, reachableCommunities } from './community'
import { communityContributions, contributionsInProgress, ownContributions } from './contributions'
import { contributionForm, creationGroupChoice } from './creations'
import { gdtBalance } from './gdtBalance'
import { login, logout, verifyLogin } from './login'
import { changePassword } from './password'
import { projectBrandingBanner } from './projectBranding'
import { supportTicketMessages, supportTickets } from './supportTickets'
import { saveThankYouCardSettings } from './thankYouCardSettings'
import { listTransactions } from './transactions'
import { version } from './version'

export const apiRoutes = apiRoutesConstruct({
  version,
  projectBrandingBanner,
  optIn: ({ code }) => checkOptInCode(code),
  login,
  authGuard,
  verifyLogin,
  logout,
  balance,
  gdtBalance,
  ownContributions,
  communityContributions,
  contributionsInProgress,
  openCreations: ({ id }, { timezoneOffset }) => getOpenCreations(id, timezoneOffset),
  contributionForm,
  creationGroupChoice,
  communityFacts,
  communityStatistics: async () => ({ totalUsers: await usersRepro().countUsers() }),
  reachableCommunities,
  accountSettings,
  supportTickets,
  supportTicketMessages,
  listTransactions,
  changePassword,
  saveThankYouCardSettings,
})
