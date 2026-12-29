// AI-GENERATED — not an architecture reference
// A unit test that runs under jest and bun alike (AGENTS.md): the check of a chat picture is a
// fake before jest.mock, the module under test is imported in beforeAll. The whole way, with a
// database, is held in SupportTicketPictures.database.test.ts.
import type { Context } from '@/server/context'

const mockAcceptedPicture = jest.fn()

jest.mock('./chatRequest', () => ({ acceptedPicture: mockAcceptedPicture }))

type PictureModule = typeof import('./messagePicture')
let pictureAnswer: PictureModule['pictureAnswer']
let receivedPicture: PictureModule['receivedPicture']
let newRequestBudget: typeof import('@/server/context')['newRequestBudget']

const UUID = '50000000-0000-4000-8000-000000000001'
const PICTURE = Buffer.from('a picture')

function newContext(): Context {
  return { token: null, setHeaders: [], requestBudget: newRequestBudget() }
}

beforeAll(async () => {
  ;({ newRequestBudget } = await import('@/server/context'))
  ;({ pictureAnswer, receivedPicture } = await import('./messagePicture'))
})

beforeEach(() => {
  mockAcceptedPicture.mockReset()
})

describe('receivedPicture', () => {
  it('answers none where a message brings none, and checks nothing', async () => {
    await expect(receivedPicture(null, newContext())).resolves.toBeNull()
    expect(mockAcceptedPicture).not.toHaveBeenCalled()
  })

  it('names the picture as this server encoded it, each by a name of its own', async () => {
    const sent = { data: 'c2VudA==', width: 1, height: 1 }
    const context = newContext()
    mockAcceptedPicture.mockResolvedValue({ image: PICTURE, width: 640, height: 480 })
    const first = await receivedPicture(sent, context)
    const second = await receivedPicture(sent, context)
    expect(mockAcceptedPicture).toHaveBeenCalledWith(sent, context)
    expect(first).toMatchObject({ image: PICTURE, width: 640, height: 480 })
    expect(first?.imageUuid.toString()).not.toBe(second?.imageUuid.toString())
  })

  it('hands on the refusal of a picture', async () => {
    mockAcceptedPicture.mockRejectedValue(new Error('CHAT_IMAGE_NOT_ACCEPTED: TOO_LARGE'))
    await expect(receivedPicture({ data: '', width: 1, height: 1 }, newContext())).rejects.toThrow(
      'CHAT_IMAGE_NOT_ACCEPTED: TOO_LARGE',
    )
  })
})

describe('pictureAnswer', () => {
  it('answers what was found as base64, and null where nothing was', async () => {
    const find = jest.fn().mockResolvedValueOnce(PICTURE).mockResolvedValueOnce(null)
    const context = newContext()
    await expect(pictureAnswer(UUID, context, find)).resolves.toBe(PICTURE.toString('base64'))
    await expect(pictureAnswer(UUID, context, find)).resolves.toBeNull()
    expect(String(find.mock.calls[0][0])).toBe(UUID)
  })

  it('asks nothing for what is no uuid', async () => {
    const find = jest.fn()
    await expect(pictureAnswer("' or 1=1", newContext(), find)).resolves.toBeNull()
    expect(find).not.toHaveBeenCalled()
  })

  it('serves so many in one HTTP request, and reads nothing for one more', async () => {
    const find = jest.fn().mockResolvedValue(PICTURE)
    const context = newContext()
    for (let served = 0; served < 10; served++) {
      await pictureAnswer(UUID, context, find)
    }
    await expect(pictureAnswer(UUID, context, find)).rejects.toThrow(
      'Too many chat pictures requested at once',
    )
    expect(find).toHaveBeenCalledTimes(10)
  })
})
