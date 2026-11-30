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
mock.module('@/i18n', () => ({ setLocale: mock(() => Promise.resolve(applied)) }))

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

  it('keeps the member and the page to go on to, and takes the language of the account', async () => {
    session.set({
      member: null,
      language: 'en',
      redirectPath: '/send?art=email',
      preLoginLanguage: null,
    })
    await session.login(member(BIBI))
    expect(session.state.member?.gradidoID).toBe(BIBI)
    expect(session.state).toMatchObject({ language: 'de', redirectPath: '/send?art=email' })
  })

  it('keeps a language chosen before it, once', async () => {
    applied = true
    await session.login(member(BIBI))
    expect(session.state.language).toBe('fr')
    expect(session.state.preLoginLanguage).toBeNull()
  })
})
