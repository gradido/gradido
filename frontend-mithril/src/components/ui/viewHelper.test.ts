// AI-GENERATED — not an architecture reference
import { afterEach, describe, expect, it } from 'bun:test'
import { setLocale } from '@/i18n'
import { formatGddForView, formatGdtForView } from './viewHelper'

afterEach(async () => {
  await setLocale('en')
})

describe('an amount of GDD', () => {
  it.each([
    ['incoming', 1234.5, '+ 1.234,50 GDD'],
    ['nothing', 0, '+ 0,00 GDD'],
    // the wide minus, apart from the number, as the plus is
    ['outgoing', -45, '− 45,00 GDD'],
    ['two places, rounded', 0.005, '+ 0,01 GDD'],
  ])('leads with its direction: %s', async (_name, amount, shown) => {
    await setLocale('de')
    expect(formatGddForView(amount)).toBe(shown)
  })

  it('is written in the language shown', async () => {
    await setLocale('en')
    expect(formatGddForView(-1234.5)).toBe('− 1,234.50 GDD')
  })
})

describe('an amount of GDT', () => {
  it('is written in the language shown, without a direction', async () => {
    await setLocale('de')
    expect(formatGdtForView(1234.5)).toBe('1.234,50 GDT')
    expect(formatGdtForView(-3)).toBe('-3,00 GDT')
  })
})
