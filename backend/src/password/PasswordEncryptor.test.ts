// AI-GENERATED — not an architecture reference
// jest: serial -- measures wall-clock time, which test files running beside it stretch
import { AppContext, ResourceExhausted } from 'shared'
import { fakeVerifyPassword } from './PasswordEncryptor'

// test/testSetup.ts initializes the app context at the minimal difficulty: idle, nothing queued

describe('fakeVerifyPassword', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('takes the time a real verification takes and resolves', async () => {
    // Idle threads measure next to nothing, which no timer resolves; 200 ms stand out from it.
    const idle = AppContext.getInstance().getPasswordHashingStats()
    jest
      .spyOn(AppContext.prototype, 'getPasswordHashingStats')
      .mockReturnValue({ ...idle, expectedWaitMs: 150, averageDurationMs: 50 })
    const before = Date.now()
    await expect(fakeVerifyPassword()).resolves.toBeUndefined()
    // a tenth of scatter either way; above it the slack of a busy runner, below it a timer
    // that may fire a millisecond early
    const took = Date.now() - before
    expect(took).toBeGreaterThanOrEqual(179)
    expect(took).toBeLessThan(400)
  })

  it('fails the way a real verification fails while the hashing threads are saturated', async () => {
    jest
      .spyOn(AppContext.prototype, 'passwordHashingRefusalNow')
      .mockReturnValue(
        new ResourceExhausted(
          'PasswordHashingQueue',
          'AppContext.hashPassword',
          'Server is full, please try again in 10 minutes.',
        ),
      )
    await expect(fakeVerifyPassword()).rejects.toThrow(
      'Server is full, please try again in 10 minutes.',
    )
  })
})
