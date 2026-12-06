// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { ownPathSchema } from './Path.schema'

const MAP =
  '/matching/karte?with=1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d&community=9f8e7d6c-5b4a-4c3d-9e2f-1a0b9c8d7e6f'

describe('a page of this site', () => {
  it.each([
    ['a page', '/overview'],
    ['the start', '/'],
    ['a page with its query', MAP],
    ['a page with a hash', '/contributions/own-contributions/1#contributionListItem-12'],
    ['a page with a colon further in', '/redeem/CL-abc?note=a:b'],
    ['a page of the admin interface with its query', '/user?query=bibi'],
    ['the longest taken', `/${'a'.repeat(511)}`],
  ])('is taken as it came: %s', (_name, path) => {
    expect(v.parse(ownPathSchema, path)).toBe(path)
  })

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a number', 42],
    // Mithril would take `:30` for a parameter's name, and `m.route.set` throw
    ['two colons with a name between', '/send/bibi?at=10:30:00'],
    ['a list of addresses', ['/overview', '/send']],
    ['an object', { path: '/overview' }],
    ['an empty address', ''],
    ['an address with a protocol', 'https://example.org/overview'],
    ['an address with a protocol and no slashes', 'javascript:alert(1)'],
    ['a mail address', 'mailto:somebody@example.org'],
    ['another host, as a browser spells it', '//example.org/overview'],
    ['three slashes', '///example.org'],
    ['a path that does not start at the root', 'matching/karte'],
    ['a dot path', './overview'],
    ['a backslash right behind the slash', '/\\example.org'],
    ['a backslash further in', '/overview\\..\\x'],
    ['a tab between two slashes', '/\t/example.org'],
    ['a line feed', '/\n/example.org'],
    ['a carriage return', '/\r/example.org'],
    ['a space', '/over view'],
    ['a space at the end', '/overview '],
    ['a NUL', '/overview\u0000'],
    ['a DEL', '/overview\u007f'],
    ['one longer than the longest', `/${'a'.repeat(512)}`],
  ])('is never %s', (_name, value) => {
    expect(v.is(ownPathSchema, value)).toBe(false)
  })
})
