import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import { contributionImage } from '@/graphql/contributions.graphql'
import { ContributionListItem } from './ContributionListItem'
import { BRow, BCol, BCollapse, BButton, BForm, BTextArea, BFormTextarea } from 'bootstrap-vue-next'
import { VariantIcon } from '@/components/VariantIcon'

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  messages: {
    en: {
      short: 'Short format date',
      contribution: {
        deleted: 'Deleted contribution',
        delete: 'Delete contribution',
        confirmed: 'Confirmed contribution',
      },
      form: {
        reply: 'Reply',
        memo: 'Memo',
      },
      edit: 'Edit',
      delete: 'Delete',
      Chat: 'Chat',
    },
  },
  datetimeFormats: {
    en: {
      short: {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      },
    },
  },
})

vi.mock('@/store/useWalletStore', () => ({ useWalletStore: () => ({ username: 'bibi' }) }))

vi.mock('@vue/apollo-composable', () => ({
  useApolloClient: vi.fn(() => ({ client: { query: vi.fn() } })),
  useQuery: vi.fn(),
  useLazyQuery: vi.fn(() => ({
    onResult: vi.fn(),
    onError: vi.fn(),
    load: vi.fn(),
    refetch: vi.fn(),
  })),
  useMutation: vi.fn(() => ({
    mutate: vi.fn(),
    onDone: vi.fn(),
    onError: vi.fn(),
  })),
}))

vi.mock('@/composables/useToast', () => ({
  useAppToast: vi.fn(() => ({
    addToast: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
  })),
}))

describe('ContributionListItem', () => {
  let wrapper

  const mocks = {
    $filters: {
      GDD: vi.fn((val) => val),
    },
    $t: vi.fn((key) => key),
    $d: (date, format) => date.toISOString(),
  }

  const propsData = {
    contributionId: 42,
    contributionStatus: 'PENDING',
    messagesCount: 2,
    id: 1,
    createdAt: '26/07/2022',
    contributionDate: '07/06/2022',
    memo: 'Ich habe 10 Stunden die Elbwiesen von Müll befreit.',
    amount: '200',
  }

  const mountWrapper = (props = {}) => {
    return mount(ContributionListItem, {
      global: {
        plugins: [i18n],
        mocks,
        stubs: [
          'BiPencil',
          'BiTrash',
          'BiChatDots',
          'BAvatar',
          'VariantIcon',
          'BButton',
          'IBiArrowDownCircle',
          'IBiArrowUpCircle',
          'BiArrowUpShort',
          'ContributionMessagesListItem',
        ],
        components: {
          BRow,
          BCol,
          BCollapse,
          BButton,
          BForm,
          BTextArea,
          BFormTextarea,
        },
      },
      props: { ...propsData, ...props },
    })
  }

  // ⚠️ This list had NO group coverage at all, while the near-identical community list next
  // to it has exactly these two cases. The gap matters because ContributionList wires this
  // item with v-bind="item", so the prop name has to match the GraphQL selection name
  // character for character: if one of them were renamed and the other were not, every
  // contribution here would silently fall back to "(no group)" and every other test in this
  // file would still pass. These two are what makes that visible.
  describe('what the member filed', () => {
    const filed = (props) => mountWrapper(props).findComponent({ name: 'FiledWords' })
    const image = { imageUuid: 'picture-1', width: 800, height: 600 }
    const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'

    it('shows the words, the link to files as a card, and the picture', () => {
      const words = filed({ fileLink: LINK, image })
      expect(words.text()).toContain(propsData.memo)
      expect(words.text()).not.toContain('https://')
      expect(words.findComponent({ name: 'ChatFileCard' }).props('href')).toBe(LINK)
      expect(words.findComponent({ name: 'MessagePicture' }).props()).toMatchObject({
        image,
        query: contributionImage,
        name: 'bibi',
        at: propsData.createdAt,
        caption: propsData.memo,
      })
    })

    it('shows the words alone where nothing is attached', () => {
      const words = filed({})
      expect(words.findComponent({ name: 'ChatFileCard' }).exists()).toBe(false)
      expect(words.findComponent({ name: 'MessagePicture' }).exists()).toBe(false)
    })

    it('hands what is attached to the form that changes the contribution', async () => {
      const wrapper = mountWrapper({ fileLink: LINK, image })
      await wrapper.find('div.test-edit-contribution').trigger('click')
      expect(wrapper.emitted('update-contribution-form')[0][0]).toMatchObject({
        fileLink: LINK,
        image,
      })
    })
  })

  describe('the contribution group', () => {
    it('shows the group name, without the tag', () => {
      const wrapper = mountWrapper({ creationGroups: [{ tag: 'choir', name: 'Choir' }] })

      expect(wrapper.text()).toContain('Choir')
      expect(wrapper.text()).not.toContain('#choir')
    })

    // $t is mocked to return the key here, so this pins the key itself -- which is the
    // useful half: a renamed locale key with an unrenamed call site renders raw.
    it('says "no group" when the contribution belongs to none', () => {
      expect(mountWrapper({ creationGroups: [] }).text()).toContain(
        'contribution.creationGroup.none',
      )
    })
  })

  // Between 768 and 1024 px (lg starts at 1025 px in this wallet) the column kept the phone's
  // nine twelfths without the phone's offset: with the symbol and the arrow that left nothing
  // for the text. The column is found by what it shows, not by the classes under test.
  describe('the amount column', () => {
    it('takes a quarter of the row from md on and keeps the width and offset of the phone', () => {
      const amount = mountWrapper()
        .findAll('div.fw-bold')
        .find((div) => div.text() === '200')

      expect([...amount.element.parentElement.classList]).toEqual(
        expect.arrayContaining(['col-9', 'col-md-3', 'col-lg-3', 'offset-3', 'offset-md-0']),
      )
    })
  })

  // On a phone the columns for delete and edit were a quarter wide, with an end margin on top:
  // a longer word started at the left and ran out to the right (31 px in Russian). Three equal
  // columns now, icon and word centred in each. The row is found by the delete field in it.
  describe('the row with delete, edit and chat', () => {
    const fieldsOf = (item) => {
      const row = item.find('div.test-delete-contribution').element.parentElement.parentElement
      return [...row.children].map((column) => ({
        column: [...column.classList],
        field: [...column.firstElementChild.classList],
      }))
    }

    it('is three columns of the same width', () => {
      const fields = fieldsOf(mountWrapper())

      expect(fields).toHaveLength(3)
      for (const { column } of fields) {
        expect(column).toContain('col-4')
        expect(column.filter((name) => name.startsWith('col') || name === 'me-auto')).toEqual([
          'col-4',
        ])
      }
    })

    it('centres icon and word in each field, without a margin at its end', () => {
      const fields = fieldsOf(mountWrapper())

      expect(fields[0].field).toContain('test-delete-contribution')
      expect(fields[1].field).toContain('test-edit-contribution')
      for (const { field } of fields) {
        expect(field).not.toContain('me-3')
        expect(field).toEqual(
          expect.arrayContaining(['pointer', 'd-flex', 'flex-column', 'align-items-center']),
        )
      }
    })
  })

  describe('mount', () => {
    beforeEach(() => {
      vi.clearAllMocks()
      wrapper = mountWrapper()
    })

    it('has a DIV .contribution-list-item', () => {
      expect(wrapper.find('div.contribution-list-item').exists()).toBe(true)
    })

    describe('contribution icon', () => {
      it('is bell-fill by default', () => {
        expect(wrapper.vm.icon).toBe('bell-fill')
      })

      it('is x-circle when contributionStatus is DELETED', async () => {
        await wrapper.setProps({ contributionStatus: 'DELETED' })
        expect(wrapper.vm.icon).toBe('trash')
      })

      it('is check when contributionStatus is CONFIRMED', async () => {
        await wrapper.setProps({ contributionStatus: 'CONFIRMED' })
        expect(wrapper.vm.icon).toBe('check')
      })
    })

    describe('contribution variant', () => {
      it('is primary by default', () => {
        expect(wrapper.vm.variant).toBe('primary')
      })

      it('is danger when contributionStatus is DELETED', async () => {
        await wrapper.setProps({ contributionStatus: 'DELETED' })
        expect(wrapper.vm.variant).toBe('danger')
      })

      it('is success at when contributionStatus is CONFIRMED', async () => {
        await wrapper.setProps({ contributionStatus: 'CONFIRMED' })
        expect(wrapper.vm.variant).toBe('success')
      })

      it('is warning at when contributionStatus is IN_PROGRESS', async () => {
        await wrapper.setProps({ contributionStatus: 'IN_PROGRESS' })
        expect(wrapper.vm.variant).toBe('205')
      })
    })

    describe('delete contribution', () => {
      describe('edit contribution', () => {
        beforeEach(() => {
          wrapper.find('div.test-edit-contribution').trigger('click')
        })

        it('emits update contribution form', () => {
          expect(wrapper.emitted('update-contribution-form')).toEqual([
            [
              {
                id: 1,
                contributionDate: '07/06/2022',
                memo: 'Ich habe 10 Stunden die Elbwiesen von Müll befreit.',
                amount: '200',
                creationGroups: [],
                fileLink: null,
                image: null,
              },
            ],
          ])
        })
      })

      describe('confirm deletion', () => {
        beforeEach(() => {
          vi.spyOn(window, 'confirm').mockImplementation(() => true)
          wrapper.find('div.test-delete-contribution').trigger('click')
        })

        it('emits delete contribution', () => {
          expect(wrapper.emitted('contribution-changed')).toBeTruthy()
        })
      })

      describe('cancel deletion', () => {
        beforeEach(async () => {
          vi.spyOn(window, 'confirm').mockImplementation(() => false)
          await wrapper.find('div.test-delete-contribution').trigger('click')
        })

        it('does not emit delete contribution', () => {
          expect(wrapper.emitted('delete-contribution')).toBeFalsy()
        })
      })
    })

    describe('updateStatus', () => {
      it('updates status of a contribution', async () => {
        wrapper.vm.contributionStatus = 'IN_PROGRESS'

        wrapper.vm.addContributionMessage({})

        expect(wrapper.vm.localStatus).toBe('PENDING')
      })
    })
  })
})
