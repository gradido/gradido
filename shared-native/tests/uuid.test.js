const { describe, it } = require('node:test')
const { strict: assert } = require('node:assert')
const { uuidFromString, uuidToString } = require('../')

const text = '019e347c-540a-73d2-9886-7fece00d5a2e'
const bytes = Buffer.from('019e347c540a73d298867fece00d5a2e', 'hex')

describe('uuid', () => {
  it('converts a string to its bytes, any case', () => {
    assert.deepEqual(uuidFromString(text), bytes)
    assert.deepEqual(uuidFromString(text.toUpperCase()), bytes)
  })
  it('converts bytes to the lowercase string', () => {
    assert.equal(uuidToString(bytes), text)
  })
  it('answers null for a string that is no uuid', () => {
    assert.equal(uuidFromString(''), null)
    assert.equal(uuidFromString(`${text}0`), null)
    assert.equal(uuidFromString(text.replace('-', 'x')), null)
    assert.equal(uuidFromString(text.replace('a', 'g')), null)
    // š is U+0161: latin1 would keep only its low byte, an 'a'
    assert.equal(uuidFromString(text.replace('a', String.fromCharCode(0x161))), null)
  })
  it('throws for bytes of another size', () => {
    assert.throws(() => uuidToString(Buffer.alloc(15)), TypeError)
  })
})
