// AI-GENERATED — not an architecture reference
export type CalculatorSoundName = 'digit' | 'function' | 'equals' | 'warn'

const TONES = {
  digit: { from: 432, to: 288, seconds: 0.09 },
  function: { from: 648, to: 432, seconds: 0.09 },
  equals: { from: 648, to: 648, seconds: 0.3 },
  warn: { from: 432, to: 432, seconds: 0.11 },
}
// a warning is three tones; one at a time, also where a refused key is pressed again and again
const WARNING_STARTS = [0, 0.17, 0.34]
const WARNING_SECONDS = 0.45

// longer than between two keys: waking up the audio may delay the first tone
const SLEEP_AFTER_MS = 10_000

/**
 * The tones of the calculator's keys. One for the life of the tab: an `AudioContext` carries any
 * number of tones, and is made with the first, as a browser allows it only after a key is pressed.
 * It sleeps while no key is pressed.
 */
class CalculatorSound {
  #context?: AudioContext
  #sleepTimer?: Timer
  #warnedAt = Number.NEGATIVE_INFINITY

  play(name: CalculatorSoundName) {
    try {
      this.#context ??= new AudioContext()
      const context = this.#context
      // does nothing where it is awake; where it does not wake up, the calculator is silent
      context.resume().catch(() => undefined)
      clearTimeout(this.#sleepTimer)
      this.#sleepTimer = setTimeout(() => context.suspend().catch(() => undefined), SLEEP_AFTER_MS)
      const now = context.currentTime
      if (name !== 'warn') {
        this.#tone(context, name, now)
      } else if (now - this.#warnedAt >= WARNING_SECONDS) {
        this.#warnedAt = now
        for (const start of WARNING_STARTS) {
          this.#tone(context, name, now + start)
        }
      }
    } catch {
      // a browser that gives no audio must not cost the calculation
    }
  }

  #tone(context: AudioContext, name: CalculatorSoundName, at: number) {
    const { from, to, seconds } = TONES[name]
    const oscillator = context.createOscillator()
    oscillator.frequency.setValueAtTime(from, at)
    oscillator.frequency.exponentialRampToValueAtTime(to, at + 0.08)
    // swells and fades: a tone cut off clicks. An exponential ramp does not reach 0
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.09, at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(at)
    oscillator.stop(at + seconds)
  }
}

export const calculatorSound = new CalculatorSound()
