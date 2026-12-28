// AI-GENERATED — not an architecture reference
// The map with another member's matching in it (`viewed`): what it takes from them, what stays the
// viewer's, and that nothing goes out from it. The map itself is MatchingMap.spec.js's.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive, ref } from 'vue'
import { createI18n } from 'vue-i18n'
import { walletStore } from '@test/walletStore'
import de from '@/locales/de.json'
import { MatchingMap } from './MatchingMap'

// No WebGL here, so no map is drawn: the list shows the same search.
HTMLCanvasElement.prototype.getContext = () => null

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
const route = vi.hoisted(() => ({ current: null }))
vi.mock('vue-router', () => ({ useRouter: () => router, useRoute: () => route.current }))

const apollo = vi.hoisted(() => ({ asked: [], mutate: vi.fn(), query: vi.fn() }))
vi.mock('@vue/apollo-composable', async () => {
  const { unref } = await vi.importActual('vue')
  return {
    // Only a query that is switched on asks the server.
    useQuery: (document, _variables, options) => {
      if (unref(options?.enabled) !== false) {
        apollo.asked.push(document)
      }
      return { onResult: vi.fn(), onError: vi.fn() }
    },
    useMutation: () => ({ mutate: apollo.mutate }),
    useApolloClient: () => ({ client: { query: apollo.query } }),
  }
})

const search = vi.hoisted(() => ({ load: vi.fn(), profile: vi.fn(), access: [] }))
const matches = ref([])
vi.mock('@/composables/useMatches', async () => ({
  ...(await vi.importActual('@/composables/useMatches')),
  useMatches: (access) => {
    search.access.push(access)
    return {
      matches,
      presence: ref([]),
      sentenceTotals: ref({}),
      askingAnew: ref(false),
      loading: ref(false),
      error: ref(null),
      load: search.load,
      suggest: vi.fn(),
      profile: search.profile,
    }
  },
}))
vi.mock('@/composables/useGmsBase', () => ({ useGmsBase: () => ({ gmsBase: vi.fn() }) }))
vi.mock('@/composables/useToast', () => ({ useAppToast: () => ({ toastError: vi.fn() }) }))
vi.mock('@/utils/reverseGeocode', () => ({ reverseName: vi.fn(async () => '') }))

const i18n = createI18n({ legacy: false, locale: 'de', messages: { de } })

const ADMIN = 'an-admin'
const KEY = `pref.gms.map.${ADMIN}.`
const seed = (name, value) => window.localStorage.setItem(`${KEY}${name}`, JSON.stringify(value))
const stored = (name) => JSON.parse(window.localStorage.getItem(`${KEY}${name}`))

const CARLAS_PLACE = { lat: 49.28, lng: 9.69 }
const entry = (uuid, more = {}) => ({
  uuid,
  matchingType: 'offer',
  summary: 'Cello',
  remote: false,
  active: true,
  keyed: true,
  exactSentence: false,
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...more,
})
const access = vi.fn()
const carla = (more = {}) => ({
  alias: 'carla',
  entries: [entry('a'), entry('b', { active: false })],
  position: CARLAS_PLACE,
  precision: 'ungefaehr',
  access,
  ...more,
})

const MatchQueryStub = defineComponent({
  name: 'MatchQuery',
  props: { entries: Array, selection: Object, suggest: Function },
  emits: ['update:selection'],
  setup:
    (_, { slots }) =>
    () =>
      h('div', slots.below?.()),
})

let wrapper
const look = async (viewed = carla()) => {
  wrapper = mount(MatchingMap, {
    props: { viewed },
    global: {
      // An administrator who is not on the map themselves.
      plugins: [walletStore({ gradidoID: ADMIN, gmsAllowed: false }), i18n],
      stubs: { MatchQuery: MatchQueryStub, MatchProfile: true, MatchList: true, BModal: true },
    },
  })
  await flushPromises()
  return wrapper
}
const list = () => wrapper.findComponent({ name: 'MatchList' })
const query = () => wrapper.findComponent({ name: 'MatchQuery' })
const choose = async (selection) => {
  query().vm.$emit('update:selection', selection)
  await flushPromises()
}

beforeEach(() => {
  window.localStorage.clear()
  seed('mode', 'liste')
  route.current = reactive({ query: {} })
  vi.clearAllMocks()
  apollo.asked.length = 0
  search.access.length = 0
  matches.value = []
})

afterEach(() => wrapper?.unmount())

describe('MatchingMap with the matching of another member', () => {
  it('searches once, from their place, with their live entries and their key', async () => {
    await look()

    expect(search.access).toEqual([access])
    expect(search.load).toHaveBeenCalledTimes(1)
    expect(search.load).toHaveBeenCalledWith(
      expect.objectContaining({ center: CARLAS_PLACE, mineUuids: ['a'], query: null }),
    )
    expect(
      query()
        .props('entries')
        .map(({ uuid }) => uuid),
    ).toEqual(['a'])
  })

  it('asks for nothing of the one who looks, and needs no place of theirs', async () => {
    await look()

    expect(apollo.asked).toEqual([])
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('says whose matching it is, and offers no way into the entries of the viewer', async () => {
    await look()

    expect(wrapper.find('[data-test="viewed-note"] p').text()).toBe(
      'Du siehst das Matching von carla. Du kannst alles ansehen, aber nichts ändern und niemandem schreiben.',
    )
    expect(wrapper.find('.map-back').exists()).toBe(false)
  })

  it('opens all they entered from the note, the paused entry as well', async () => {
    await look()
    const window = () => wrapper.findComponent({ name: 'ViewedEntries' })
    expect(window().props('modelValue')).toBe(false)

    await wrapper.find('.viewed-entries').trigger('click')
    expect(window().props()).toMatchObject({ modelValue: true, name: 'carla' })
    expect(
      window()
        .props('entries')
        .map(({ uuid }) => uuid),
    ).toEqual(['a', 'b'])
  })

  // The place is the one the GMS shows: for somebody found "approximately", not their door.
  it('claims no more precision than their place has', async () => {
    await look()
    expect(list().props('myPrecision')).toBe('ungefaehr')

    list().vm.$emit('recenter', { lat: 50, lng: 9, label: 'Fulda' })
    await flushPromises()
    expect(list().props('myPrecision')).toBe('genau')
  })

  describe('the settings', () => {
    it('takes the radius and the reach the viewer has on their own map', async () => {
      seed('reach', 'fern')
      seed('radiusFern', 700)
      await look()

      expect(search.load).toHaveBeenCalledWith(
        expect.objectContaining({ radius: 700, remoteOnly: true }),
      )
    })

    it('keeps the reach the viewer sets here, and forgets the view of their old circle', async () => {
      seed('view', { lat: 1, lng: 2, zoom: 9 })
      await look()

      await wrapper.findAll('.reach-btn')[1].trigger('click')

      expect(stored('reach')).toBe('fern')
      expect(stored('view')).toBeNull()
    })

    it("neither reads nor touches where and what the viewer's own map searches", async () => {
      const own = {
        center: { lat: 1, lng: 2 },
        centerLabel: 'Suedstadt',
        query: { kind: 'typed', text: 'fahrrad', matchingType: 'gesuch' },
        queryAnswered: true,
        view: { lat: 1, lng: 2, zoom: 9 },
        profile: 'somebody',
        cluster: ['somebody', 'else'],
      }
      for (const [name, value] of Object.entries(own)) {
        seed(name, value)
      }
      await look()

      expect(query().props('selection')).toEqual({ kind: 'all' })
      expect(list().props('centerLabel')).toBe('Dein Zuhause')

      await choose({ kind: 'typed', text: 'cello', matchingType: 'angebot' })
      list().vm.$emit('recenter', { lat: 50, lng: 9, label: 'Fulda' })
      list().vm.$emit('open', { uuid: 'x', name: 'X', community: { uuid: 'c' }, channels: {} })
      await flushPromises()

      for (const [name, value] of Object.entries(own)) {
        expect(stored(name), name).toEqual(value)
      }
    })

    // The first map of a member with such an entry opens wide (openWideOnce) -- theirs, not this one.
    it('leaves the reach alone for an entry released for the wide search', async () => {
      await look(carla({ entries: [entry('a', { exactSentence: true, remote: true })] }))

      expect(stored('reach')).toBeNull()
      expect(search.load).toHaveBeenCalledWith(expect.objectContaining({ remoteOnly: false }))
    })
  })

  describe('nothing goes out', () => {
    it('offers to keep no search as an entry', async () => {
      await look()
      await choose({ kind: 'typed', text: 'cello', matchingType: 'angebot' })

      expect(search.load).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: { text: 'cello', matchingType: 'angebot' } }),
      )
      expect(wrapper.find('.keep-offer').exists()).toBe(false)
    })

    it('shows the tick of an entry, and holds it', async () => {
      await look(carla({ entries: [entry('a', { exactSentence: true })] }))
      await choose({ kind: 'entry', uuid: 'a' })

      const box = wrapper.find('.exact-check input')
      expect(box.element.checked).toBe(true)
      expect(box.attributes('aria-disabled')).toBe('true')
      await box.trigger('click')
      expect(box.element.checked).toBe(true)
      expect(apollo.mutate).not.toHaveBeenCalled()
    })

    it('opens profiles to look at only', async () => {
      await look()
      expect(wrapper.findComponent({ name: 'MatchProfile' }).props('lookOnly')).toBe(true)
    })

    // The words of an entry are worked out for the member; nobody waits for them here.
    it('does not ask again for an entry without its words', async () => {
      vi.useFakeTimers()
      await look(carla({ entries: [entry('a', { keyed: false })] }))
      await vi.advanceTimersByTimeAsync(10000)
      vi.useRealTimers()

      expect(apollo.query).not.toHaveBeenCalled()
    })

    it('shows nobody the address names beside the member', async () => {
      route.current.query = {
        with: '4a7f3c2e-9b1d-4e8a-a6f0-1c2d3e4f5a6b',
        community: '5a7c1f0e-3b2d-4c6a-9e8f-1a2b3c4d5e6f',
      }
      await look()

      expect(search.profile).not.toHaveBeenCalled()
      expect(search.load).toHaveBeenCalledWith(expect.objectContaining({ center: CARLAS_PLACE }))
    })
  })
})
