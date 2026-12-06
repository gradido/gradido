// AI-GENERATED — not an architecture reference
const { describe, it } = require('node:test')
const { strict: assert } = require('node:assert')
const { createHmac } = require('node:crypto')
const { AuthContext, JWT_LEEWAY_SECONDS, JwtSigner } = require('../')

const SECRET = 'secret123'
// the AuthContext calls the Date.now it captured at load: the tests take the real time. Where a second
// passing between this and the call would turn the answer, the limit is tested with MARGIN.
const NOW = Math.floor(Date.now() / 1000)
const MARGIN = 10
const nowSeconds = () => Math.floor(Date.now() / 1000)
// bytes of issuer and audience: a url of 255 bytes and a path appended to it
const MAX = 255 + 16
const LEEWAY = JWT_LEEWAY_SECONDS
const USER = '3d813cbb-47fb-42ba-91df-831e1593ac29'

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const decode = (segment) => JSON.parse(Buffer.from(segment, 'base64url').toString())
const ISS = 'https://community.example'
const AUD = 'https://community.example/'
const payload = (overrides = {}) => ({
  iss: ISS,
  sub: USER,
  aud: AUD,
  exp: NOW + 600,
  ...overrides,
})
const context = (signer, overrides = {}) =>
  new AuthContext({ issuer: ISS, audience: AUD, durationSeconds: 600, signer, ...overrides })
const signRaw = (header, body, algorithm = 'sha256') =>
  `${header}.${body}.${createHmac(algorithm, SECRET).update(`${header}.${body}`).digest('base64url')}`

for (const [type, alg, algorithm] of [
  ['HS256', 'HS256', 'sha256'],
  ['HS512', 'HS512', 'sha512'],
]) {
  describe(`JwtSigner ${alg}`, () => {
    const signer = new JwtSigner(SECRET, type)

    it('writes the header JSON.stringify writes, and the HMAC of the secret as utf8', () => {
      const [header, body, signature] = signer.createJwtToken(payload({ iat: NOW })).split('.')
      assert.equal(header, b64({ alg, typ: 'JWT' }))
      assert.deepEqual(decode(body), payload({ iat: NOW }))
      assert.equal(
        signature,
        createHmac(algorithm, SECRET).update(`${header}.${body}`).digest('base64url'),
      )
    })

    it('verifies its own token in an auth context', () => {
      const result = context(signer).verifyUserToken(signer.createJwtToken(payload()))
      assert.deepEqual(result, { success: true, value: USER })
    })
  })
}

describe('JwtSigner.createJwtToken', () => {
  const signer = new JwtSigner(SECRET, 'HS256')

  it('writes the claims in the order of jwtPayloadSchema, uuids lowercase, strings escaped', () => {
    const jti = 'B0A4A1F5-8F4E-4B0C-9A3E-2D5C6F7A8B9C'
    const token = signer.createJwtToken({
      jti,
      iat: NOW,
      exp: NOW + 1,
      aud: 'a"\\b',
      sub: USER.toUpperCase(),
      iss: 'i',
    })
    assert.equal(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
      JSON.stringify({
        iss: 'i',
        sub: USER,
        aud: 'a"\\b',
        exp: NOW + 1,
        iat: NOW,
        jti: jti.toLowerCase(),
      }),
    )
  })

  it('fits claims of the longest allowed length that all need escaping into its scratch memory', () => {
    const iss = '"'.repeat(MAX)
    const aud = '\u0001'.repeat(MAX)
    const body = decode(signer.createJwtToken(payload({ iss, aud })).split('.')[1])
    assert.equal(body.iss, iss)
    assert.equal(body.aud, aud)
  })

  it('takes the dlt-connector as subject', () => {
    assert.equal(
      decode(signer.createJwtToken(payload({ sub: 'dlt-connector' })).split('.')[1]).sub,
      'dlt-connector',
    )
  })

  for (const [name, overrides] of [
    ['a subject that is neither uuid v4 nor dlt-connector', { sub: 'some-service' }],
    ['a uuid of version 1', { sub: '3d813cbb-47fb-12ba-91df-831e1593ac29' }],
    ['an exp that is no integer', { exp: 1.5 }],
    ['an exp of 0', { exp: 0 }],
    ['an exp as string', { exp: '1' }],
    ['a jti that is no uuid', { jti: 'abc' }],
    ['an empty issuer', { iss: '' }],
    ['an audience past the limit', { aud: 'a'.repeat(MAX + 1) }],
  ]) {
    it(`throws for ${name}`, () => {
      assert.throws(() => signer.createJwtToken(payload(overrides)), TypeError)
    })
  }

  it('throws for a signing type that is not implemented, naming it', () => {
    for (const type of ['HS384', 'hs256', 'HS256 ', '']) {
      assert.throws(() => new JwtSigner(SECRET, type), {
        message: new RegExp(`'${type}' not implemented yet`),
      })
    }
    assert.throws(
      () => new JwtSigner(SECRET, 'H'.repeat(17)),
      /longer than 16 bytes not implemented yet/,
    )
  })

  it('throws for an empty secret', () => {
    assert.throws(() => new JwtSigner('', 'HS256'), /secret not to be empty/)
  })

  it('takes the signing type only as string', () => {
    for (const type of [0, 1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 32]) {
      assert.throws(() => new JwtSigner(SECRET, type), TypeError)
    }
  })
})

describe('AuthContext', () => {
  it('keeps issuer, audience, duration and signer', () => {
    const signer = new JwtSigner(SECRET, 'HS256')
    const authContext = context(signer)
    assert.equal(authContext.issuer, ISS)
    assert.equal(authContext.audience, AUD)
    assert.equal(authContext.durationSeconds, 600)
    assert.equal(authContext.signer, signer)
  })

  for (const [name, overrides] of [
    ['a signer that is no JwtSigner', { signer: SECRET }],
    ['an empty issuer', { issuer: '' }],
    ['an audience past the limit', { audience: 'a'.repeat(MAX + 1) }],
    ['an issuer with a quote', { issuer: 'https://a.example/"' }],
    ['an audience with a backslash', { audience: 'https://a.example/\\' }],
    ['an issuer with a control character', { issuer: 'https://a.example/\n' }],
    ['a duration of 0', { durationSeconds: 0 }],
    ['a duration that is no integer', { durationSeconds: 1.5 }],
  ]) {
    it(`throws for ${name}`, () => {
      assert.throws(() => context(new JwtSigner(SECRET, 'HS256'), overrides), TypeError)
    })
  }
})

describe('AuthContext.createUserToken', () => {
  const authContext = context(new JwtSigner(SECRET, 'HS256'))

  it('writes iss and aud of the context, the subject lowercase, iat now and exp after the duration', () => {
    const before = nowSeconds()
    const [header, body, signature] = authContext.createUserToken(USER.toUpperCase()).split('.')
    const after = nowSeconds()
    const claims = decode(body)
    assert.deepEqual(Object.keys(claims), ['iss', 'sub', 'aud', 'exp', 'iat'])
    assert.deepEqual(
      { iss: claims.iss, sub: claims.sub, aud: claims.aud },
      { iss: ISS, sub: USER, aud: AUD },
    )
    assert.ok(claims.iat >= before && claims.iat <= after, `iat ${claims.iat}`)
    assert.equal(claims.exp - claims.iat, 600)
    assert.equal(
      signature,
      createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url'),
    )
  })

  it('takes exactly one argument', () => {
    assert.throws(() => authContext.createUserToken(USER, 1), TypeError)
    assert.throws(() => authContext.verifyUserToken('a.b.c', 1), TypeError)
  })

  it('throws for a subject that is neither uuid v4 nor dlt-connector', () => {
    assert.throws(() => authContext.createUserToken('some-service'), TypeError)
    assert.throws(() => authContext.createUserToken(42), TypeError)
  })
})

describe('AuthContext.verifyUserToken', () => {
  const signer = new JwtSigner(SECRET, 'HS256')
  const authContext = context(signer)
  const header = b64({ alg: 'HS256', typ: 'JWT' })
  const verify = (token) => authContext.verifyUserToken(token)
  const errorName = (token) => verify(token).error?.name

  it('refuses a wrong segment count', () => {
    for (const token of ['', 'abc', 'a.b', 'a.b.c.d', `${signRaw(header, b64(payload()))}.`]) {
      assert.equal(errorName(token), 'INVALID_JWT_TOKEN', token)
    }
  })

  it('compares the header as bytes and names both algorithms', () => {
    for (const other of [
      { alg: 'HS256' },
      { typ: 'JWT', alg: 'HS256' },
      { alg: 'HS512', typ: 'JWT' },
    ]) {
      const result = verify(signRaw(b64(other), b64(payload())))
      assert.equal(result.error.name, 'UNEXPECTED_FORMAT')
    }
    const { error } = verify(signRaw(b64({ alg: 'HS512', typ: 'JWT' }), b64(payload())))
    assert.match(error.message, /Expected HS256/)
    assert.match(error.message, /"alg":"HS512"/)
  })

  it('names the header without control bytes', () => {
    const header = Buffer.from('{"alg":"x\n\u0000\u001f\u007f"}').toString('base64url')
    const { error } = verify(signRaw(header, b64(payload())))
    assert.equal(error.name, 'UNEXPECTED_FORMAT')
    assert.match(error.message, /\{"alg":"x\?\?\?\?"\}$/)
  })

  it('refuses another key, an exchanged payload, an empty or truncated signature', () => {
    const token = signRaw(header, b64(payload()))
    const [, , signature] = token.split('.')
    assert.equal(
      errorName(new JwtSigner('another', 'HS256').createJwtToken(payload())),
      'INVALID_SIGNATURE',
    )
    assert.equal(
      errorName(`${header}.${b64(payload({ sub: 'dlt-connector' }))}.${signature}`),
      'INVALID_SIGNATURE',
    )
    assert.equal(errorName(`${header}.${b64(payload())}.`), 'INVALID_SIGNATURE')
    assert.equal(errorName(token.slice(0, -4)), 'INVALID_SIGNATURE')
  })

  it('refuses a payload that is no json or misses a claim', () => {
    assert.equal(
      errorName(signRaw(header, Buffer.from('no json').toString('base64url'))),
      'INVALID_JWT_TOKEN',
    )
    for (const claim of ['iss', 'sub', 'aud', 'exp']) {
      const body = payload()
      delete body[claim]
      assert.equal(errorName(signRaw(header, b64(body))), 'INVALID_JWT_TOKEN', claim)
    }
    for (const overrides of [
      { exp: '2026' },
      { exp: 1.5 },
      { exp: 0 },
      { iat: 0 },
      { sub: 'x' },
      { jti: 'x' },
    ]) {
      assert.equal(
        errorName(signRaw(header, b64(payload(overrides)))),
        'INVALID_JWT_TOKEN',
        JSON.stringify(overrides),
      )
    }
  })

  it('accepts iat, jti and claims it does not know', () => {
    const jti = 'b0a4a1f5-8f4e-4b0c-9a3e-2d5c6f7a8b9c'
    assert.equal(verify(signRaw(header, b64(payload({ iat: NOW, jti, extra: [1] })))).value, USER)
    assert.equal(verify(signRaw(header, b64(payload({ jti: null })))).value, USER)
    assert.equal(verify(signRaw(header, b64(payload({ sub: USER.toUpperCase() })))).value, USER)
  })

  // exact where the clock moving on keeps the answer, MARGIN where it would turn it
  it('takes iat and exp with the leeway', () => {
    const now = nowSeconds()
    assert.equal(verify(signRaw(header, b64(payload({ iat: now + LEEWAY })))).success, true)
    assert.equal(
      errorName(signRaw(header, b64(payload({ iat: now + LEEWAY + MARGIN })))),
      'INVALID_JWT_TOKEN',
    )
    assert.equal(
      verify(signRaw(header, b64(payload({ exp: now - LEEWAY + MARGIN })))).success,
      true,
    )
    const expired = verify(signRaw(header, b64(payload({ exp: now - LEEWAY - 1 }))))
    assert.equal(expired.error.name, 'EXPIRED_JWT_TOKEN')
    assert.match(expired.error.message, /expired since/)
  })

  it('refuses another issuer or audience, last and byte for byte, naming both', () => {
    for (const overrides of [
      { iss: 'https://other.example' },
      { aud: ISS },
      { aud: AUD.toUpperCase() },
    ]) {
      assert.equal(
        errorName(signRaw(header, b64(payload(overrides)))),
        'FOREIGN_ISSUER_OR_AUDIENCE',
        JSON.stringify(overrides),
      )
    }
    const { error } = verify(signRaw(header, b64(payload({ aud: 'https://other.example/' }))))
    assert.match(
      error.message,
      /expected iss https:\/\/community\.example and aud https:\/\/community\.example\/, got iss https:\/\/community\.example and aud https:\/\/other\.example\//,
    )
    // an expired token of another audience is refused as expired: iss and aud come last
    assert.equal(
      errorName(signRaw(header, b64(payload({ aud: ISS, exp: NOW - LEEWAY - 1 })))),
      'EXPIRED_JWT_TOKEN',
    )
  })

  it('refuses a token past the length limit without reading it', () => {
    assert.equal(errorName('a'.repeat(2049)), 'INVALID_JWT_TOKEN')
  })
})

describe('AuthContext.renewUserToken', () => {
  const signer = new JwtSigner(SECRET, 'HS256')
  const authContext = context(signer)

  it('returns the subject and a token for it issued now, without jti', () => {
    const jti = 'b0a4a1f5-8f4e-4b0c-9a3e-2d5c6f7a8b9c'
    const old = signer.createJwtToken(payload({ iat: NOW, jti }))
    const before = nowSeconds()
    const result = authContext.renewUserToken(old)
    const after = nowSeconds()
    assert.equal(result.success, true)
    assert.equal(result.value.subject, USER)
    const claims = decode(result.value.token.split('.')[1])
    assert.equal(claims.sub, USER)
    assert.equal(claims.jti, undefined)
    assert.ok(claims.iat >= before && claims.iat <= after, `iat ${claims.iat}`)
    assert.equal(claims.exp - claims.iat, 600)
  })

  it('issues nothing for a token of another audience', () => {
    const result = authContext.renewUserToken(signer.createJwtToken(payload({ aud: ISS })))
    assert.equal(result.error?.name, 'FOREIGN_ISSUER_OR_AUDIENCE')
  })

  // COMMUNITY_URL of 255 bytes (urlSchema) with the GMS path appended fits, so does the limit
  it('renews within its scratch memory with urls of the longest allowed length and HS512', () => {
    const big = context(new JwtSigner(SECRET, 'HS512'), {
      issuer: 'i'.repeat(MAX),
      audience: 'a'.repeat(MAX),
    })
    const token = big.createUserToken(USER)
    assert.ok(token.length <= 2048, `token of ${token.length} bytes`)
    const result = big.renewUserToken(token)
    assert.equal(result.success, true)
    assert.equal(result.value.subject, USER)
    assert.equal(big.verifyUserToken(result.value.token).value, USER)
  })

  it('names all four urls in full when they have the longest allowed length', () => {
    const signer = new JwtSigner(SECRET, 'HS512')
    const big = context(signer, { issuer: 'i'.repeat(MAX), audience: 'a'.repeat(MAX) })
    const foreign = signer.createJwtToken(payload({ iss: 'j'.repeat(MAX), aud: 'b'.repeat(MAX) }))
    const { error } = big.renewUserToken(foreign)
    assert.equal(error.name, 'FOREIGN_ISSUER_OR_AUDIENCE')
    for (const url of ['i', 'a', 'j', 'b'].map((c) => c.repeat(MAX))) {
      assert.ok(error.message.includes(url), 'url cut off')
    }
  })

  it('issues nothing for an invalid token', () => {
    const result = authContext.renewUserToken('a.b.c')
    assert.equal(result.success, false)
    assert.equal(result.error.name, 'UNEXPECTED_FORMAT')
  })
})
