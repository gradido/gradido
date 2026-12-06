import { apiRoutes as apiRoutesConstruct } from 'shared'
import { authGuard } from './authGuard'
import { balance } from './balance'
import { gdtBalance } from './gdtBalance'
import { projectBrandingBanner } from './projectBranding'
import { version } from './version'

export const apiRoutes = apiRoutesConstruct({
  version,
  projectBrandingBanner,
  authGuard,
  balance,
  gdtBalance,
})
