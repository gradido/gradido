// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import {
  chatErrorKey,
  letterParts,
  openPlaces,
  resumed,
  signatureMissing,
  withSignature,
} from './AiChat.logic'
import type { ChatMessage } from './AiChat.schema'

const message = (more: Partial<ChatMessage> = {}): ChatMessage => ({
  content: 'Hi\n[SIGNATUR]',
  role: 'assistant',
  threadId: 't1',
  errorCode: null,
  costUsd: null,
  ...more,
})

describe('chatErrorKey', () => {
  it('words a known code', () => {
    expect(chatErrorKey('output_too_long')).toBe('ai.error-output-too-long')
  })

  it('has a sentence for a code it does not know', () => {
    expect(chatErrorKey('new_code')).toBe('ai.error-unknown')
  })
})

describe('withSignature', () => {
  it('signs every place Crea left for it', () => {
    expect(withSignature(message({ content: '[SIGNATUR] [SIGNATUR]' }), 'P')).toBe('P P')
  })

  it("leaves the moderator's own words as they are", () => {
    expect(withSignature(message({ role: 'user' }), 'P')).toBe('Hi\n[SIGNATUR]')
  })

  it('leaves the place without a signature', () => {
    expect(withSignature(message(), '')).toBe('Hi\n[SIGNATUR]')
  })
})

describe('letterParts', () => {
  it('parts the letter from the hints, one for each line, without their marks', () => {
    expect(
      letterParts(
        '=== ANTWORT ===\n\nLiebe Ramona,\n\ngern.\n\n[SIGNATUR]\n\n=== FÜR DICH ===\n- Sieh nach.\n\n2. Frag - vorher.\nUnd das.',
      ),
    ).toEqual({
      letter: 'Liebe Ramona,\n\ngern.\n\n[SIGNATUR]',
      hints: ['Sieh nach.', 'Frag - vorher.', 'Und das.'],
    })
  })

  it('takes a letter without a hint', () => {
    expect(letterParts('=== ANTWORT ===\nGern.\n=== FÜR DICH ===')).toEqual({
      letter: 'Gern.',
      hints: [],
    })
  })

  it('keeps everything but the letter out of it, however Crea writes the two lines', () => {
    const parted = { letter: 'Liebe Ramona,\n\ngern.', hints: ['Sieh nach.'] }
    for (const answer of [
      '**=== ANTWORT ===**\nLiebe Ramona,\n\ngern.\n\n**=== FÜR DICH ===**\n- Sieh nach.',
      '=== ANTWORT ===:\nLiebe Ramona,\n\ngern.\n## === FÜR DICH ===\n- Sieh nach.',
      '=== ANTWORT ===\nLiebe Ramona,\n\ngern.\n=== FÜR DICH === Sieh nach.',
      '```\n=== ANTWORT ===\nLiebe Ramona,\n\ngern.\n=== FÜR DICH ===\n- Sieh nach.\n```',
      '=== ANTWORT ===\nLiebe Ramona,\n\ngern.\n=== FÜR DICH ===\n- Sieh nach.'.normalize('NFD'),
    ]) {
      expect(letterParts(answer)).toEqual(parted)
    }
    expect(
      letterParts('Gern, hier kürzer:\n\n=== ANTWORT ===\nGern.\n=== FÜR DICH ===\n- Sieh nach.'),
    ).toEqual({ letter: 'Gern.', hints: ['Gern, hier kürzer:', 'Sieh nach.'] })
  })

  it('parts at the one line there is, where the other is missing', () => {
    expect(letterParts('=== ANTWORT ===\nGern.')).toEqual({ letter: 'Gern.', hints: [] })
    expect(letterParts('Gern.\n=== FÜR DICH ===\n- Sieh nach.')).toEqual({
      letter: 'Gern.',
      hints: ['Sieh nach.'],
    })
  })

  it('finds no letter in an answer to a question', () => {
    expect(letterParts('Das steht unter „Chat“.')).toBeNull()
    expect(letterParts('Vorweg: === ANTWORT === und === FÜR DICH ===')).toBeNull()
  })
})

describe('openPlaces', () => {
  it('sets apart what stands in square brackets, and loses nothing', () => {
    const letter = '[ANREDE]\n\ngern. [Wenn erledigt: Es ist gelöscht.] Bis bald'
    const words = openPlaces(letter)
    expect(words.filter(({ open }) => open).map(({ text }) => text)).toEqual([
      '[ANREDE]',
      '[Wenn erledigt: Es ist gelöscht.]',
    ])
    expect(words.map(({ text }) => text).join('')).toBe(letter)
  })

  it('leaves a letter without one whole', () => {
    expect(openPlaces('Gern.')).toEqual([{ text: 'Gern.', open: false }])
  })
})

describe('signatureMissing', () => {
  it('is so where Crea left a place and there is no signature', () => {
    expect(signatureMissing([message()], '')).toBe(true)
  })

  it('is not so with a signature', () => {
    expect(signatureMissing([message()], 'P')).toBe(false)
  })

  it("is not so for a place in the moderator's own words", () => {
    expect(signatureMissing([message({ role: 'user' })], '')).toBe(false)
  })
})

describe('resumed', () => {
  it('takes the conversation of the first message, without the opening word', () => {
    expect(resumed([message({ role: 'user', content: '/start' }), message()])).toEqual({
      threadId: 't1',
      messages: [message()],
    })
  })

  it('keeps the conversation where its last message is an error', () => {
    const failed = message({ threadId: null, errorCode: 'send_failed' })
    expect(resumed([message(), failed]).threadId).toBe('t1')
  })

  it('takes none where the first message is an error', () => {
    expect(resumed([message({ threadId: null, errorCode: 'send_failed' })]).threadId).toBe('')
  })
})
