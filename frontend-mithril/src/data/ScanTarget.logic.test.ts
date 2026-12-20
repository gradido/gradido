// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { scanTarget } from './ScanTarget.logic'

const OWN_HOSTS = ['community.gradido.net', 'www.gradido.net']

describe('scanTarget', () => {
  it.each([
    ['https://community.gradido.net/dk/AbC123', 'thankYouCard', '/dk/AbC123'],
    ['https://www.gradido.net/redeem/f00ba1', 'cheque', '/redeem/f00ba1'],
    ['http://Community.Gradido.net/U/bibi/', 'gradidoCard', '/u/bibi'],
    ['https://community.gradido.net/dk/abc?x=1#y', 'thankYouCard', '/dk/abc'],
    // typed by hand
    ['community.gradido.net/dk/abc', 'thankYouCard', '/dk/abc'],
    [' /dk/abc ', 'thankYouCard', '/dk/abc'],
    ['redeem/f00?x=1', 'cheque', '/redeem/f00'],
  ])('%s is of this community', (text, kind, path) => {
    expect(scanTarget(text, OWN_HOSTS)).toEqual({ kind, path } as ReturnType<typeof scanTarget>)
  })

  it.each([
    ['https://markt.example.org/dk/abc?x=1', 'https://markt.example.org/dk/abc?x=1'],
    ['markt.example.org/u/bibi', 'https://markt.example.org/u/bibi'],
    ['markt.example.org:8443/u/bibi', 'https://markt.example.org:8443/u/bibi'],
    ['http://192.168.1.5:3000/u/bibi', 'http://192.168.1.5:3000/u/bibi'],
    ['https://community.gradido.net:8443/dk/abc', 'https://community.gradido.net:8443/dk/abc'],
    // the host the browser would go to, not the one it looks like
    [
      'https://community.gradido.net@evil.example/dk/abc',
      'https://community.gradido.net@evil.example/dk/abc',
    ],
  ])('%s is of another', (text, href) => {
    expect(scanTarget(text, OWN_HOSTS)?.foreign?.href).toBe(href)
  })

  it('knows its own host by the port as well', () => {
    const own = { kind: 'gradidoCard', path: '/u/bibi' } as const
    expect(scanTarget('localhost:3000/u/bibi', ['localhost:3000'])).toEqual(own)
    expect(scanTarget('http://localhost:3000/u/bibi', ['localhost:3000'])).toEqual(own)
  })

  it.each([
    '',
    '  ',
    'Vielen Dank!',
    'WIFI:S:shop;;',
    'https://community.gradido.net/dk',
    'https://community.gradido.net/dk/',
    'https://community.gradido.net/dk/abc/more',
    'https://community.gradido.net/overview',
    'https://community.gradido.net/x/dk/abc',
    'javascript:alert(1)//dk/abc',
    'javascript:/dk/abc',
    'data:text/html,/dk/abc',
    'ftp://community.gradido.net/dk/abc',
  ])('"%s" is none', (text) => {
    expect(scanTarget(text, OWN_HOSTS)).toBeUndefined()
  })
})
