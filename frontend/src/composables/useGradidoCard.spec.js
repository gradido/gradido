// AI-GENERATED — not an architecture reference

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGradidoCard } from './useGradidoCard'

const mockDrawGradidoCard = vi.fn().mockResolvedValue('data:image/png;base64,card')
vi.mock('@/utils/gradidoCard', () => ({
  drawGradidoCard: (...args) => mockDrawGradidoCard(...args),
  cardFileName: (name) => `Gradido ${name}.png`,
}))

const mockQrCanvas = { width: 296 }
const mockRenderQrCodeCanvas = vi.fn().mockResolvedValue(mockQrCanvas)
vi.mock('../../../shared/src/print/qrCode', () => ({
  renderQrCodeCanvas: (...args) => mockRenderQrCodeCanvas(...args),
}))

const mockToastError = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({ toastError: mockToastError }),
}))

const mockQuery = vi.fn()
vi.mock('@vue/apollo-composable', () => ({
  useApolloClient: () => ({ client: { query: (...args) => mockQuery(...args) } }),
}))

const storeState = {
  firstName: 'Bernd',
  lastName: 'Hückstädt',
  username: 'bernd',
  gradidoID: 'uuid-1',
  avatar: 'SMALLPICTURE',
}
vi.mock('@/store/useWalletStore', () => ({
  useWalletStore: () => storeState,
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key }),
}))

vi.mock('@/config', () => ({
  default: { COMMUNITY_NAME: 'KI Playground', COMMUNITY_URL: 'https://ki-playground.gradido.net' },
}))

// communityHost and the address builder moved to utils/gradidoAddress, where the cheque,
// the navigation bar and the send form reach them too; their tests moved with them. What
// stays here is that the card asks for the right one.

describe('useGradidoCard', () => {
  let anchor
  let createElement
  // Captured before the spy is installed. Re-binding document.createElement afterwards
  // would bind the spy itself, and the fallback would call into its own mock.
  let realCreateElement

  beforeEach(() => {
    vi.clearAllMocks()
    mockDrawGradidoCard.mockResolvedValue('data:image/png;base64,card')
    mockQuery.mockResolvedValue({ data: { avatarFull: 'BASE64PICTURE' } })
    anchor = { href: '', download: '', click: vi.fn() }
    realCreateElement = document.createElement.bind(document)
    createElement = vi
      .spyOn(document, 'createElement')
      .mockImplementation((tag) => (tag === 'a' ? anchor : realCreateElement(tag)))
  })

  afterEach(() => {
    createElement.mockRestore()
  })

  it('hands the drawing everything the card shows', async () => {
    await useGradidoCard().drawCard()

    expect(mockRenderQrCodeCanvas).toHaveBeenCalledWith('https://ki-playground.gradido.net/u/bernd')
    expect(mockDrawGradidoCard).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bernd Hückstädt',
        communityName: 'KI Playground',
        alias: 'bernd',
        host: 'ki-playground.gradido.net',
        initials: 'BE',
        colorSeed: 'BH',
        picture: 'data:image/jpeg;base64,BASE64PICTURE',
        qrCanvas: mockQrCanvas,
        // The user name has a word of its own on the card; in five languages it is shorter
        // than the send form's, which does not fit the card's label column.
        aliasLabel: 'gradido-card.username-label',
        slogan: 'auth.triads.slogan.help auth.triads.slogan.give auth.triads.slogan.thank',
      }),
    )
  })

  it('draws without a picture when the member has none', async () => {
    mockQuery.mockResolvedValue({ data: { avatarFull: null } })

    await useGradidoCard().drawCard()

    expect(mockDrawGradidoCard).toHaveBeenCalledWith(expect.objectContaining({ picture: null }))
  })

  // A card without a picture is still a card, and the initials disc is a full-value stand-in.
  it('still draws a card when the picture cannot be fetched', async () => {
    mockQuery.mockRejectedValue(new Error('network'))

    await expect(useGradidoCard().drawCard()).resolves.toBe('data:image/png;base64,card')
    expect(mockDrawGradidoCard).toHaveBeenCalledWith(expect.objectContaining({ picture: null }))
  })

  it('falls back to the Gradido ID when there is no user name', async () => {
    storeState.username = ''
    try {
      await useGradidoCard().drawCard()
    } finally {
      storeState.username = 'bernd'
    }

    expect(mockDrawGradidoCard).toHaveBeenCalledWith(expect.objectContaining({ alias: 'uuid-1' }))
  })

  it('names the file after the member and returns what it handed over', async () => {
    const image = await useGradidoCard().downloadCard()

    expect(anchor.download).toBe('Gradido Bernd Hückstädt.png')
    expect(anchor.href).toBe('data:image/png;base64,card')
    expect(anchor.click).toHaveBeenCalled()
    expect(image).toBe('data:image/png;base64,card')
  })

  it('takes a picture that was drawn before instead of drawing again', async () => {
    await useGradidoCard().downloadCard({ image: 'data:image/png;base64,drawn-earlier' })

    expect(mockDrawGradidoCard).not.toHaveBeenCalled()
    expect(anchor.href).toBe('data:image/png;base64,drawn-earlier')
  })

  // Ten cards on A4, printed through the browser -- that is why there is no PDF library
  // here: the browser writes PDFs already and is the only part that knows a millimetre.
  it('lays ten cards on one page and opens the print dialogue', async () => {
    const print = vi.fn()
    const frames = []
    createElement.mockImplementation((tag) => {
      const element = tag === 'a' ? anchor : realCreateElement(tag)
      if (tag === 'iframe') {
        frames.push(element)
        Object.defineProperty(element, 'contentWindow', {
          value: { print, focus: vi.fn(), addEventListener: vi.fn(), close: vi.fn() },
        })
      }
      return element
    })

    await useGradidoCard().printCardSheet()

    const doc = frames[0].contentDocument
    expect(doc.querySelectorAll('img')).toHaveLength(10)
    expect([...doc.querySelectorAll('img')].every((i) => i.src.includes('card'))).toBe(true)
    const style = doc.querySelector('style').textContent
    expect(style).toContain('85.6mm')
    // Without border-box the padding is added on top and the sheet becomes 248.8 x 324 mm,
    // so the right column and the bottom row are cut off on A4.
    expect(style).toContain('box-sizing: border-box')
    expect(print).toHaveBeenCalled()

    // The frame is removed on afterprint, which a stubbed listener never fires -- so the
    // test clears it up itself. Left attached, it breaks the environment teardown.
    frames.forEach((frame) => frame.remove())
  })

  it('says so when a picture of the card cannot be loaded', async () => {
    mockDrawGradidoCard.mockRejectedValueOnce(
      new Error('cannot load image: /img/brand/gradido-logo.png'),
    )

    const image = await useGradidoCard().downloadCard()

    expect(mockToastError).toHaveBeenCalledWith('cannot load image: /img/brand/gradido-logo.png')
    expect(anchor.click).not.toHaveBeenCalled()
    expect(image).toBeNull()
  })

  // Two draws, two pictures. The preview is on screen, where the card is about 24 rem wide
  // and the picture a tenth of that -- the everyday rendition is past what any screen shows,
  // and it is in the store already. Fetching the large one for it would put a query on every
  // visit to the settings page, because this section sits on the tab it opens with.
  describe('which picture is used', () => {
    it('takes the everyday picture for the preview, and asks the server for nothing', async () => {
      const { drawCard } = useGradidoCard()

      await drawCard({ preview: true })

      expect(mockQuery).not.toHaveBeenCalled()
      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ picture: 'data:image/jpeg;base64,SMALLPICTURE' }),
      )
    })

    it('fetches the large picture for what goes on paper', async () => {
      const { drawCard } = useGradidoCard()

      await drawCard()

      expect(mockQuery).toHaveBeenCalled()
      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ picture: 'data:image/jpeg;base64,BASE64PICTURE' }),
      )
    })

    it('draws the preview without a picture when there is none', async () => {
      storeState.avatar = null
      const { drawCard } = useGradidoCard()

      await drawCard({ preview: true })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(expect.objectContaining({ picture: null }))
      storeState.avatar = 'SMALLPICTURE'
    })
  })

  // The lines are typed for a print run and travel from the field to the card. Both ways to
  // a card carry them, or a member would download something other than what they saw.
  describe('the contact lines', () => {
    it('carries them into the card, under the heading', async () => {
      const { drawCard } = useGradidoCard()

      await drawCard({ contact: ['bernd@gradido.net'] })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({
          contact: ['bernd@gradido.net'],
          contactHeading: 'gradido-card.contact',
        }),
      )
    })

    it('leaves the heading out when it is not wanted', async () => {
      const { drawCard } = useGradidoCard()

      await drawCard({ contact: ['bernd@gradido.net'], heading: false })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ contactHeading: '' }),
      )
    })

    it('carries the decision to the download and to the sheet', async () => {
      const { downloadCard, printCardSheet } = useGradidoCard()

      await downloadCard({ contact: ['a@b.de'], heading: false })
      await printCardSheet({ contact: ['a@b.de'], heading: false })

      for (const call of mockDrawGradidoCard.mock.calls) {
        expect(call[0].contactHeading).toBe('')
      }
    })

    it('carries them on the download', async () => {
      const { downloadCard } = useGradidoCard()

      await downloadCard({ contact: ['bernd@gradido.net'] })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ contact: ['bernd@gradido.net'] }),
      )
    })

    it('carries them onto the sheet', async () => {
      const { printCardSheet } = useGradidoCard()

      await printCardSheet({ contact: ['+49 7071 123456'] })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ contact: ['+49 7071 123456'] }),
      )
    })
  })

  /**
   * A card is handed to strangers, so whether the real name travels with it is the holder's
   * decision (Bernd, 27.08.2026). Off, the alias takes the name line and the labelled line
   * that used to carry it goes.
   *
   * ⛔ These tests are here rather than only on the checkbox, because the ways the name can
   * come back in are all in THIS file: the disc's letters and the file name of the download.
   * A decision honoured on the big line and broken in two small ones is not honoured.
   */
  describe('a card without the real name', () => {
    it('puts the alias where the name stands, bare, and drops the labelled line', async () => {
      await useGradidoCard().drawCard({ realName: false })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'bernd', alias: 'bernd', showAliasLine: false }),
      )
    })

    it('keeps the name and the line when it is not switched off', async () => {
      await useGradidoCard().drawCard()

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Bernd Hückstädt', showAliasLine: true }),
      )
    })

    // ⛔ "BH" beside an alias is the real name in two letters, handed to the same stranger.
    // The colour goes on hashing the real initials (AS-010), so no member's disc changes
    // colour when they hide their name -- and their already printed cards stay in step.
    it('takes the disc letters from the alias, and leaves its colour alone', async () => {
      await useGradidoCard().drawCard({ realName: false })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ initials: 'BE', colorSeed: 'BH' }),
      )
    })

    // The file name is what a print shop reads off the file, so it follows the card.
    it('names the downloaded file after the alias, not after the member', async () => {
      await useGradidoCard().downloadCard({ realName: false })

      expect(anchor.download).toBe('Gradido bernd.png')
    })

    it('carries the decision to the sheet as well', async () => {
      await useGradidoCard().printCardSheet({ realName: false })

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'bernd', showAliasLine: false }),
      )
    })
  })

  /**
   * The disc shows the first two letters of the user name on every card, with the real name
   * printed or without it: whoever is handed the card meets those two letters in their own
   * wallet after the first booking (Bernd, 17.09.2026). The colour keeps hashing the real
   * initials (AS-010), so a new user name changes the letters and leaves the colour.
   *
   * Until then the card showed the real initials while it printed the real name. The test
   * that held that rule went with it.
   */
  describe('the disc without a picture', () => {
    it('shows the user name letters while the real name is printed, too', async () => {
      await useGradidoCard().drawCard()

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Bernd Hückstädt', initials: 'BE', colorSeed: 'BH' }),
      )
    })

    it('follows a new user name and keeps its colour', async () => {
      storeState.username = 'sonnenblume'
      try {
        await useGradidoCard().drawCard()
      } finally {
        storeState.username = 'bernd'
      }

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ initials: 'SO', colorSeed: 'BH' }),
      )
    })

    // A name of one or two characters predates the length rule. The address falls back to the
    // Gradido ID, while every other member's wallet letters the circle from the name as
    // stored -- and the card has to show what they see.
    it('letters a short stored name from the name, not from the address fallback', async () => {
      storeState.username = 'Bo'
      try {
        await useGradidoCard().drawCard()
      } finally {
        storeState.username = 'bernd'
      }

      expect(mockDrawGradidoCard).toHaveBeenCalledWith(
        expect.objectContaining({ alias: 'uuid-1', initials: 'BO', colorSeed: 'BH' }),
      )
    })
  })
})
