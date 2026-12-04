// AI-GENERATED — not an architecture reference
// Bun's node:test ignores a hook's timeout; this file's default, for waitForServer below
if (process.versions.bun) {
  require('bun:test').setDefaultTimeout(65_000)
}
const { before, describe, it } = require('node:test')
const { strict: assert } = require('node:assert')
const net = require('node:net')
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

async function waitForServer() {
  if (!native.hasNativeMysql || !user) {
    return
  }
  for (let attempt = 1; ; attempt++) {
    const db = new native.NativeDatabase(options)
    try {
      await db.serverVersion()
      return
    } catch (error) {
      if (attempt === 60) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 1000))
    } finally {
      db.close()
    }
  }
}

describe('NativeDatabase', () => {
  // like AppDatabase's retries: on its first start in CI the MariaDB container sets the database
  // up with networking off, and its published port takes connections and closes them
  before(waitForServer, { timeout: 65_000 })

  it('is native where the pinned LibreSSL builds', () => {
    // build.zig's trilogyBuilds, in Node's names: Node on Linux runs on glibc or musl only
    const builds =
      ['x64', 'ia32', 'arm64', 'riscv64'].includes(process.arch) &&
      ['linux', 'darwin'].includes(process.platform)
    assert.equal(native.hasNativeMysql, builds)
    assert.equal(typeof native.NativeDatabase, native.hasNativeMysql ? 'function' : 'undefined')
  })

  it('rejects a refused connection', { skip: !native.hasNativeMysql }, async () => {
    const db = new native.NativeDatabase({ ...options, user: 'x', port: 1 })
    await assert.rejects(db.serverVersion(), /connect: TRILOGY_SYSERR/)
  })

  it('gives up on a server that never answers', { skip: !native.hasNativeMysql }, async () => {
    // takes the connection and sends no greeting
    const silent = net.createServer()
    await new Promise((resolve) => silent.listen(0, '127.0.0.1', resolve))
    try {
      const { port } = silent.address()
      const db = new native.NativeDatabase({
        ...options,
        host: '127.0.0.1',
        user: 'x',
        port,
        timeoutMs: 200,
      })
      const start = Date.now()
      // a new connection is not tried again (withConnection), so the timeout runs once
      await assert.rejects(db.serverVersion(), /connect: TRILOGY_TIMEOUT/)
      assert.ok(Date.now() - start < 2000)
    } finally {
      silent.close()
    }
  })

  it('takes timeoutMs only as an integer from 1 to 600000', {
    skip: !native.hasNativeMysql,
  }, () => {
    for (const timeoutMs of [0, 1.5, 600001, '200']) {
      assert.throws(
        () => new native.NativeDatabase({ ...options, user: 'x', timeoutMs }),
        /timeoutMs/,
      )
    }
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
