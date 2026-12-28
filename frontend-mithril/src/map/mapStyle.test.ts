// AI-GENERATED — not an architecture reference
import { expect, it } from 'bun:test'
import { mapStyle } from './mapStyle'

it('names the places in the language of the wallet, and the credit in German or English', () => {
  const [german, russian] = ['de', 'ru'].map((language) => JSON.stringify(mapStyle(language)))
  expect(german).toContain('name:de')
  expect(german).toContain('© OpenStreetMap-Mitwirkende')
  expect(russian).toContain('name:ru')
  expect(russian).not.toContain('name:de')
  expect(russian).toContain('© OpenStreetMap contributors')
})
