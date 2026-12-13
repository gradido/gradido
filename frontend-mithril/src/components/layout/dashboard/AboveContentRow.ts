import m from 'mithril'
import { BalanceResult, GdtBalanceResult, gdtBalanceResultSchema } from 'shared/browser'
import { maybePrependLink } from '@/components/ui/viewHelper'
import { balance, Resource } from '@/data/Resource'
import { restClient, restRequest } from '@/rest/client'
import { BalanceCard } from './BalanceCard'
import { CommunityMember } from './CommunityMember'
import { GDDBalanceValue } from './GDDBalanceValue'
import { GDTBalanceValue } from './GDTBalanceValue'

/**
 * The accounts over the four pages where a member checks the balance: the account of the page
 * in full colour, the other dimmed and a link to its page. Nothing over any other page.
 */
export class AboveContentRow implements m.ClassComponent<{ section: string }> {
  #gdtResource: Resource<GdtBalanceResult>

  constructor() {
    /** The member's GDT sum: only over the pages that show the GDT account. */
    this.#gdtResource = new Resource(
      () =>
        restRequest(
          (headers) => restClient.api['gdt-balance'].get({ headers }),
          gdtBalanceResultSchema,
        ),
      { updatableInLiteMode: false },
    )
  }

  #viewGdd(active: boolean, badgeShow: boolean, href?: string, cssClasses = '.col-lg-6.col-12') {
    return m(
      cssClasses,
      maybePrependLink(
        href,
        m(
          BalanceCard<BalanceResult>,
          { currency: 'GDD', active, badgeShow, resource: balance },
          m(GDDBalanceValue, { balance }),
        ),
      ),
    )
  }
  #viewGdt(active: boolean, badgeShow: boolean, href?: string, cssClasses = '.col-lg-6.col-12') {
    return m(
      cssClasses,
      maybePrependLink(
        href,
        m(
          BalanceCard<GdtBalanceResult>,
          {
            currency: 'GDT',
            active,
            badgeShow,
            resource: this.#gdtResource,
          },
          m(GDTBalanceValue, { balance: this.#gdtResource }),
        ),
      ),
    )
  }

  view({ attrs: { section } }: m.Vnode<{ section: string }>) {
    if (section === 'overview') {
      return m('.row', [
        this.#viewGdd(true, false, '/transactions', '.col-lg-5.col-12'),
        m('.col-lg-7.col-12', m('.h-100.d-flex.flex-column', m(CommunityMember))),
      ])
    }
    const badgeShow = ['transactions', 'gdt'].includes(section)
    const gdtRoute = section === 'gdt'
    const transactionsRoute = ['transactions', 'send'].includes(section)
    return m('.row', [
      this.#viewGdd(!gdtRoute, badgeShow, !transactionsRoute ? '/transactions' : undefined),
      this.#viewGdt(gdtRoute, badgeShow, !gdtRoute ? '/gdt' : undefined),
    ])
  }
}
