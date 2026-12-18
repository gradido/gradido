// AI-GENERATED — not an architecture reference

/**
 * The beginnings of a sentence the window offers, by category. The keys are the server's catalog
 * as well (backend `FIRST_CREATION_CATALOG_KEYS`), which refuses one it does not know. The window
 * puts the beginning into the box and sends the whole sentence, beginning included; the floor of
 * the member's own words (`FIRST_CREATION_MIN_WORDS`) is the window's alone, the server only
 * checks the memo's length.
 */
export const FIRST_CREATION_CATEGORIES = [
  {
    key: 'cannotThemselves',
    stems: [
      'helpedSickPerson',
      'helpedOldPerson',
      'supportedDisabledPerson',
      'accompaniedHardTime',
    ],
  },
  { key: 'familyCare', stems: ['caredForChildren', 'lookedAfterGrandchildren', 'nursedRelative'] },
  {
    key: 'communityVolunteering',
    stems: [
      'supportedClub',
      'fireBrigadeRescue',
      'helpedParish',
      'communityProject',
      'helpedFellowStudents',
      'helpedNeighbourhood',
    ],
  },
  { key: 'animalsNature', stems: ['animalShelter', 'natureEnvironment'] },
  { key: 'knowledgeCulture', stems: ['sharedKnowledge', 'musicChoirCulture'] },
  {
    key: 'forChildren',
    stems: [
      'helpedAtHome',
      'madeSomeoneHappy',
      'lookedAfterOrTaught',
      'helpedElderlyPerson',
      'animalsOrNature',
    ],
  },
] as const

export type FirstCreationCategory = (typeof FIRST_CREATION_CATEGORIES)[number]
export type FirstCreationStem = FirstCreationCategory['stems'][number]

/** An entry without words of its own, ticked; the two answer one question and exclude each other. */
export const FIRST_CREATION_CHECKS = ['retiree', 'child'] as const
export type FirstCreationCheck = (typeof FIRST_CREATION_CHECKS)[number]

/** The beginnings a folded category shows. */
export const FIRST_CREATION_STEMS_VISIBLE = 3
/** What the server takes at most (`TOO_MANY`). */
export const FIRST_CREATION_MAX_ENTRIES = 10
/** The member's own words an entry needs. */
export const FIRST_CREATION_MIN_WORDS = 3

/**
 * `opening`: the beginning its box was opened with, in the language of then. Kept with the entry:
 * the language may change, in the tab or before a draft is taken up, and an opening in another
 * language is still none of the member's words.
 */
export type FirstCreationEntry = {
  id: number
  stem: FirstCreationStem
  text: string
  opening: string
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/**
 * What the member writes: ticks, and entries that start with the beginning of their sentence,
 * which the member owns from its first word. An entry with nothing of the member's own is a box
 * opened and not used: it counts for nothing, is not sent and holds nothing back.
 */
export class FirstCreationDraft {
  checks: FirstCreationCheck[]
  entries: FirstCreationEntry[]
  #nextId: number

  /**
   * `opening`: the beginning of the sentence a stem puts into its box, in the member's language.
   * `kept`: what was written before, as `kept` gave it out.
   */
  constructor(
    private readonly opening: (stem: FirstCreationStem) => string,
    kept: { checks: FirstCreationCheck[]; entries: FirstCreationEntry[] } = {
      checks: [],
      entries: [],
    },
  ) {
    this.checks = [...kept.checks]
    this.entries = kept.entries.map((entry) => ({ ...entry }))
    this.#nextId = Math.max(-1, ...this.entries.map((entry) => entry.id)) + 1
  }

  /** What is written, to be taken up again (`kept` of the constructor). */
  get kept() {
    return { checks: this.checks, entries: this.entries }
  }

  /** The member's words: behind the opening while the text starts with it, else the whole. */
  ownWords({ text, opening }: FirstCreationEntry) {
    // without its last space: one backspace at the end of an untouched box keeps it nothing
    const kept = opening.trimEnd()
    return wordCount(text.startsWith(kept) ? text.slice(kept.length) : text)
  }

  isTooShort(entry: FirstCreationEntry) {
    const words = this.ownWords(entry)
    return words > 0 && words < FIRST_CREATION_MIN_WORDS
  }

  get written() {
    return this.entries.filter((entry) => this.ownWords(entry) > 0)
  }

  /** What is sent, and what the counter shows. */
  get count() {
    return this.checks.length + this.written.length
  }

  /**
   * Every open box takes a place, written or not: a blank one kept until the other nine are full
   * would become an eleventh entry, which the server refuses.
   */
  get full() {
    return this.checks.length + this.entries.length >= FIRST_CREATION_MAX_ENTRIES
  }

  get canSave() {
    return this.count > 0 && !this.entries.some((entry) => this.isTooShort(entry))
  }

  /** The key and the member's own sentence; a tick without words. */
  get payload() {
    return [
      ...this.checks.map((catalogKey) => ({ catalogKey, text: null })),
      ...this.written.map(({ stem, text }) => ({ catalogKey: stem, text: text.trim() })),
    ]
  }

  /** A tick on takes the other one off: the second is a correction, and takes no new place. */
  toggleCheck(check: FirstCreationCheck) {
    if (this.checks.includes(check)) {
      this.checks = this.checks.filter((other) => other !== check)
    } else if (this.checks.length > 0 || !this.full) {
      this.checks = [check]
    }
  }

  /** The blank box of the stem where one is open, else a new one; none past the maximum. */
  open(stem: FirstCreationStem) {
    const blank = this.entries.find((entry) => entry.stem === stem && this.ownWords(entry) === 0)
    if (blank || this.full) {
      return blank
    }
    const opening = this.opening(stem)
    const entry = { id: this.#nextId++, stem, text: opening, opening }
    this.entries.push(entry)
    return entry
  }

  remove(id: number) {
    this.entries = this.entries.filter((entry) => entry.id !== id)
  }

  /** The stems a category shows: the first few unless unfolded, and every one with a box. */
  visibleStems(category: FirstCreationCategory, unfolded: boolean): readonly FirstCreationStem[] {
    if (unfolded) {
      return category.stems
    }
    return category.stems.filter(
      (stem, index) =>
        index < FIRST_CREATION_STEMS_VISIBLE || this.entries.some((entry) => entry.stem === stem),
    )
  }
}
