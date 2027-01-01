import m from 'mithril'
import { DEFAULT_PAGINATION_PAGE_SIZE } from 'shared/browser'
import { GdtRow } from '@/components/transactions/GdtRow'
import { Pagination } from '@/components/ui/Pagination'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { Resource } from '@/data/Resource'
import { request } from '@/graphql/client'
import { listGDTEntries } from '@/graphql/gdt'
import { locale, t } from '@/i18n'
import { type GdtList, gdtListSchema } from '@/schema'

/** The member's GDT entries, a page at a time; where there are none, the way to the funding. */
export class Gdt implements m.ClassComponent {
  #list = new Resource((variables: { currentPage: number; pageSize: number }) =>
    request(listGDTEntries, variables, gdtListSchema),
  )
  #page = 1

  #toPage(page: number) {
    this.#page = page
    window.scrollTo(0, 0)
  }

  view() {
    this.#list.ensureLoaded({ currentPage: this.#page, pageSize: DEFAULT_PAGINATION_PAGE_SIZE })
    return m(
      '.transactions',
      m(Placeholder<GdtList>, {
        type: PlaceholderType.Row,
        waitFor: this.#list,
        content: ({ listGDTEntries: list }) =>
          m(
            '.gdt-transaction-list',
            m(
              '.list-group',
              list.count === 0
                ? m(
                    '.text-center',
                    t('gdt.no-transactions'),
                    ' ',
                    m('hr'),
                    m(
                      'a.btn.btn-md.btn-secondary.gdt-funding',
                      {
                        href: `https://gradido.net/${locale}/memberships/`,
                        role: 'button',
                        target: '_blank',
                      },
                      t('gdt.funding'),
                    ),
                  )
                : list.gdtEntries.map((entry) => m(GdtRow, { key: entry.id, entry })),
            ),
            m(Pagination, {
              page: this.#page,
              pages: Math.ceil(list.count / DEFAULT_PAGINATION_PAGE_SIZE),
              onpage: (page: number) => this.#toPage(page),
            }),
          ),
      }),
    )
  }
}
