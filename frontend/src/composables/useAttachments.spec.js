// AI-GENERATED — not an architecture reference
import { flushPromises } from '@vue/test-utils'
import { FILE_LINK_MAX_CHARS } from 'shared/browser'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { encodeChatImage, openChatImage } from '@/utils/chatImage'
import { CHAT_IMAGE_UNEDITED } from '@/utils/chatImageEdit'
import { useAttachments } from './useAttachments'

// jsdom decodes and paints nothing: the opening and the encoding of a picture have their own spec
vi.mock('@/utils/chatImage', async (original) => ({
  ...(await original()),
  openChatImage: vi.fn(),
  encodeChatImage: vi.fn(),
}))

const SOURCE = { image: {}, width: 1600, height: 1200 }
const PICTURE = { source: SOURCE, edit: CHAT_IMAGE_UNEDITED }
const SMALL = { data: 'c21hbGw=', width: 800, height: 600 }
const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'
const photo = () => new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })
const later = () => {
  let resolve
  const promise = new Promise((_resolve) => {
    resolve = _resolve
  })
  return { promise, resolve }
}

describe('useAttachments', () => {
  let attachments
  beforeEach(() => {
    vi.clearAllMocks()
    openChatImage.mockResolvedValue(SOURCE)
    encodeChatImage.mockResolvedValue(SMALL)
    attachments = useAttachments()
  })

  it('sends nothing where nothing was put beside the words', async () => {
    expect(attachments.isEmpty.value).toBe(true)
    expect(attachments.ready.value).toBe(true)
    expect(await attachments.input()).toEqual({ fileLink: null, image: undefined })
  })

  describe('a picture', () => {
    it('is kept whole and unedited, waits while it is opened, and is sent made small', async () => {
      const opened = attachments.open(photo())
      expect(attachments.ready.value).toBe(false)
      await opened
      expect(attachments.ready.value).toBe(true)
      expect(attachments.isEmpty.value).toBe(false)
      expect(attachments.picture.value).toEqual(PICTURE)
      expect(await attachments.input()).toEqual({ fileLink: null, image: SMALL })
    })

    it('is the newest of two, however long the first one takes', async () => {
      const first = later()
      openChatImage.mockReturnValueOnce(first.promise)
      attachments.open(photo())
      await attachments.open(photo())
      first.resolve({ image: {}, width: 1, height: 1 })
      await flushPromises()
      expect(attachments.picture.value).toEqual(PICTURE)
    })

    it('says why it cannot be opened, until the next one', async () => {
      openChatImage.mockRejectedValueOnce({ problem: 'HEIC' })
      await attachments.open(photo())
      expect(attachments.problem.value).toBe('HEIC')
      expect(attachments.picture.value).toBeNull()
      await attachments.open(photo())
      expect(attachments.problem.value).toBeNull()
    })
  })

  describe('a link to files', () => {
    it.each([
      ['an empty field', '', true],
      ['nothing but space', '  ', true],
      ['a link, with space around it', ` ${LINK} `, true],
      ['words', 'meine Datei', false],
      ['an address without https', 'http://example.org/x', false],
      ['two links', `${LINK} ${LINK}`, false],
      ['one longer than the server keeps', `${LINK}${'x'.repeat(FILE_LINK_MAX_CHARS)}`, false],
    ])('holds the words back only where it is none: %s', (_, link, ready) => {
      attachments.fileLink.value = link
      expect(attachments.ready.value).toBe(ready)
    })

    it('is sent without the space around it, and takes its room and a line break', async () => {
      attachments.fileLink.value = ` ${LINK} `
      expect(attachments.isEmpty.value).toBe(false)
      expect(attachments.linkLength.value).toBe(LINK.length + 1)
      expect(await attachments.input()).toEqual({ fileLink: LINK, image: undefined })
    })
  })

  it('is emptied: nothing chosen, none on its way, no link and no field for one', async () => {
    const opened = later()
    attachments.fileLink.value = LINK
    attachments.fileLinkShown.value = true
    openChatImage.mockReturnValueOnce(opened.promise)
    attachments.open(photo())
    attachments.clear()
    opened.resolve(SOURCE)
    await flushPromises()
    expect(attachments.isEmpty.value).toBe(true)
    expect(attachments.ready.value).toBe(true)
    expect(attachments.fileLinkShown.value).toBe(false)
  })

  // the contribution to change has them already
  describe('begun with what is there', () => {
    const image = { imageUuid: 'picture-1', width: 800, height: 600 }
    const load = vi.fn()
    beforeEach(() => {
      load.mockResolvedValue(btoa('stored'))
    })

    it('shows both, and sends the picture only where it was changed', async () => {
      await attachments.beginWith({ fileLink: LINK, image }, load)
      expect(load).toHaveBeenCalledWith('picture-1')
      expect(openChatImage.mock.calls[0][0].size).toBe('stored'.length)
      expect(attachments.picture.value).toEqual(PICTURE)
      expect(attachments.fileLinkShown.value).toBe(true)
      expect(await attachments.input()).toEqual({ fileLink: LINK, image: undefined })

      attachments.picture.value = { ...PICTURE, edit: { ...CHAT_IMAGE_UNEDITED, turn: 90 } }
      expect(await attachments.input()).toEqual({ fileLink: LINK, image: SMALL })
    })

    it('takes away what the member took off', async () => {
      await attachments.beginWith({ fileLink: LINK, image }, load)
      attachments.removePicture()
      attachments.fileLink.value = ''
      expect(await attachments.input()).toEqual({ fileLink: null, image: null })
    })

    it.each([
      ['the server has none', () => load.mockResolvedValue(null)],
      ['the line fails', () => load.mockRejectedValue(new Error('offline'))],
    ])('says so where the picture does not come, and leaves it as it is: %s', async (_, fail) => {
      fail()
      await attachments.beginWith({ fileLink: null, image }, load)
      expect(attachments.problem.value).toBe('MISSING')
      expect(attachments.ready.value).toBe(true)
      expect(attachments.fileLinkShown.value).toBe(false)
      expect(await attachments.input()).toEqual({ fileLink: null, image: undefined })
    })

    it('sends the one chosen while the old one was still on its way', async () => {
      const old = later()
      load.mockReturnValueOnce(old.promise)
      const begun = attachments.beginWith({ fileLink: null, image }, load)
      await attachments.open(photo())
      old.resolve(btoa('stored'))
      await begun
      expect(await attachments.input()).toEqual({ fileLink: null, image: SMALL })
    })

    it.each([
      ['is still on its way', () => new Promise(() => {})],
      ['did not come', () => Promise.reject(new Error('offline'))],
    ])('takes the old one away with the one in its place, also where it %s', async (_, old) => {
      load.mockImplementationOnce(old)
      attachments.beginWith({ fileLink: null, image }, load)
      await attachments.open(photo())
      attachments.removePicture()
      expect(await attachments.input()).toEqual({ fileLink: null, image: null })
    })
  })

  it('has nothing to take away where nothing was: one chosen and taken off again', async () => {
    await attachments.open(photo())
    attachments.removePicture()
    expect(await attachments.input()).toEqual({ fileLink: null, image: undefined })
  })
})
