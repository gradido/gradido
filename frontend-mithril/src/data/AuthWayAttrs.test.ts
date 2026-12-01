// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import m from 'mithril'
import { authWay } from './AuthWayAttrs'

const address = (way: ReturnType<typeof authWay>) => m.buildPathname(way.href, way.params)

describe('authWay', () => {
  it('leads to the page alone where the way carries nothing', () => {
    expect(address(authWay('/register', {}))).toBe('/register')
  })

  it('puts the code into the path, and its community and the rest into the query', () => {
    expect(
      address(
        authWay('/register', {
          code: '0123456789abcdef0123c0de',
          codeCommunityUuid: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
          project: 'garden',
          guarantor: '17.seal-AAAA_BBBB_CCCC_DD',
          referrer: 'bibi',
        }),
      ),
    ).toBe(
      '/register/0123456789abcdef0123c0de?codeCommunityUuid=f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9&project=garden&guarantor=17.seal-AAAA_BBBB_CCCC_DD&referrer=bibi',
    )
  })

  it('drops a community without its code, and what is no part of the way', () => {
    const attrs = { codeCommunityUuid: 'f1e2', project: '', token: 'secret', redirect: '/x' }
    expect(address(authWay('/login', attrs))).toBe('/login')
  })

  it('drops a code no link has, and its community with it', () => {
    const attrs = { code: '../admin', codeCommunityUuid: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9' }
    expect(address(authWay('/register', attrs))).toBe('/register')
  })

  it('drops a project, a guarantor code or a name of a shape none has, and keeps the rest', () => {
    const attrs = {
      code: '0123456789abcdef0123c0de',
      project: 'p'.repeat(33),
      guarantor: '17.seal',
      referrer: 'no name',
    }
    expect(address(authWay('/register', attrs))).toBe('/register/0123456789abcdef0123c0de')
  })

  it('keeps the code where the community is none', () => {
    const attrs = { code: 'CL-0123456789abcdef0123c0de', codeCommunityUuid: 'f1e2' }
    expect(address(authWay('/login', attrs))).toBe('/login/CL-0123456789abcdef0123c0de')
  })
})
