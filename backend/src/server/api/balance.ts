import { usersRepro } from 'database'

/**
 * The member's balance as it stands now, at GET /api/balance: the same figure as `balance` of
 * the GraphQL query `balance` (BalanceResolver), so the wallet can ask for it often.
 */
export async function balance({ id }: { id: number }) {
  const { balance } = await usersRepro().balanceAt(id, new Date())
  return { balance: balance.toString() }
}
