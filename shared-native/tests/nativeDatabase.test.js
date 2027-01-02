// AI-GENERATED — not an architecture reference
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

// the readiness hook's budget, and each attempt's: timeoutMs bounds every single wait, and a
// connection waits up to four times (connect, greeting, login sent, its answer)
const HOOK_MS = 65_000
const WAIT_MS = 1_000
const ATTEMPT_MS = 4 * WAIT_MS
const PAUSE_MS = 1_000
// Bun's node:test ignores a hook's timeout: this file's default instead
if (process.versions.bun) {
  require('bun:test').setDefaultTimeout(HOOK_MS)
}

async function waitForServer() {
  if (!native.hasNativeMysql || !user) {
    return
  }
  // a second short of the hook's timeout, so the last error is the one reported
  const deadline = Date.now() + HOOK_MS - 1_000
  while (true) {
    const db = new native.NativeDatabase({ ...options, timeoutMs: WAIT_MS })
    try {
      await db.serverVersion()
      return
    } catch (error) {
      if (Date.now() + PAUSE_MS + ATTEMPT_MS > deadline) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    } finally {
      db.close()
    }
  }
}

describe('NativeDatabase', () => {
  // like AppDatabase's retries: on its first start in CI the MariaDB container sets the database
  // up with networking off, and its published port takes connections and closes them
  before(waitForServer, { timeout: HOOK_MS })

  it('is native where the pinned LibreSSL builds', () => {
    // build.zig's trilogyBuilds, in Node's names: Node on Linux runs on glibc or musl only
    const builds =
      ['x64', 'ia32', 'arm64', 'riscv64'].includes(process.arch) &&
      ['linux', 'darwin'].includes(process.platform)
    assert.equal(native.hasNativeMysql, builds)
    assert.equal(typeof native.NativeDatabase, native.hasNativeMysql ? 'function' : 'undefined')
  })

  it('rejects a refused connection', { skip: !native.hasNativeMysql }, async () => {
    const db = new native.NativeDatabase({ ...options, host: '127.0.0.1', user: 'x', port: 1 })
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
    assert.throws(() => new native.NativeCommunityQueries({}), /Expected a NativeDatabase/)
    assert.throws(() => new native.NativeContributionQueries({}), /Expected a NativeDatabase/)
    assert.throws(() => new native.NativeCreationGroupsQueries({}), /Expected a NativeDatabase/)
  })

  it('takes only positive integers as user ids', { skip: !native.hasNativeMysql }, () => {
    const db = new native.NativeDatabase({ ...options, user: 'x' })
    const contributions = new native.NativeContributionQueries(db)
    const creationGroups = new native.NativeCreationGroupsQueries(db)
    for (const userId of [0, -1, 1.5, 2 ** 32, '1', undefined]) {
      assert.throws(() => contributions.openCreationSums(userId, 0, 1n, true), /userId/)
      assert.throws(() => creationGroups.newestCreationGroupIdForUser(userId), /userId/)
    }
  })

  it('takes only a positive integer as authenticationTimeoutMs', {
    skip: !native.hasNativeMysql,
  }, () => {
    const db = new native.NativeDatabase({ ...options, user: 'x' })
    for (const timeoutMs of [undefined, 0, -1, 1.5, 2 ** 32, '600000']) {
      assert.throws(
        () => new native.NativeCommunityQueries(db, timeoutMs),
        /authenticationTimeoutMs/,
      )
    }
  })

  it('refuses arguments openCreationSums cannot use', { skip: !native.hasNativeMysql }, () => {
    const db = new native.NativeDatabase({ ...options, user: 'x' })
    const queries = new native.NativeContributionQueries(db)
    assert.throws(() => queries.openCreationSums(1, undefined, 1n, true), /startMs/)
    assert.throws(() => queries.openCreationSums(1, 0, 1, true), /max/)
    assert.throws(() => queries.openCreationSums(1, 0, 1n), /includePending/)
  })
})
