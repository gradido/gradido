import { ensureUrlEndsWithSlash } from 'core'
import { User as DbUser } from 'database'
import { getLogger } from 'log4js'
import { createGmsHandshakeJWTToken, verifyAuthToken } from '@/apis/gms/GmsClient'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { GmsUserAuthenticationResult } from '@/graphql/model/GmsUserAuthenticationResult'

const logger = getLogger(
  `${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.util.authenticateGmsUserPlayground`,
)

export async function authenticateGmsUserPlayground(
  apiKey: string,
  dbUser: Pick<DbUser, 'gradidoID'>,
): Promise<GmsUserAuthenticationResult> {
  const result = new GmsUserAuthenticationResult()
  const dashboardUrl = ensureUrlEndsWithSlash(CONFIG.GMS_DASHBOARD_URL)

  result.url = dashboardUrl.concat(CONFIG.GMS_USER_SEARCH_FRONTEND_ROUTE)
  const token = createGmsHandshakeJWTToken(dbUser.gradidoID)
  result.token = await verifyAuthToken(apiKey, token)
  // Never the key itself: whoever reads it here could ask the GMS as this member.
  logger.info('member key received for', result.url)
  return result
}
