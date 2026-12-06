import { gdtBalanceOfUser } from '@/graphql/resolver/GdtResolver'

/**
 * The member's GDT sum, at GET /api/gdt-balance: the same as the GraphQL query `gdtBalance`. Null
 * where GDT is off, the GDT server could not be asked, or the member holds no address.
 */
export async function gdtBalance({ id }: { id: number }) {
  return { balanceGDT: await gdtBalanceOfUser(id) }
}
