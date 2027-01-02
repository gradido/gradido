// AI-GENERATED — not an architecture reference
import { INTERFACE_TEXTS, interfaceLines } from './interfaceTexts'
import { supportPrompt } from './prompt'

describe('interfaceLines', () => {
  it('writes where a text stands and what the member reads there, a line for each', () => {
    expect(interfaceLines({ send: 'Senden', chat: { new: { group: 'Neue Gruppe' } } })).toEqual([
      'send: Senden',
      'chat.new.group: Neue Gruppe',
    ])
  })

  it('leaves out what is read only when something went wrong, or by a screen reader alone', () => {
    expect(
      interfaceLines({
        send: { title: 'Senden', ariaLabel: 'Knopf', error: { full: 'Voll' } },
      }),
    ).toEqual(['send.title: Senden'])
  })

  it('holds the texts of the wallet', () => {
    expect(INTERFACE_TEXTS.split('\n').length).toBeGreaterThan(1000)
    expect(INTERFACE_TEXTS).toContain(': Neue Gruppe')
  })
})

describe('supportPrompt', () => {
  it('puts the rules of the community into a part of their own, after all that ships', () => {
    const [shipped, rules, ...more] = supportPrompt('Kein Wechselkurs.')
    expect(more).toEqual([])
    expect(rules).toMatch(/Kein Wechselkurs\.$/)
    // what ships is the same with and without rules: it stays in the cache where they change
    expect(supportPrompt('')).toEqual([shipped])
    expect(supportPrompt(' \n')).toEqual([shipped])
  })

  it('names the lines that part the letter from the hints, and the places the browser fills', () => {
    const [shipped] = supportPrompt('')
    for (const mark of ['\n=== ANTWORT ===\n', '\n=== FÜR DICH ===\n', '[SIGNATUR]', '[ANREDE]']) {
      expect(shipped).toContain(mark)
    }
  })
})
