// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, vi } from 'vitest'

// the module keeps the offer of its page: a fresh one for every test
let offer
beforeEach(async () => {
  vi.resetModules()
  offer = await import('./installOffer')
  offer.catchInstallOffer()
})

/** What Chrome announces once the page qualifies, with its one dialog. */
const announce = () => {
  const event = new Event('beforeinstallprompt', { cancelable: true })
  event.prompt = vi.fn()
  window.dispatchEvent(event)
  return event
}

describe('installOffer', () => {
  it('offers nothing before the browser announces it', () => {
    expect(offer.installOffered()).toBe(false)
  })

  it('keeps what the browser announces, in place of its own bar', () => {
    const watcher = vi.fn()
    offer.watchInstallOffer(watcher)
    const event = announce()
    expect(offer.installOffered()).toBe(true)
    expect(event.defaultPrevented).toBe(true)
    expect(watcher).toHaveBeenCalledTimes(1)
  })

  it('opens the browser’s dialog once, and offers no second', () => {
    const event = announce()
    const watcher = vi.fn()
    offer.watchInstallOffer(watcher)
    offer.install()
    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(offer.installOffered()).toBe(false)
    expect(watcher).toHaveBeenCalledTimes(1)
  })

  it('offers nothing once the app is installed', () => {
    announce()
    window.dispatchEvent(new Event('appinstalled'))
    expect(offer.installOffered()).toBe(false)
  })

  it('tells a watcher nothing once it stopped', () => {
    const watcher = vi.fn()
    offer.watchInstallOffer(watcher)()
    announce()
    expect(watcher).not.toHaveBeenCalled()
  })
})
