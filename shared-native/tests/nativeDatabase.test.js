// AI-GENERATED — not an architecture reference
const { describe, it } = require('node:test')
const { strict: assert } = require('node:assert')
const native = require('../')

// CI starts MariaDB from docker-compose.yml (root without password); elsewhere DB_USER asks for it
const user = process.env.DB_USER ?? (process.env.CI ? 'root' : undefined)
const options = {
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user,
  password: process.env.DB_PASSWORD ?? '',
  database: '',
}

describe('NativeDatabase', () => {
  it('is native everywhere but on Windows', () => {
    assert.equal(native.hasNativeMysql, process.platform !== 'win32')
    assert.equal(typeof native.NativeDatabase, native.hasNativeMysql ? 'function' : 'undefined')
  })

  it('rejects a refused connection', { skip: !native.hasNativeMysql }, async () => {
    const db = new native.NativeDatabase({ ...options, user: 'x', port: 1 })
    await assert.rejects(db.serverVersion(), /connect: TRILOGY_SYSERR/)
  })

  it('answers the server version', { skip: !native.hasNativeMysql || !user }, async () => {
    const db = new native.NativeDatabase(options)
    assert.match(await db.serverVersion(), /^\d+\.\d+\.\d+/)
    db.close()
    await assert.rejects(db.serverVersion(), /closed/)
  })

  it("passes the server's refusal on", { skip: !native.hasNativeMysql || !user }, async () => {
    const db = new native.NativeDatabase({ ...options, password: 'not the password' })
    await assert.rejects(db.serverVersion(), /Access denied/)
  })

  it('takes queries only over a NativeDatabase', { skip: !native.hasNativeMysql }, () => {
    assert.throws(() => new native.NativeUserQueries({}), /Expected a NativeDatabase/)
  })
})
