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
          code: 'c0de',
          codeCommunityUuid: 'f1e2',
          project: 'garden',
          guarantor: '17.seal',
          referrer: 'bibi',
        }),
      ),
    ).toBe('/register/c0de?codeCommunityUuid=f1e2&project=garden&guarantor=17.seal&referrer=bibi')
  })

  it('drops a community without its code, and what is no part of the way', () => {
    const attrs = { codeCommunityUuid: 'f1e2', project: '', token: 'secret', redirect: '/x' }
    expect(address(authWay('/login', attrs))).toBe('/login')
  })
})
