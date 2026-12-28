// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive, shallowRef } from 'vue'
import { createI18n } from 'vue-i18n'
import de from '@/locales/de.json'
import { MemberMatching } from './MemberMatching'

const route = vi.hoisted(() => ({ current: null }))
vi.mock('vue-router', () => ({ useRoute: () => route.current }))
vi.mock('@/pages/MatchingMap', () => ({
  MatchingMap: { name: 'MatchingMap', props: ['viewed'], template: '<div class="map-stub" />' },
}))
// One answer per member asked for, for the test to fill in.
const opened = vi.hoisted(() => ({ calls: [] }))
vi.mock('@/composables/useMemberMatching', () => ({
  useMemberMatching: (whose) => {
    const call = { whose, viewed: shallowRef(null), refused: shallowRef(false) }
    opened.calls.push(call)
    return call
  },
}))

const i18n = createI18n({ legacy: false, locale: 'de', messages: { de } })
const map = (wrapper) => wrapper.findComponent({ name: 'MatchingMap' })
const open = () => mount(MemberMatching, { global: { plugins: [i18n] } })

beforeEach(() => {
  opened.calls.length = 0
  route.current = reactive({ params: { gradidoID: 'carla-id' } })
})

describe('MemberMatching', () => {
  it('shows the map once the matching of the member is there, and not before', async () => {
    const wrapper = open()
    expect(opened.calls[0].whose).toEqual({ gradidoID: 'carla-id' })
    expect(map(wrapper).exists()).toBe(false)

    const carla = { alias: 'carla' }
    opened.calls[0].viewed.value = carla
    await nextTick()
    expect(map(wrapper).props('viewed')).toBe(carla)
  })

  // A map without `viewed` would be the one of the member signed in.
  it('shows no map where the matching does not come, and says so', async () => {
    const wrapper = open()
    opened.calls[0].refused.value = true
    await nextTick()

    expect(map(wrapper).exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Das Matching dieses Mitglieds lässt sich gerade nicht anzeigen.',
    )
  })

  it('opens by the number of a support request', () => {
    route.current = reactive({ params: { supportTicketId: '24' } })
    open()
    expect(opened.calls[0].whose).toEqual({ supportTicketId: 24 })
  })

  it('starts anew where the address names another member', async () => {
    const wrapper = open()
    opened.calls[0].viewed.value = { alias: 'carla' }
    await nextTick()

    route.current.params.gradidoID = 'bob-id'
    await nextTick()
    expect(opened.calls.map(({ whose }) => whose)).toEqual([
      { gradidoID: 'carla-id' },
      { gradidoID: 'bob-id' },
    ])
    expect(map(wrapper).exists()).toBe(false)
  })
})
