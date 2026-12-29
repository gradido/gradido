// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { FILE_LINK_MAX_CHARS } from 'shared/browser'
import { setLocale, t } from '@/i18n'
import { AttachmentsDraft } from './AttachmentsDraft'

beforeEach(() => setLocale('de'))
afterEach(() => setLocale('en'))

const LINK = 'https://www.swisstransfer.com/d/7f3a'
const PICTURE = { data: 'c21hbGw=', width: 4, height: 3 }

const draftWith = (more: Partial<AttachmentsDraft>) => Object.assign(new AttachmentsDraft(), more)

describe('the message of a draft', () => {
  it('puts the link under the words, without the blanks around either', () => {
    const draft = draftWith({ fileLink: ` ${LINK} ` })
    expect(draft.message(' Die Quittung \n')).toBe(`Die Quittung\n${LINK}`)
    expect(draft.message(' ')).toBe(LINK)
    expect(draftWith({ fileLink: '  ' }).message('Ja.')).toBe('Ja.')
  })

  it('counts words and link together, an emoji as one, and says how many may be', () => {
    const none = new AttachmentsDraft()
    expect(none.tooLong(` ${'😊'.repeat(50)} `, 50)).toBe('')
    expect(none.tooLong('a'.repeat(51), 50)).toBe('Höchstens 50 Zeichen.')
    // the line break between them counts too
    const draft = draftWith({ fileLink: LINK })
    expect(draft.tooLong('a'.repeat(49 - LINK.length), 50)).toBe('')
    expect(draft.tooLong('a'.repeat(50 - LINK.length), 50)).toBe('Höchstens 50 Zeichen.')
  })

  it('has something to send with words, a link or a picture, and nothing with blanks', () => {
    expect(new AttachmentsDraft().empty(' \n ')).toBe(true)
    expect(new AttachmentsDraft().empty('Ja.')).toBe(false)
    expect(draftWith({ fileLink: LINK }).empty('')).toBe(false)
    expect(draftWith({ chosen: PICTURE }).empty('')).toBe(false)
  })
})

describe('the link of a draft', () => {
  it('takes an https link or none, and says why it takes nothing else', () => {
    for (const fileLink of ['', '  ', LINK, ` ${LINK} `]) {
      expect(draftWith({ fileLink })).toMatchObject({ linkProblem: '', ready: true })
    }
    for (const fileLink of ['swisstransfer.com/d/7f3a', 'http://a.example', `${LINK} und mehr`]) {
      expect(draftWith({ fileLink })).toMatchObject({
        linkProblem: t('fileTransfer.notALink'),
        ready: false,
      })
    }
  })

  it('takes one no longer than the server does', () => {
    const longest = LINK.padEnd(FILE_LINK_MAX_CHARS, 'x')
    expect(draftWith({ fileLink: longest }).ready).toBe(true)
    expect(draftWith({ fileLink: `${longest}x` })).toMatchObject({
      linkProblem: `Höchstens ${FILE_LINK_MAX_CHARS} Zeichen.`,
      ready: false,
    })
  })
})

describe('a draft', () => {
  it('is not to be sent while a picture is being opened', () => {
    expect(draftWith({ opening: true }).ready).toBe(false)
  })

  it('keeps the link where the picture is taken off, and is empty and without the field once cleared', () => {
    const draft = draftWith({ chosen: PICTURE, fileLink: LINK, linkShown: true })
    draft.clearPicture()
    expect(draft).toMatchObject({ chosen: null, fileLink: LINK, linkShown: true })
    draft.clear()
    expect(draft).toMatchObject({ chosen: null, fileLink: '', linkShown: false })
  })
})
