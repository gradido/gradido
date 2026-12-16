// AI-GENERATED — not an architecture reference

import { languageOf, liteWalletPage } from './liteWalletPage'

const asking = (acceptLanguage?: string) =>
  new Request('http://localhost/lite/login', {
    headers: acceptLanguage ? { 'accept-language': acceptLanguage } : {},
  })

describe('languageOf', () => {
  it('takes the first language of the browser that has the words', () => {
    expect(languageOf(asking('xx-YY, fr-CH;q=0.9, de;q=0.8'))).toBe('fr')
  })

  it('answers in English where the browser names none of them, or nothing', () => {
    expect(languageOf(asking('xx'))).toBe('en')
    expect(languageOf(asking())).toBe('en')
  })
})

describe('liteWalletPage', () => {
  it('escapes the title', () => {
    expect(liteWalletPage('en', '<b>', [])).toContain('<title>&lt;b&gt; – ')
  })
})
