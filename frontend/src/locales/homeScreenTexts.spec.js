// AI-GENERATED — not an architecture reference
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The hint on the way onto the home screen of an iPhone (components/Auth/HomeScreenHint.tsx) in
 * every language: it names the words Safari shows in that language, and a hint in English
 * would name buttons the member's iPhone does not have.
 */
const here = dirname(fileURLToPath(import.meta.url))
const languages = readdirSync(here).filter((file) => file.endsWith('.json'))
const hintIn = (file) => JSON.parse(readFileSync(join(here, file), 'utf8')).homeScreen

describe('the hint on the home screen', () => {
  it('is read from every language file', () => {
    expect(languages).toHaveLength(10)
  })

  it.each(languages)('has all its sentences in %s', (file) => {
    const hint = hintIn(file)
    for (const key of ['title', 'intro', 'share', 'add', 'after', 'close']) {
      expect(hint?.[key], key).toBeTruthy()
    }
  })

  // The compact bar of Safari in iOS 26 keeps "Teilen" behind its button of three dots; before,
  // it stood in the bar itself.
  it.each(languages)('names the button of three dots of the newer Safari in %s', (file) => {
    expect(hintIn(file).share).toContain('•••')
  })

  // "Zum Home-Bildschirm" stands further down in the share sheet, behind a plus; the step names
  // the plus, the one mark that is the same in every language.
  it.each(languages)('names the plus of the share sheet in %s', (file) => {
    expect(hintIn(file).add).toContain('+')
  })
})
