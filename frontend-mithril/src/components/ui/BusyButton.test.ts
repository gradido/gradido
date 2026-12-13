// AI-GENERATED — not an architecture reference
import { expect, it, spyOn } from 'bun:test'
import m from 'mithril'
import { BusyButton } from './BusyButton'

it('is locked while its own click is open, and leaves the redraw after it to Mithril', async () => {
  // Mithril's redraw needs a browser: here it is only counted
  const nothing = () => undefined
  const redraw = spyOn(m, 'redraw').mockImplementation(Object.assign(nothing, { sync: nothing }))
  const answer = Promise.withResolvers<void>()
  const button = new BusyButton()
  const draw = () => button.view(m(BusyButton, { onclick: () => answer.promise }))

  expect(draw().attrs.disabled).toBeFalsy()
  const clicked = draw().attrs.onclick()
  expect(draw().attrs.disabled).toBe(true)

  answer.resolve()
  await clicked
  expect(draw().attrs.disabled).toBeFalsy()
  // Mithril redraws after a fulfilled handler by itself
  expect(redraw).not.toHaveBeenCalled()
  redraw.mockRestore()
})

it('is unlocked and redrawn where its click throws', async () => {
  const nothing = () => undefined
  const redraw = spyOn(m, 'redraw').mockImplementation(Object.assign(nothing, { sync: nothing }))
  const button = new BusyButton()
  const draw = () =>
    button.view(m(BusyButton, { onclick: () => Promise.reject(new Error('no network')) }))

  await expect(draw().attrs.onclick()).rejects.toThrow('no network')
  expect(draw().attrs.disabled).toBeFalsy()
  expect(redraw).toHaveBeenCalledTimes(1)
  redraw.mockRestore()
})

it('starts once where a second click comes before the redraw that locks it', async () => {
  const nothing = () => undefined
  const redraw = spyOn(m, 'redraw').mockImplementation(Object.assign(nothing, { sync: nothing }))
  const answer = Promise.withResolvers<void>()
  let started = 0
  const button = new BusyButton()
  // both clicks on the button as last drawn, unlocked
  const { onclick } = button.view(
    m(BusyButton, {
      onclick: () => {
        started += 1
        return answer.promise
      },
    }),
  ).attrs
  const first = onclick()
  await onclick()
  expect(started).toBe(1)

  answer.resolve()
  await first
  redraw.mockRestore()
})
