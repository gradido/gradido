// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, mock } from 'bun:test'
import '../../../test/browserStub'

// what the browser does with a picture: opened by its name, made small as what was opened
let opened: File[] = []
const openChatImage = mock(async (file: File) => {
  opened.push(file)
  if (file.name === 'broken.png') {
    throw { problem: 'FORMAT' }
  }
  return { image: file, width: 640, height: 480 }
})
const encodeChatImage = mock(async ({ image }: { image: File }) => ({
  data: image.name,
  width: 640,
  height: 480,
}))
mock.module('@frontend/utils/chatImage', () => ({
  openChatImage,
  encodeChatImage,
  ChatImageError: class extends Error {
    constructor(readonly problem: string) {
      super(problem)
    }
  },
  chatImageProblemWords: (problem: string) => problem,
}))
const contributionPicture = mock()
mock.module('./pictureQueries', () => ({ contributionPicture }))
const toastError = mock()
mock.module('@/components/ui/Toasts', () => ({ toastError }))

const { AttachmentsDraft } = await import('./AttachmentsDraft')
type Draft = InstanceType<typeof AttachmentsDraft>

const FILE = 'https://www.swisstransfer.com/d/7f3a'
const IMAGE = { imageUuid: '51000000-0000-4000-8000-000000000001', width: 640, height: 480 }
const picture = (name: string) => new File(['picture'], name)
const sent = (data: string) => ({ data, width: 640, height: 480 })

/** What `draft` hands over for its picture. */
async function imageOf(draft: Draft) {
  const send = mock(async (_image: unknown) => undefined)
  await draft.send(send)
  return send.mock.calls[0][0]
}
/** Once the picture on its way is opened, or was not. */
async function opening(draft: Draft) {
  while (draft.opening) {
    await Promise.resolve()
  }
  // whoever asked for it has it as well
  await Promise.resolve()
}

beforeEach(() => {
  opened = []
  toastError.mockReset()
  contributionPicture.mockReset()
  contributionPicture.mockResolvedValue({
    success: true,
    value: `data:image/jpeg;base64,${btoa('stored')}`,
  })
})

describe('the link', () => {
  it('goes without the space around it, null where nothing is typed', () => {
    const draft = new AttachmentsDraft()
    expect(draft.link).toBeNull()
    draft.fileLink = '  '
    expect(draft.link).toBeNull()
    draft.fileLink = ` ${FILE} `
    expect(draft.link).toBe(FILE)
  })

  it('keeps the form from being sent where it is none', () => {
    const draft = new AttachmentsDraft()
    expect(draft.ready).toBe(true)
    draft.fileLink = 'my file'
    expect(draft.ready).toBe(false)
    draft.fileLink = FILE
    expect(draft.ready).toBe(true)
  })

  it('leaves the words less room, with the line break before it', () => {
    const draft = new AttachmentsDraft()
    expect(draft.wordsMax(100)).toBe(100)
    draft.fileLink = ` ${FILE} `
    expect(draft.wordsMax(100)).toBe(100 - `\n${FILE}`.length)
  })
})

describe('the picture', () => {
  it('goes as chosen, and not at all where none is chosen or it was taken off', async () => {
    const draft = new AttachmentsDraft()
    expect(await imageOf(draft)).toBeUndefined()
    await draft.open(picture('a.png'))
    expect(await imageOf(draft)).toEqual(sent('a.png'))
    draft.removePicture()
    expect(await imageOf(draft)).toBeUndefined()
  })

  it('keeps the form from being sent while it is opened', async () => {
    const draft = new AttachmentsDraft()
    const open = draft.open(picture('a.png'))
    expect(draft.ready).toBe(false)
    await open
    expect(draft.ready).toBe(true)
  })

  it('is the newest chosen, however long the one before takes', async () => {
    const draft = new AttachmentsDraft()
    const slow = Promise.withResolvers<File>()
    const first = draft.open(slow.promise)
    await draft.open(picture('b.png'))
    slow.resolve(picture('a.png'))
    expect(await first).toBeNull()
    expect(await imageOf(draft)).toEqual(sent('b.png'))
  })

  it('stays where another one cannot be opened', async () => {
    const draft = new AttachmentsDraft()
    await draft.open(picture('a.png'))
    await draft.open(picture('broken.png'))
    expect(draft.problem).toBe('FORMAT')
    expect(await imageOf(draft)).toEqual(sent('a.png'))
  })

  it('is said where it does not become small enough, and nothing is sent', async () => {
    const draft = new AttachmentsDraft()
    await draft.open(picture('a.png'))
    encodeChatImage.mockRejectedValueOnce({ problem: 'NOT_SMALL_ENOUGH' })
    const send = mock()
    await draft.send(send)
    expect(send).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('NOT_SMALL_ENOUGH')
    expect(draft.held).toBe(false)
  })
})

it('is held while the form is on its way', async () => {
  const draft = new AttachmentsDraft()
  const answer = Promise.withResolvers<void>()
  const sending = draft.send(() => answer.promise)
  expect(draft.held).toBe(true)
  answer.resolve()
  await sending
  expect(draft.held).toBe(false)
})

it('empties everything, and hides the field for the link', async () => {
  const draft = new AttachmentsDraft({ image: IMAGE, fileLink: FILE })
  await opening(draft)
  draft.clear()
  expect(draft.chosen).toBeNull()
  expect(draft.link).toBeNull()
  expect(draft.linkShown).toBe(false)
  expect(await imageOf(draft)).toBeUndefined()
})

describe('the change of a contribution', () => {
  const contribution = { image: IMAGE, fileLink: FILE }

  it('starts with its link, in its field', () => {
    expect(new AttachmentsDraft(contribution)).toMatchObject({ link: FILE, linkShown: true })
    expect(new AttachmentsDraft({ image: null, fileLink: null })).toMatchObject({
      link: null,
      linkShown: false,
      opening: false,
    })
  })

  it('opens its picture as if it were just chosen, and sends it only once it is touched', async () => {
    const draft = new AttachmentsDraft(contribution)
    expect(draft.ready).toBe(false)
    await opening(draft)
    expect(contributionPicture).toHaveBeenCalledWith({ imageUuid: IMAGE.imageUuid })
    expect(await opened[0].text()).toBe('stored')
    expect(draft.chosen).not.toBeNull()
    expect(await imageOf(draft)).toBeUndefined()
    // one that cannot be opened leaves it as it is
    await draft.open(picture('broken.png'))
    expect(await imageOf(draft)).toBeUndefined()
    await draft.open(picture('a.png'))
    expect(await imageOf(draft)).toEqual(sent('a.png'))
  })

  it('sends null where it is taken off', async () => {
    const draft = new AttachmentsDraft(contribution)
    await opening(draft)
    draft.removePicture()
    expect(await imageOf(draft)).toBeNull()
  })

  it('sends one chosen while its own is still on its way', async () => {
    const answer = Promise.withResolvers<unknown>()
    contributionPicture.mockReturnValue(answer.promise)
    const draft = new AttachmentsDraft(contribution)
    await draft.open(picture('a.png'))
    answer.resolve({ success: true, value: `data:image/jpeg;base64,${btoa('stored')}` })
    await opening(draft)
    expect(await imageOf(draft)).toEqual(sent('a.png'))
  })

  it.each([
    ['is still on its way', () => Promise.withResolvers().promise],
    ['did not come', async () => ({ success: true, value: null })],
  ])('takes its own away with the one in its place, also where it %s', async (_what, own) => {
    contributionPicture.mockImplementationOnce(own)
    const draft = new AttachmentsDraft(contribution)
    await draft.open(picture('a.png'))
    draft.removePicture()
    expect(await imageOf(draft)).toBeNull()
  })

  it.each([
    ['cannot be read', { success: false, error: new Error('down') }],
    ['is not there', { success: true, value: null }],
  ])('leaves its picture where it %s, and says so', async (_what, answer) => {
    contributionPicture.mockResolvedValue(answer)
    const draft = new AttachmentsDraft(contribution)
    await opening(draft)
    expect(draft.problem).toBe('MISSING')
    expect(draft.ready).toBe(true)
    expect(await imageOf(draft)).toBeUndefined()
  })
})
