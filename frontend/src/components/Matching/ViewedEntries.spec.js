// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import de from '@/locales/de.json'
import { ViewedEntries } from './ViewedEntries'

const i18n = createI18n({ legacy: false, locale: 'de', messages: { de } })
const entry = (uuid, more = {}) => ({
  uuid,
  matchingType: 'offer',
  summary: 'Räder reparieren',
  details: null,
  remote: false,
  active: true,
  keyed: true,
  exactSentence: false,
  updatedAt: '2026-12-01T10:00:00.000Z',
  coreWords: ['fahrrad', 'fahrradmechaniker'],
  otherWords: ['rad', 'reparieren'],
  ...more,
})
const open = (entries) =>
  mount(ViewedEntries, {
    props: { modelValue: true, name: 'carla', entries },
    global: {
      plugins: [i18n],
      stubs: {
        BModal: { props: ['title'], template: '<div><h5>{{ title }}</h5><slot /></div>' },
      },
    },
  })
const entries = (wrapper) => wrapper.findAll('[data-test="viewed-entry"]')
const words = (wrapper, index = 0) => wrapper.findAll('[data-test="viewed-entry-words"]')[index]

describe('ViewedEntries', () => {
  it('shows each entry as the member wrote it, by its kind', () => {
    const wrapper = open([
      entry('a', { details: 'Auch E-Bikes\nich komme vorbei' }),
      entry('b', { matchingType: 'need', summary: 'Hilfe beim Umzug' }),
    ])
    expect(wrapper.find('h5').text()).toBe('Einträge von carla')
    expect(entries(wrapper)[0].text()).toContain('Ich biete Räder reparieren')
    expect(entries(wrapper)[0].text()).toContain('Auch E-Bikes\nich komme vorbei')
    expect(entries(wrapper)[1].text()).toContain('Ich suche Hilfe beim Umzug')
  })

  it('names the words it is found under, in bold what it is about', () => {
    const wrapper = open([entry('a')])
    expect(words(wrapper).text()).toBe('fahrrad · fahrradmechaniker · rad · reparieren')
    expect(words(wrapper).find('strong').text()).toBe('fahrrad · fahrradmechaniker')
  })

  it('says where an entry has no words yet, and where it is paused', () => {
    const wrapper = open([
      entry('a', { keyed: false, coreWords: [], otherWords: [] }),
      entry('b', { active: false }),
    ])
    expect(words(wrapper).text()).toBe('Noch keine Stichworte.')
    expect(entries(wrapper)[1].text()).toContain('Pausiert · nicht in der Suche')
  })

  it('says so where the member entered nothing', () => {
    expect(open([]).text()).toContain('Noch keine Einträge.')
  })
})
