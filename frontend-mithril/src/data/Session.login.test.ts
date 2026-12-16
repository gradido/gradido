// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, mock } from 'bun:test'
import '../../test/browserStub'
import { BIBI, member } from '../../test/member'

const request = mock((..._asked: unknown[]) =>
  Promise.resolve({ success: true, value: { updateUserInfos: true } }),
)
mock.module('@/graphql/client', () => ({ request }))
// whether the language is shown, or another choice came while its texts did
let applied = true
mock.module('@/i18n', () => ({
  setLocale: mock(() => Promise.resolve(applied)),
  t: (key: string) => key,
}))

const { session } = await import('./Session')

beforeEach(() => {
  request.mockClear()
  session.set({ ...session.state, member: null, language: 'fr', preLoginLanguage: 'fr' })
})

describe('session.login', () => {
  it('saves to the account the language chosen before', async () => {
    applied = true
    await session.login({ ...member(BIBI), language: 'de' })
    expect(session.state.member?.gradidoID).toBe(BIBI)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][1]).toEqual({ locale: 'fr' })
  })

  it('saves nothing where another language was chosen meanwhile: that choice saves itself', async () => {
    applied = false
    await session.login({ ...member(BIBI), language: 'de' })
    expect(session.state.member?.gradidoID).toBe(BIBI)
    expect(request).not.toHaveBeenCalled()
  })

  it('keeps the member, and takes the language of the account', async () => {
    session.set({
      member: null,
      language: 'en',
      preLoginLanguage: null,
      firstLoginClosed: null,
      mapInvitationShown: false,
    })
    await session.login(member(BIBI))
    expect(session.state.member?.gradidoID).toBe(BIBI)
    expect(session.state.language).toBe('de')
  })

  it('opens the windows of the first logins again that were closed before it', async () => {
    session.closeFirstLoginWindow('alias')
    expect(session.state.firstLoginClosed?.windows).toEqual(['alias'])
    await session.login(member(BIBI))
    expect(session.state.firstLoginClosed).toBeNull()
  })

  it('keeps the closed windows closed for the day, and opens them the next', () => {
    session.closeFirstLoginWindow('alias')
    session.closeFirstLoginWindow('alias')
    expect(session.closedFirstLoginWindows).toEqual(['alias'])
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString()
    session.set({ ...session.state, firstLoginClosed: { on: yesterday, windows: ['alias'] } })
    expect(session.closedFirstLoginWindows).toEqual([])
    // a window closed today starts the day anew, without yesterday's
    session.closeFirstLoginWindow('firstCreation')
    expect(session.closedFirstLoginWindows).toEqual(['firstCreation'])
  })

  it('lets the first creation come again after an invitation onto the map before it', async () => {
    session.setMapInvitationShown()
    expect(session.state.mapInvitationShown).toBe(true)
    await session.login(member(BIBI))
    expect(session.state.mapInvitationShown).toBe(false)
  })

  it('keeps a language chosen before it, once', async () => {
    applied = true
    await session.login(member(BIBI))
    expect(session.state.language).toBe('fr')
    expect(session.state.preLoginLanguage).toBeNull()
  })
})
