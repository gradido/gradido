const { describe, it } = require('node:test')
const { strict: assert } = require('node:assert')
const { hasNativeMysql, mysqlServerVersion } = require('../')

// CI starts MariaDB from docker-compose.yml (root without password); elsewhere DB_USER asks for it
const user = process.env.DB_USER ?? (process.env.CI ? 'root' : undefined)
const options = {
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user,
  password: process.env.DB_PASSWORD ?? '',
}

describe('mysqlServerVersion', () => {
  it('is native everywhere but on Windows', () => {
    assert.equal(hasNativeMysql, process.platform !== 'win32')
  })

  it('throws where it is not built', { skip: hasNativeMysql }, () => {
    assert.throws(() => mysqlServerVersion(options), /Not available/)
  })

  it('reports a refused connection as TRILOGY_SYSERR', { skip: !hasNativeMysql }, () => {
    assert.throws(() => mysqlServerVersion({ ...options, user: 'x', port: 1 }), {
      code: 'TRILOGY_SYSERR',
    })
  })

  it('answers the server version', { skip: !hasNativeMysql || !user }, () => {
    assert.match(mysqlServerVersion(options), /^\d+\.\d+\.\d+/)
  })

  it("passes the server's refusal on as TRILOGY_ERR", { skip: !hasNativeMysql || !user }, () => {
    assert.throws(() => mysqlServerVersion({ ...options, password: 'not the password' }), {
      code: 'TRILOGY_ERR',
      message: /Access denied/,
    })
  })
})
