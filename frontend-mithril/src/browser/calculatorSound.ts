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

/** The tones of the calculator's keys. `close` gives the audio back, for `onremove`. */
export class CalculatorSound {
  #context?: AudioContext
  #warnedAt = Number.NEGATIVE_INFINITY

  play(name: CalculatorSoundName) {
    try {
      this.#context ??= new AudioContext()
      const context = this.#context
      if (context.state !== 'running') {
        // asleep until a key is pressed; where it stays so, the calculator is silent
        context.resume().catch(() => undefined)
      }
      const now = context.currentTime
      if (name !== 'warn') {
        tone(context, name, now)
      } else if (now - this.#warnedAt >= WARNING_SECONDS) {
        this.#warnedAt = now
        for (const start of WARNING_STARTS) {
          tone(context, name, now + start)
        }
      }
    } catch {
      // a browser that gives no audio must not cost the calculation
    }
  }

  close() {
    const context = this.#context
    // the tone of the key that led away is heard to its end
    setTimeout(() => context?.close(), 400)
  }
}

function tone(context: AudioContext, name: CalculatorSoundName, at: number) {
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
