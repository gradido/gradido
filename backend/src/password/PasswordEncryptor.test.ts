// AI-GENERATED — not an architecture reference
import { AppContext, delay, ResourceExhausted } from 'shared'
import { fakeVerifyPassword } from './PasswordEncryptor'

// test/testSetup.ts initializes the app context at the minimal difficulty: idle, nothing queued

jest.mock('shared', () => ({ ...jest.requireActual('shared'), delay: jest.fn() }))

describe('fakeVerifyPassword', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('answers only after the time a real verification takes', async () => {
    const idle = AppContext.getInstance().getPasswordHashingStats()
    jest
      .spyOn(AppContext.prototype, 'getPasswordHashingStats')
      .mockReturnValue({ ...idle, expectedWaitMs: 150, averageDurationMs: 50 })
    let release!: () => void
    jest.mocked(delay).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        release = resolve
      }),
    )
    let answered = false
    const verification = fakeVerifyPassword().then(() => {
      answered = true
    })
    // without the wait it would have answered by now
    await new Promise(setImmediate)
    expect(answered).toBe(false)
    release()
    await verification

    expect(delay).toHaveBeenCalledTimes(1)
    const [waitedMs] = jest.mocked(delay).mock.calls[0]
    // a tenth of scatter either way
    expect(waitedMs).toBeGreaterThanOrEqual(180)
    expect(waitedMs).toBeLessThanOrEqual(220)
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
