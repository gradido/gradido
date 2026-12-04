// AI-GENERATED — not an architecture reference
import { afterEach, describe, expect, it } from 'vitest'
import {
  confirmPassword,
  hourOrPassword,
  PASSWORD_CONFIRMATION_REQUIRED,
  passwordWindowOpen,
  settlePasswordWindow,
} from './usePasswordConfirmation'

const hour = { token: 'token', tokenTime: Math.floor(Date.now() / 1000) + 600 }
const runOut = { token: 'token', tokenTime: 1 }

describe('usePasswordConfirmation', () => {
  afterEach(() => {
    if (passwordWindowOpen.value) settlePasswordWindow(false)
  })

  // ⛔ One half of a contract with the backend (backend/src/auth/LiteSession.ts): moved on one
  // side only, the wallet never opens the window and the member sees the bare refusal.
  it('knows the refusal of the server word for word', () => {
    expect(PASSWORD_CONFIRMATION_REQUIRED).toBe('403.14 - Password confirmation required')
  })

  it('opens one window for questions that ask at the same time, and gives each its answer', async () => {
    const first = confirmPassword()
    const second = confirmPassword()
    expect(passwordWindowOpen.value).toBe(true)
    settlePasswordWindow(true)
    expect(passwordWindowOpen.value).toBe(false)
    await expect(first).resolves.toBe(true)
    await expect(second).resolves.toBe(true)
  })

  it('opens a new window for the next question after an answer', async () => {
    const first = confirmPassword()
    settlePasswordWindow(false)
    await expect(first).resolves.toBe(false)
    const next = confirmPassword()
    expect(passwordWindowOpen.value).toBe(true)
    settlePasswordWindow(true)
    await expect(next).resolves.toBe(true)
  })

  it('asks nothing while the session of the hour runs', async () => {
    await expect(hourOrPassword(hour)).resolves.toBe(true)
    expect(passwordWindowOpen.value).toBe(false)
  })

  it('asks for the password after the hour', async () => {
    const asked = hourOrPassword(runOut)
    expect(passwordWindowOpen.value).toBe(true)
    settlePasswordWindow(false)
    await expect(asked).resolves.toBe(false)
  })
})
