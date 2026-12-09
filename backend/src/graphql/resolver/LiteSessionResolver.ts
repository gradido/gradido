// AI-GENERATED — not an architecture reference
import { dbStartLiteSession } from 'database'
import { Authorized, Ctx, Mutation, Resolver } from 'type-graphql'
import { liteSessionUsedSince, liteTokenHash, newLiteToken } from '@/auth/LiteSession'
import { RIGHTS } from '@/auth/RIGHTS'
import { Context, getUser } from '@/server/context'

export async function startLiteSession(context: Context): Promise<string> {
  if (!context.role?.hasRight(RIGHTS.START_LITE_SESSION)) {
    throw new Error("Current user hasn't the correct Right")
  }
  const token = newLiteToken()
  // the answer carries the token: it stays out of the request log (plugins.ts)
  context.requestBudget.liteTokensServed += 1
  await dbStartLiteSession(
    getUser(context).id,
    liteTokenHash(token),
    liteSessionUsedSince(new Date()),
  )
  return token
}

@Resolver()
export class LiteSessionResolver {
  /**
   * "Angemeldet bleiben" (Bernd 04.12.2026): the long-lived sign-in of the device the member has
   * just signed in on with their password, as its token. The wallet keeps it beside the session of
   * the hour and goes on with it when that one runs out (LiteSession.ts, LITE_RIGHTS). Only a
   * session of the usual kind starts one: START_LITE_SESSION is not on LITE_RIGHTS.
   */
  @Authorized([RIGHTS.START_LITE_SESSION])
  @Mutation(() => String)
  async startLiteSession(@Ctx() context: Context): Promise<string> {
    return startLiteSession(context)
  }
}
