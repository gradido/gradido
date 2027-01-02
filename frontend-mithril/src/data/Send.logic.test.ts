// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { setLocale } from '@/i18n'
import { findCommunity, sendEmailRefusal, sendTabSchema } from './Send.logic'

const HOME = {
  foreign: false,
  uuid: '11111111-1111-4111-8111-111111111111',
  name: 'Heimat',
  description: '',
  url: 'https://heimat.gradido.net/api/',
}
const OTHER = {
  foreign: true,
  uuid: '22222222-2222-4222-8222-222222222222',
  name: 'Akademie',
  description: '',
  url: 'https://akademie.gradido.net/api/',
}

describe('findCommunity', () => {
  it('finds a community by its uuid, its url or host, and its name', () => {
    expect(findCommunity([HOME, OTHER], OTHER.uuid.toUpperCase())).toBe(OTHER)
    expect(findCommunity([HOME, OTHER], 'https://akademie.gradido.net/')).toBe(OTHER)
    expect(findCommunity([HOME, OTHER], 'akademie.gradido.net')).toBe(OTHER)
    expect(findCommunity([HOME, OTHER], 'Heimat')).toBe(HOME)
  })

  it('reads a uuid as a uuid and a url as a url, never as a name', () => {
    expect(findCommunity([{ ...HOME, name: OTHER.uuid }], OTHER.uuid)).toBeUndefined()
    expect(
      findCommunity([{ ...HOME, name: 'akademie.gradido.net' }], 'akademie.gradido.net'),
    ).toBeUndefined()
  })

  it('finds none that is not reachable', () => {
    expect(findCommunity([HOME, OTHER], 'elsewhere.net')).toBeUndefined()
  })
})

describe('sendTabSchema', () => {
  it('reads the tab a link asks for, and nothing of a word it does not know', () => {
    expect(v.parse(sendTabSchema, 'link')).toBe('link')
    expect(v.parse(sendTabSchema, 'mail')).toBeUndefined()
    expect(v.parse(sendTabSchema, undefined)).toBeUndefined()
  })
})

describe('why a letter did not go out', () => {
  beforeEach(() => setLocale('de'))

  it.each([
    [
      'The recipient user was not found',
      'Zu Deinem angegebenen E-Mail-Empfänger existiert kein Nutzerkonto.',
    ],
    [
      'The recipient account was deleted',
      'Das Nutzerkonto zu Deinem E-Mail-Empfänger wurde gelöscht',
    ],
    [
      'The recipient community was not found',
      'Die Gemeinschaft Deines E-Mail-Empfängers wurde nicht gefunden',
    ],
    [
      'The recipient community has no federated communities',
      'Die Federierung der Gemeinschaft Deines E-Mail-Empfängers ist nicht aktiv oder abgeschlossen',
    ],
    [
      'The federated community of the recipient community was not found',
      'Für die Gemeinschaft Deines E-Mail-Empfängers liegt keine valide Federierung vor',
    ],
    ['You cannot send an email to yourself', 'Du kannst keine E-Mail an Dich selbst senden.'],
  ])('%s', (said, words) => {
    expect(sendEmailRefusal(said)).toBe(words)
  })

  it('quotes what the other community said', () => {
    expect(sendEmailRefusal('sendCommand failed with response error: busy')).toEndWith(': busy')
  })

  it('says anything else as it came', () => {
    expect(sendEmailRefusal('Kaputt')).toBe('Ein unbekannter Fehler ist aufgetreten: Kaputt')
  })
})
