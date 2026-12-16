// AI-GENERATED — not an architecture reference

import { request as httpRequest, IncomingHttpHeaders, Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import { sendAccountActivationEmail, sendResetPasswordEmail } from 'core'
import { AppDatabase, UserContact as DbUserContact } from 'database'
import { CONFIG } from '@/config'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'

// The mails are not sent; what matters is the link in them.
jest.mock('core', () => {
  const original = jest.requireActual('core')
  return {
    __esModule: true,
    ...original,
    sendAccountActivationEmail: jest.fn(async () => true),
    sendResetPasswordEmail: jest.fn(async () => true),
  }
})

/**
 * The lite wallet's sign-in on the server createServer builds, against a database: Bibi signs in
 * with a plain form, sees her page, and signs out again.
 */

let db: AppDatabase
let server: Server
let port: number

type Answer = { status: number; headers: IncomingHttpHeaders; body: string }

const ask = (
  path: string,
  {
    cookies = {},
    form,
    language,
  }: { cookies?: Record<string, string>; form?: Record<string, string>; language?: string } = {},
): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const body = form && new URLSearchParams(form).toString()
    const headers: Record<string, string> = {
      cookie: Object.entries(cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join('; '),
      ...(language ? { 'accept-language': language } : {}),
      ...(body
        ? {
            'content-type': 'application/x-www-form-urlencoded',
            'content-length': String(Buffer.byteLength(body)),
          }
        : {}),
    }
    const req = httpRequest(
      { host: '127.0.0.1', port, path, method: form ? 'POST' : 'GET', headers },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString(),
          }),
        )
      },
    )
    req.on('error', reject)
    req.end(body)
  })

/** The cookie of that name the answer sets, with its attributes. */
const setCookie = (answer: Answer, name: string): string | undefined =>
  answer.headers['set-cookie']?.find((line) => line.startsWith(`${name}=`))

const cookieValue = (line: string | undefined): string => line?.split(';')[0].split('=')[1] ?? ''

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  db = testEnv.db
  server = await listenOnFreePort(testEnv.app)
  port = (server.address() as AddressInfo).port
  await cleanDB()
  await userFactoryDrizzle(bibiBloxberg)
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe('lite wallet', () => {
  it('sends who is not signed in to the sign-in', async () => {
    const answer = await ask('/lite')
    expect(answer.status).toBe(303)
    expect(answer.headers.location).toBe('/lite/login')
  })

  describe('sign-in, own page, sign-out', () => {
    let csrf: string

    beforeAll(async () => {
      const page = await ask('/lite/login', { language: 'de-DE,de;q=0.9' })
      expect(page.status).toBe(200)
      expect(page.headers['cache-control']).toBe('no-store')
      expect(page.headers['content-type']).toBe('text/html; charset=utf-8')
      expect(page.body).toContain('<form method="post" action="/lite/login">')
      expect(page.body).toContain('<html lang="de">')
      const line = setCookie(page, 'lite_wallet_csrf')
      expect(line).toMatch(/Path=\/lite/)
      expect(line).toMatch(/HttpOnly/)
      expect(line).toMatch(/SameSite=Strict/)
      csrf = cookieValue(line)
      expect(page.body).toContain(`name="csrf" value="${csrf}"`)
    })

    it('takes no form without the token of the browser', async () => {
      const answer = await ask('/lite/login', {
        form: { email: 'bibi@bloxberg.de', password: 'Aa12345_', csrf: 'forged' },
        cookies: { lite_wallet_csrf: csrf },
      })
      expect(answer.status).toBe(200)
      expect(answer.body).toContain('The form has expired.')
      expect(setCookie(answer, 'lite_wallet_session')).toBeUndefined()
    })

    it('says a wrong password as an unknown address, and keeps the address, escaped', async () => {
      const email = '"><b>bibi@bloxberg.de'
      const answer = await ask('/lite/login', {
        form: { email, password: 'wrong', csrf },
        cookies: { lite_wallet_csrf: csrf },
      })
      expect(answer.body).toContain('No user with these credentials.')
      expect(answer.body).toContain('value="&quot;&gt;&lt;b&gt;bibi@bloxberg.de"')
      expect(setCookie(answer, 'lite_wallet_session')).toBeUndefined()
    })

    it('signs in, shows the page, and signs out', async () => {
      const signedIn = await ask('/lite/login', {
        form: { email: 'Bibi@Bloxberg.de ', password: 'Aa12345_', csrf },
        cookies: { lite_wallet_csrf: csrf },
      })
      expect(signedIn.status).toBe(303)
      expect(signedIn.headers.location).toBe('/lite')
      const session = setCookie(signedIn, 'lite_wallet_session')
      expect(session).toMatch(/HttpOnly/)
      expect(session).toMatch(/SameSite=Lax/)
      const cookies = { lite_wallet_csrf: csrf, lite_wallet_session: cookieValue(session) }

      // in Bibi's own language, whatever the browser asks for
      const own = await ask('/lite', { cookies, language: 'en' })
      expect(own.status).toBe(200)
      expect(own.body).toContain('Angemeldet als Bibi Bloxberg.')
      expect(setCookie(own, 'lite_wallet_session')).toBeDefined()

      const signedOut = await ask('/lite/logout', { form: { csrf }, cookies })
      expect(signedOut.status).toBe(303)
      expect(signedOut.headers.location).toBe('/lite/login')
      expect(setCookie(signedOut, 'lite_wallet_session')).toMatch(/Max-Age=0/)
    })
  })
})

describe('lite wallet, without an account yet', () => {
  let csrf: string
  const withToken = (form: Record<string, string>) => ({
    form: { ...form, csrf },
    cookies: { lite_wallet_csrf: csrf },
  })
  const codeOf = (link: string, path: string): string => {
    expect(link.startsWith(`${CONFIG.COMMUNITY_URL}/lite/${path}/`)).toBe(true)
    return link.split('/').pop() ?? ''
  }

  beforeAll(async () => {
    csrf = cookieValue(setCookie(await ask('/lite/register'), 'lite_wallet_csrf'))
  })

  it('registers, and the mail leads to the lite wallet, where the password is set', async () => {
    const form = { firstName: 'Lisa', lastName: 'Lite', email: 'lisa@lite.de' }
    const unticked = await ask('/lite/register', withToken(form))
    expect(unticked.body).toContain('Please agree to the privacy policy.')
    expect(unticked.body).toContain('value="lisa@lite.de"')

    const tooShort = await ask(
      '/lite/register',
      withToken({ ...form, firstName: 'L', agree: 'yes' }),
    )
    expect(tooShort.body).toContain('Please check your details')

    const registered = await ask('/lite/register', withToken({ ...form, agree: 'yes' }))
    expect(registered.body).toContain('You are registered now')
    const { activationLink } = jest.mocked(sendAccountActivationEmail).mock.calls[0][0]
    const path = `/lite/checkEmail/${codeOf(activationLink, 'checkEmail')}`

    const page = await ask(path)
    expect(page.body).toContain(`<form method="post" action="${path}">`)
    const mismatch = await ask(path, withToken({ password: 'Aa12345_', repeat: 'Aa12345-' }))
    expect(mismatch.body).toContain('Passwords don&#39;t match.')
    const weak = await ask(path, withToken({ password: 'aaaaaaaa', repeat: 'aaaaaaaa' }))
    expect(weak.body).toContain('8 characters minimum.')
    const done = await ask(path, withToken({ password: 'Aa12345_', repeat: 'Aa12345_' }))
    expect(done.body).toContain('Your email has been successfully verified.')

    const signedIn = await ask(
      '/lite/login',
      withToken({ email: 'lisa@lite.de', password: 'Aa12345_' }),
    )
    expect(signedIn.status).toBe(303)
  })

  it('sends a forgotten password to the lite wallet, once in a while', async () => {
    // the registration's mail went out just now: as if it were long ago
    await DbUserContact.update({ email: 'lisa@lite.de' }, { updatedAt: new Date(2020, 0, 1) })
    const sent = await ask('/lite/forgot-password', withToken({ email: 'lisa@lite.de' }))
    expect(sent.body).toContain('We have sent you an email.')
    const { resetLink } = jest.mocked(sendResetPasswordEmail).mock.calls[0][0]
    const path = `/lite/reset-password/${codeOf(resetLink, 'reset-password')}`

    const again = await ask('/lite/forgot-password', withToken({ email: 'lisa@lite.de' }))
    expect(again.body).toContain('We already sent you an email')

    const done = await ask(path, withToken({ password: 'Bb12345_', repeat: 'Bb12345_' }))
    expect(done.body).toContain('Your password has been changed.')
  })

  it('says so where the link is no longer good', async () => {
    const answer = await ask(
      '/lite/reset-password/123456789',
      withToken({ password: 'Bb12345_', repeat: 'Bb12345_' }),
    )
    expect(answer.body).toContain('This link is invalid or has expired.')
    expect(answer.body).toContain('href="/lite/forgot-password"')
  })
})
