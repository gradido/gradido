// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'

const mockDbSelectContributionAttachments = jest.fn()

jest.mock('database', () => ({
  dbSelectContributionAttachments: mockDbSelectContributionAttachments,
  NO_MESSAGE: 0,
}))
// the models only carry the values here
jest.mock('@model/ChatMessageImage', () => ({
  ChatMessageImage: class {
    constructor(info: object) {
      Object.assign(this, info)
    }
  },
}))
jest.mock('@model/ContributionMessage', () => ({}))

let attachContributionAttachments: typeof import('./attachContributionAttachments').attachContributionAttachments

const picture = (width: number) => ({ imageUuid: Uuid.v4(), width, height: 300 })
const LINK = 'https://www.swisstransfer.com/d/0c7b6c1e'

beforeAll(async () => {
  ;({ attachContributionAttachments } = await import('./attachContributionAttachments'))
})

beforeEach(() => {
  mockDbSelectContributionAttachments.mockReset()
})

describe('attachContributionAttachments', () => {
  it('gives each contribution and each message its own, in one query for the page', async () => {
    const [own, ofMessage, ofOther] = [picture(1), picture(2), picture(3)]
    mockDbSelectContributionAttachments.mockResolvedValue([
      { contributionId: 1, fileLink: LINK, contributionMessageId: 11, image: ofMessage },
      { contributionId: 1, fileLink: LINK, contributionMessageId: 0, image: own },
      { contributionId: 2, fileLink: null, contributionMessageId: 0, image: ofOther },
      { contributionId: 3, fileLink: null, contributionMessageId: null, image: null },
    ])
    const messages: any[] = [{ id: 11 }, { id: 12 }]
    const page: any[] = [{ id: 1, messages }, { id: 2, messages: null }, { id: 3 }]
    await attachContributionAttachments(page)

    expect(mockDbSelectContributionAttachments.mock.calls).toEqual([[[1, 2, 3]]])
    expect(page).toEqual([
      {
        id: 1,
        fileLink: LINK,
        image: own,
        messages: [
          { id: 11, image: ofMessage },
          { id: 12, image: null },
        ],
      },
      { id: 2, fileLink: null, image: ofOther, messages: null },
      { id: 3, fileLink: null, image: null },
    ])
  })

  it('names nothing of a note the list left out', async () => {
    mockDbSelectContributionAttachments.mockResolvedValue([
      { contributionId: 1, fileLink: null, contributionMessageId: 13, image: picture(4) },
    ])
    const page: any[] = [{ id: 1, messages: [{ id: 11 }] }]
    await attachContributionAttachments(page)
    expect(page).toEqual([
      { id: 1, fileLink: null, image: null, messages: [{ id: 11, image: null }] },
    ])
  })
})
