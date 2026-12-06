// AI-GENERATED — not an architecture reference

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

// What makes the wallet installable is spread over four places that cannot import each
// other: index.html, the manifest in public/, the icon files, and the nginx template that
// serves them. Nothing here runs in a test, so nothing here fails loudly -- a wrong
// start_url just shows the sign-in form forever, a transparent icon just turns black on the
// home screen, and a renamed manifest just stops being fetched. So the files are held
// against each other instead.

// fileURLToPath is handed the string import.meta.url, never a URL object built here. The
// test environment brings its own URL class, and node rejects an instance of it as coming
// from the wrong realm -- which passes locally and fails in CI.
const here = dirname(fileURLToPath(import.meta.url))
const read = (relativePath) => readFileSync(resolve(here, relativePath), 'utf8')
const readBytes = (relativePath) => readFileSync(resolve(here, relativePath))

const indexHtml = read('../index.html')
const manifest = JSON.parse(read('../public/manifest.webmanifest'))

// A PNG says what it carries in its IHDR: 8 bytes signature, 4 length, 4 "IHDR", then
// width, height and the colour type. Bit 2 of the colour type is the alpha channel
// (4 = grey+alpha, 6 = truecolour+alpha); indexed images carry transparency in a tRNS
// chunk instead. Reading it costs nothing and needs no image library.
const readPng = (publicPath) => {
  const bytes = readBytes(`../public${publicPath}`)
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    hasAlphaChannel: (bytes[25] & 4) !== 0,
    hasTransparencyChunk: bytes.includes(Buffer.from('tRNS')),
  }
}

// The alpha of the two top corners of an RGBA icon, decoded from its first row: an alpha
// channel alone says nothing, an icon can carry one and be opaque all the same. In the first
// row the filters have no row above, so Up adds nothing, Avg half the left byte, Sub and
// Paeth the left byte.
const topCornerAlphas = (publicPath) => {
  const bytes = readBytes(`../public${publicPath}`)
  expect({ bitDepth: bytes[24], colourType: bytes[25], interlace: bytes[28] }).toEqual({
    bitDepth: 8,
    colourType: 6,
    interlace: 0,
  })
  const idat = []
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    if (bytes.toString('latin1', at + 4, at + 8) === 'IDAT') {
      idat.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)))
    }
  }
  const raw = inflateSync(Buffer.concat(idat))
  const [filter] = raw
  const row = Buffer.alloc(bytes.readUInt32BE(16) * 4)
  for (let i = 0; i < row.length; i++) {
    const left = i >= 4 ? row[i - 4] : 0
    row[i] = raw[1 + i] + (filter === 1 || filter === 4 ? left : filter === 3 ? left >> 1 : 0)
  }
  return [row[3], row[row.length - 1]]
}

// The --bg token, from the file that owns it. `\s` rather than a literal space so a
// reformat of the stylesheet does not read as a colour change.
const tokenBg = (scss, selector) =>
  read(scss)
    .slice(read(scss).indexOf(selector))
    .match(/--bg:\s*(#[0-9a-f]{3,8})/i)[1]

describe('web app manifest', () => {
  // "/" redirects to /login, and Login.vue does not check for an existing token -- so with
  // start_url "/" the installed app shows the sign-in form on EVERY launch, even with a live
  // session. /overview hands the decision to the router guard, which gets it right both ways.
  it('starts at the overview, never at the root', () => {
    expect(manifest.start_url).toBe('/overview')
  })

  it('is installable: display, scope and the two icon sizes browsers ask for', () => {
    expect(manifest.display).toBe('standalone')
    expect(manifest.scope).toBe('/')
    for (const purpose of ['any', 'maskable']) {
      expect(
        manifest.icons.filter((icon) => icon.purpose === purpose).map((icon) => icon.sizes),
      ).toEqual(['192x192', '512x512'])
    }
  })

  it('names icons that are really there, at the size it claims', () => {
    expect(manifest.icons.length).toBeGreaterThan(0)
    for (const icon of manifest.icons) {
      const [width, height] = icon.sizes.split('x').map(Number)
      expect({ src: icon.src, ...readPng(icon.src) }).toMatchObject({ width, height })
    }
  })
})

describe('home screen icons', () => {
  const appleTouchIcon = indexHtml.match(/<link rel="apple-touch-icon" href="([^"]+)"/)[1]
  const everyIcon = [appleTouchIcon, ...manifest.icons.map((icon) => icon.src)]

  // iOS composites transparency onto BLACK and then applies its rounded mask. The Gradido
  // coin is round and comes with an alpha channel, so an icon made straight from it gets
  // black corners. Its icon has the background baked in (#f5f5f5, the page colour) and the
  // coin inset by a tenth so the mask does not clip its rim.
  it('gives iOS an icon without transparency, or iOS would fill it with black', () => {
    const png = readPng(appleTouchIcon)
    expect({ alpha: png.hasAlphaChannel, tRNS: png.hasTransparencyChunk }).toEqual({
      alpha: false,
      tRNS: false,
    })
  })

  // The manifest's icons are the installed app's on the desktop -- the Dock, the taskbar --
  // and there the coin stands round on a transparent ground (Bernd, 24.11.2026), inset as
  // on iOS. iOS takes the apple-touch-icon above and never these.
  it("gives the installed app's icon a transparent ground", () => {
    expect(everyIcon.length).toBe(5)
    for (const icon of manifest.icons.filter(({ purpose }) => purpose === 'any')) {
      expect({ src: icon.src, corners: topCornerAlphas(icon.src) }).toEqual({
        src: icon.src,
        corners: [0, 0],
      })
    }
  })

  // Android cuts the icon of an installed app to its launcher's shape, round or a rounded square.
  // An icon it may not cut it shrinks into a white circle; the "maskable" one has the ground of
  // the page baked in, as on iOS, and the coin within the circle Android always keeps (80 %).
  it('gives Android an icon to cut to its own shape, without transparency', () => {
    for (const icon of manifest.icons.filter(({ purpose }) => purpose === 'maskable')) {
      const png = readPng(icon.src)
      expect({ src: icon.src, alpha: png.hasAlphaChannel, tRNS: png.hasTransparencyChunk }).toEqual(
        { src: icon.src, alpha: false, tRNS: false },
      )
    }
  })

  it('gives iOS the 180px icon it asks for', () => {
    expect(readPng(appleTouchIcon)).toMatchObject({ width: 180, height: 180 })
  })
})

describe('theme-color', () => {
  // Installed on a home screen this colour IS the status bar, so it has to be the page
  // background and not something near it. index.html has to spell both values out because it
  // runs before any stylesheet; App.vue reads the live token instead. These two are the ones
  // that can drift.
  const metaThemeColor = indexHtml.match(/<meta name="theme-color" content="([^"]+)"/)[1]
  const darkInBootScript = indexHtml.match(/themeMeta\.setAttribute\('content', '([^']+)'\)/)[1]

  it('matches the light --bg token', () => {
    expect(metaThemeColor).toBe(tokenBg('./assets/scss/_design-tokens.scss', ':root'))
  })

  it('matches the dark --bg token before first paint', () => {
    expect(darkInBootScript).toBe(
      tokenBg('./assets/scss/gradido-template-dark.scss', 'body.dark-mode'),
    )
  })
})

describe('how the manifest is served', () => {
  // Three names have to agree that no build step checks: the href in index.html, the file in
  // public/, and the exact location in the nginx templates. That location is what gives the
  // file its content type -- nginx 1.22 has no entry for .webmanifest -- and what keeps it
  // out of the one-year immutable bucket that every .json here falls into. Get the name
  // wrong in one of the three and the manifest is either not found, served as the wrong
  // type, or frozen for a year on every device that already installed the app.
  const href = indexHtml.match(/<link rel="manifest" href="([^"]+)"/)[1]

  it('links the file that is actually in public/', () => {
    expect(href).toBe('/manifest.webmanifest')
    expect(() => read(`../public${href}`)).not.toThrow()
  })

  // The whole block, not just its first line: the content type is only half the reason this
  // location exists. The other half is no-cache -- drop that and the manifest is served by
  // the outer rules again, which is the thing the .webmanifest name was chosen to avoid.
  const manifestBlock = (conf) => conf.slice(conf.indexOf(`location = ${href} {`)).split('}')[0]

  for (const template of ['gradido.conf.template', 'gradido.conf.ssl.template']) {
    it(`serves the manifest with its own type and no-cache in ${template}`, () => {
      const conf = read(`../../deployment/bare_metal/nginx/sites-available/${template}`)
      expect(conf).toContain(`location = ${href} {`)

      const block = manifestBlock(conf)
      expect(block).toContain('default_type application/manifest+json;')
      expect(block).toContain('add_header Cache-Control "no-cache";')
      expect(block).toContain('try_files $uri =404;')
    })
  }
})
